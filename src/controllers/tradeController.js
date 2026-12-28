
const Trade = require('../models/tradeModel');
const BrokerAccount = require('../models/brokerAccountModel');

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





module.exports = {createTrade,  getAllTrades};
