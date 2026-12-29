
const BrokerAccount = require('../models/brokerAccountModel');
const analyticsService = require('../services/analyticsService');

const getOverview = async (req, res) => {
    try {
        const {userId,brokerAccountId,symbol,direction,accountType,currency,startDate,endDate} = req.query;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'Missing userId in query parameters'
            });
        }

        // Validate query parameter types
        const queryValues = [userId,brokerAccountId,symbol,direction,accountType,currency,startDate,endDate];

        if (queryValues.some(value => value !== undefined && typeof value !== 'string')) {
            return res.status(400).json({
                success: false,
                message: 'Invalid query parameters'
            });
        }

        // Base trade filter
        const filter = {
            userId
        };

        // Broker account filter
        const accountFilter = {
            userId
        };

        if (brokerAccountId) {
            accountFilter.id = brokerAccountId.trim();
        }

        // Filter real or demo accounts
        if (accountType) {
            if (!['real', 'demo'].includes(accountType)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid account type'
                });
            }

            accountFilter.accountType = accountType;
        }

        // Fetch user's broker accounts
        const brokerAccounts = await BrokerAccount.find(accountFilter)
            .select('id currency -_id')
            .lean();

        if (brokerAccountId && !brokerAccounts.length) {
            return res.status(404).json({
                success: false,
                message: 'Broker account not found'
            });
        }

        // Get available account currencies
        const availableCurrencies = [
            ...new Set(
                brokerAccounts.map(account => account.currency)
            )
        ];

        let selectedCurrency = currency
            ? currency.trim().toUpperCase()
            : null;

        if (
            selectedCurrency &&
            !/^[A-Z]{3}$/.test(selectedCurrency)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid currency'
            });
        }

        // Prevent mixing different currencies
        if (!selectedCurrency) {
            if (availableCurrencies.length > 1) {
                return res.status(400).json({
                    success: false,
                    message: 'Please select a currency or broker account',
                    availableCurrencies
                });
            }

            selectedCurrency = availableCurrencies[0] || null;
        }

        // Validate selected currency
        if (
            selectedCurrency &&
            brokerAccounts.length &&
            !availableCurrencies.includes(selectedCurrency)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Currency does not match selected accounts',
                availableCurrencies
            });
        }

        // Filter accounts by selected currency
        const accountIds = brokerAccounts
            .filter(account =>
                account.currency === selectedCurrency
            )
            .map(account => account.id);

        filter.brokerAccountId = {
            $in: accountIds
        };

        if (selectedCurrency) {
            filter.currency = selectedCurrency;
        }

        // Symbol filter
        if (symbol) {
            filter.symbol = symbol.trim().toUpperCase();
        }

        // Direction filter
        if (direction) {
            const normalizedDirection =
                direction.trim().toUpperCase();

            if (!['BUY', 'SELL'].includes(normalizedDirection)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid trade direction'
                });
            }

            filter.direction = normalizedDirection;
        }

        // Strategy filter
        // if (strategy) {
        //     filter.strategy = strategy.trim();
        // }

        // Validate date filters
        let parsedStartDate = null;
        let parsedEndDate = null;

        if (startDate) {
            parsedStartDate = new Date(startDate);

            if (Number.isNaN(parsedStartDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid start date'
                });
            }
        }

        if (endDate) {
            parsedEndDate = new Date(endDate);

            if (Number.isNaN(parsedEndDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid end date'
                });
            }

            // Include complete day for YYYY-MM-DD format
            if (/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
                parsedEndDate.setUTCHours(23, 59, 59, 999);
            }
        }

        if (
            parsedStartDate &&
            parsedEndDate &&
            parsedStartDate > parsedEndDate
        ) {
            return res.status(400).json({
                success: false,
                message: 'Start date cannot be after end date'
            });
        }

        // Fetch analytics from service
        const analytics = await analyticsService.getOverview({
            filter,
            currency: selectedCurrency,
            startDate: parsedStartDate,
            endDate: parsedEndDate
        });
        console.log('Analytics fetched successfully');

        return res.status(200).json({
            success: true,
            message: 'Trading analytics fetched successfully',

            data: analytics,

            filters: {
                brokerAccountId: brokerAccountId || null,
                symbol: filter.symbol || null,
                direction: filter.direction || null,
                strategy: filter.strategy || null,
                accountType: accountType || null,
                currency: selectedCurrency,
                startDate: parsedStartDate,
                endDate: parsedEndDate
            }
        });

    } catch (error) {
        console.error('Error fetching analytics overview:', error);

        return res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

module.exports = {getOverview};
