
const Trade = require('../models/tradeModel');
const BrokerAccount = require('../models/brokerAccountModel');
const {parseTradeCSV,normalizeTrade} = require('../services/tradeImportCsvParser');

const createTrade = async (req, res) => {
    try {

        const {
            userId,brokerAccountId,externalTradeId,symbol,direction,tradeQuantity,status,entryPrice,
            exitPrice,stopLoss,takeProfit,grossProfit,commission,swap,fee,openTime,closeTime} = req.body;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized access'
            });
        }

        // Validate required fields
        if (
            typeof brokerAccountId !== 'string' ||
            !brokerAccountId.trim() ||
            typeof externalTradeId !== 'string' ||
            !externalTradeId.trim() ||
            typeof symbol !== 'string' ||
            !symbol.trim() ||
            !direction ||
            tradeQuantity == null ||
            entryPrice == null ||
            !openTime
        ) {
            return res.status(400).json({
                success: false,
                message: 'Please provide all required trade fields'
            });
        }

        // Verify broker account ownership
        const brokerAccount = await BrokerAccount.findOne({
            id: brokerAccountId.trim(),
            userId
        });

        if (!brokerAccount) {
            return res.status(404).json({
                success: false,
                message: 'Broker account not found'
            });
        }

        // Check whether broker account is active
        if (!brokerAccount.isActive) {
            return res.status(400).json({
                success: false,
                message: 'Broker account is inactive'
            });
        }

        const normalizedExternalTradeId = externalTradeId.trim();

        // Check duplicate trade
        const existingTrade = await Trade.findOne({
            brokerAccountId: brokerAccount.id,
            externalTradeId: normalizedExternalTradeId
        });

        if (existingTrade) {
            return res.status(409).json({
                success: false,
                message: 'Trade already exists in this broker account'
            });
        }

        // Create manual trade
        const trade = await Trade.create({
            userId,
            brokerAccountId: brokerAccount.id,
            externalTradeId: normalizedExternalTradeId,

            symbol,
            direction,
            tradeQuantity,
            status,

            entryPrice,
            exitPrice,
            stopLoss,
            takeProfit,

            grossProfit,
            commission,
            swap,
            fee,

            currency: brokerAccount.currency,

            openTime,
            closeTime,

            source: 'manual',
        });

        return res.status(201).json({
            success: true,
            message: 'Trade added successfully',
            data: trade
        });

    } catch (error) {
        console.error('Error creating trade:', error);

        // Handle duplicate key error
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'Trade already exists in this broker account'
            });
        }

        // Handle Mongoose validation errors
        if (error.name === 'ValidationError') {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: Object.values(error.errors).map(err => ({
                    field: err.path,
                    message: err.message
                }))
            });
        }

        if (error.name === 'CastError') {
            return res.status(400).json({
                success: false,
                message: 'Invalid field value'
            });
        }

        return res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};


const getAllTrades = async (req, res) => {
    try {
        const {userId} = req.body;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized access'
            });
        }

        const {
            brokerAccountId,
            symbol,
            direction,
            status,
            source,
            result,
            startDate,
            endDate,
            page = '1',
            limit = '20',
            sortBy = 'openTime',
            sortOrder = 'desc'
        } = req.query;

        // Validate pagination
        const pageNumber = Number(page);
        const limitNumber = Number(limit);

        if (
            !Number.isSafeInteger(pageNumber) ||
            pageNumber < 1 ||
            !Number.isSafeInteger(limitNumber) ||
            limitNumber < 1 ||
            limitNumber > 100 ||
            !Number.isSafeInteger((pageNumber - 1) * limitNumber)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid pagination parameters'
            });
        }

        const skip = (pageNumber - 1) * limitNumber;

        // Base filter: only authenticated user's trades
        const filter = { userId };

        // Validate optional query parameter types
        const queryValues = [
            brokerAccountId, symbol, direction, status,
            source, result, startDate, endDate,
            sortBy, sortOrder
        ];

        if (queryValues.some(
            value => value !== undefined &&
            typeof value !== 'string'
        )) {
            return res.status(400).json({
                success: false,
                message: 'Invalid query parameters'
            });
        }

        // Broker account filter
        if (brokerAccountId) {
            filter.brokerAccountId = brokerAccountId.trim();
        }

        // Symbol filter
        if (symbol) {
            filter.symbol = symbol.trim().toUpperCase();
        }

        // Direction filter
        if (direction) {
            if (!['BUY', 'SELL'].includes(direction.toUpperCase())) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid trade direction'
                });
            }

            filter.direction = direction.toUpperCase();
        }

        // Status filter
        if (status) {
            if (!['open', 'closed'].includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid trade status'
                });
            }

            filter.status = status;
        }

        // Source filter
        if (source) {
            if (!['manual', 'file_import', 'broker_sync'].includes(source)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid trade source'
                });
            }

            filter.source = source;
        }

        // Filter winning, losing or breakeven trades
        if (result) {
            if (!['win', 'loss', 'breakeven'].includes(result)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid trade result'
                });
            }

            if (status === 'open') {
                return res.status(400).json({
                    success: false,
                    message: 'Result filter requires closed trades'
                });
            }

            filter.status = 'closed';

            if (result === 'win') {
                filter.netProfit = { $gt: 0 };
            } else if (result === 'loss') {
                filter.netProfit = { $lt: 0 };
            } else {
                filter.netProfit = 0;
            }
        }

        // Date range filter (UTC)
        if (startDate || endDate) {
            filter.openTime = {};

            if (startDate) {
                const start = new Date(startDate);

                if (Number.isNaN(start.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: 'Invalid start date'
                    });
                }

                filter.openTime.$gte = start;
            }

            if (endDate) {
                const end = new Date(endDate);

                if (Number.isNaN(end.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: 'Invalid end date'
                    });
                }

                // Include the entire end date if YYYY-MM-DD
                if (/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
                    end.setUTCHours(23, 59, 59, 999);
                }

                filter.openTime.$lte = end;
            }

            if (
                filter.openTime.$gte &&
                filter.openTime.$lte &&
                filter.openTime.$gte > filter.openTime.$lte
            ) {
                return res.status(400).json({
                    success: false,
                    message: 'Start date cannot be after end date'
                });
            }
        }

        // Allowed sorting fields
        const allowedSortFields = [
            'openTime',
            'closeTime',
            'netProfit',
            'volume',
            'symbol',
            'createdAt'
        ];

        if (
            !allowedSortFields.includes(sortBy) ||
            !['asc', 'desc'].includes(sortOrder)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid sorting parameters'
            });
        }

        const sortDirection = sortOrder === 'asc' ? 1 : -1;

        const sort = {
            [sortBy]: sortDirection,
            _id: sortDirection
        };

        // Fetch trades and count in parallel
        const [trades, totalTrades] = await Promise.all([
            Trade.find(filter)
                .sort(sort)
                .skip(skip)
                .limit(limitNumber)
                .select('-_id -__v')
                .lean(),

            Trade.countDocuments(filter)
        ]);

        const totalPages = Math.ceil(totalTrades / limitNumber);

        return res.status(200).json({
            success: true,
            message: 'Trades fetched successfully',

            data: trades,

            pagination: {
                totalTrades,
                currentPage: pageNumber,
                limit: limitNumber,
                totalPages,
                hasNextPage: pageNumber < totalPages,
                hasPreviousPage: pageNumber > 1
            }
        });

    } catch (error) {
        console.error('Error fetching trades:', error);

        return res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};


const importTrades = async (req, res) => {
    try {
        const { brokerAccountId,userId } = req.body;

        // 1. Verify authentication
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized access'
            });
        }

        // 2. Validate broker account ID
        if (
            typeof brokerAccountId !== 'string' ||
            !brokerAccountId.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: 'Broker account ID is required'
            });
        }

        // 3. Validate uploaded file
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'Trade history file is required'
            });
        }

        // 4. Verify broker account ownership
        const brokerAccount = await BrokerAccount.findOne({
            id: brokerAccountId.trim(),
            userId
        }).lean();

        if (!brokerAccount) {
            return res.status(404).json({
                success: false,
                message: 'Broker account not found'
            });
        }

        if (!brokerAccount.isActive) {
            return res.status(400).json({
                success: false,
                message: 'Broker account is inactive'
            });
        }

        // 5. Parse uploaded CSV file
        let records;

        try {
            records = parseTradeCSV(req.file.buffer);
        } catch (error) {
            return res.status(400).json({
                success: false,
                message: 'Unable to parse trade history file',
                error: error.message
            });
        }

        if (!records.length) {
            return res.status(400).json({
                success: false,
                message: 'No trades found in uploaded file'
            });
        }

        // Limit records per import
        if (records.length > 10000) {
            return res.status(400).json({
                success: false,
                message: 'Maximum 10000 trades allowed per import'
            });
        }

        // 6. Initialize import summary
        const summary = {
            totalTrades: records.length,
            importedTrades: 0,
            duplicateTrades: 0,
            failedTrades: 0,
            errors: []
        };

        // 7. Get external trade IDs from file
        const externalTradeIds = [
            ...new Set(
                records
                    .map(record => record.externalTradeId?.trim())
                    .filter(Boolean)
            )
        ];

        // 8. Find existing trades in one query
        const existingTrades = await Trade.find({
            brokerAccountId: brokerAccount.id,
            externalTradeId: {
                $in: externalTradeIds
            }
        })
            .select('externalTradeId -_id')
            .lean();

        const existingTradeIds = new Set(
            existingTrades.map(trade => trade.externalTradeId)
        );

        // Track duplicate trades inside the uploaded file
        const processedTradeIds = new Set();

        const validTrades = [];

        // 9. Normalize and validate each trade
        for (let i = 0; i < records.length; i++) {
            const record = records[i];
            const row = i + 2;

            try {
                const normalizedTrade = normalizeTrade(record);

                const { externalTradeId } = normalizedTrade;

                // Check existing database records
                // and duplicates within the same file
                if (
                    existingTradeIds.has(externalTradeId) ||
                    processedTradeIds.has(externalTradeId)
                ) {
                    summary.duplicateTrades++;
                    continue;
                }

                const trade = new Trade({
                    ...normalizedTrade,

                    userId,

                    brokerAccountId: brokerAccount.id,

                    currency: brokerAccount.currency,

                    source: 'file_import'
                });

                // Run Mongoose validation and
                // pre('validate') middleware
                await trade.validate();

                validTrades.push({
                    row,
                    trade
                });

                processedTradeIds.add(externalTradeId);

            } catch (error) {
                summary.failedTrades++;

                summary.errors.push({
                    row,
                    externalTradeId:
                        record.externalTradeId || null,
                    message: error.message
                });
            }
        }

        // 10. Insert valid trades in batches
        const BATCH_SIZE = 500;

        for (
            let i = 0;
            i < validTrades.length;
            i += BATCH_SIZE
        ) {
            const batch = validTrades.slice(
                i,
                i + BATCH_SIZE
            );

            const documents = batch.map(item => ({
                ...item.trade.toObject(),
                createdAt: new Date(),
                updatedAt: new Date()
            }));

            try {
                // Documents have already been validated
                // using the Trade model
                const result = await Trade.collection.insertMany(
                    documents,
                    { ordered: false }
                );

                summary.importedTrades += result.insertedCount;

            } catch (error) {
                const writeErrors = error.writeErrors;

                // Unexpected database failure:
                // do not report an inaccurate import summary
                if (
                    !Array.isArray(writeErrors) ||
                    !writeErrors.length ||
                    !Number.isInteger(error.result?.insertedCount) ||
                    error.writeConcernErrors?.length ||
                    error.result?.getWriteConcernError?.()
                ) {
                    throw error;
                }

                const insertedCount = error.result.insertedCount;

                if (
                    insertedCount + writeErrors.length !==
                    batch.length
                ) {
                    throw error;
                }

                summary.importedTrades += insertedCount;

                for (const writeError of writeErrors) {
                    const failedItem = batch[writeError.index];

                    // Handle concurrent duplicate insertions
                    if (writeError.code === 11000) {
                        summary.duplicateTrades++;
                    } else {
                        summary.failedTrades++;

                        summary.errors.push({
                            row: failedItem?.row,
                            externalTradeId:
                                failedItem?.trade.externalTradeId,
                            message:
                                writeError.errmsg ||
                                'Failed to insert trade'
                        });
                    }
                }
            }
        }

        // 11. Return import summary
        return res.status(200).json({
            success: true,
            message: 'Trade import completed',
            data: summary
        });

    } catch (error) {
        console.error('Error importing trades:', error);

        return res.status(500).json({
            success: false,
            message: 'Trade import could not be completed',
            details: 'Some trades may have been imported. You can retry the file.'
        });
    }
};


module.exports = {createTrade,  getAllTrades,     importTrades};
