
const Trade = require('../models/tradeModel');

// Round numeric values for API response
const round = (value, decimals = 2) => {
    if (value == null || !Number.isFinite(value)) {
        return null;
    }

    return Number(value.toFixed(decimals));
};

// Prevent division by zero
const safeDivide = (numerator, denominator) => {
    return denominator === 0
        ? null
        : numerator / denominator;
};

const getOverview = async ({
    filter,
    currency,
    startDate,
    endDate
}) => {

    // Only closed trades for realized P&L analytics
    const closedTradeFilter = {
        ...filter,
        status: 'closed',
        netProfit: { $type: 'number' },
        closeTime: { $type: 'date' }
    };

    // Apply date range on closing time
    if (startDate) {
        closedTradeFilter.closeTime.$gte = startDate;
    }

    if (endDate) {
        closedTradeFilter.closeTime.$lte = endDate;
    }

    // Currently open positions
    const openTradeFilter = {
        ...filter,
        status: 'open'
    };

    // Execute aggregation and count queries concurrently
    const [aggregationResult, openTrades] = await Promise.all([

        Trade.aggregate([
            {
                $match: closedTradeFilter
            },
            {
                $group: {
                    _id: null,

                    // Trade counts
                    closedTrades: {
                        $sum: 1
                    },

                    winningTrades: {
                        $sum: {
                            $cond: [
                                { $gt: ['$netProfit', 0] },
                                1,
                                0
                            ]
                        }
                    },

                    losingTrades: {
                        $sum: {
                            $cond: [
                                { $lt: ['$netProfit', 0] },
                                1,
                                0
                            ]
                        }
                    },

                    breakevenTrades: {
                        $sum: {
                            $cond: [
                                { $eq: ['$netProfit', 0] },
                                1,
                                0
                            ]
                        }
                    },

                    // Profit and loss
                    grossProfit: {
                        $sum: '$grossProfit'
                    },

                    netPnL: {
                        $sum: '$netProfit'
                    },

                    // Trading costs
                    totalCommission: {
                        $sum: '$commission'
                    },

                    totalSwap: {
                        $sum: '$swap'
                    },

                    totalFees: {
                        $sum: '$fee'
                    },

                    // Total trade quantity
                    totalTradeQuantity: {
                        $sum: '$tradeQuantity'
                    },

                    // Total profit from winning trades
                    totalWinningPnL: {
                        $sum: {
                            $cond: [
                                { $gt: ['$netProfit', 0] },
                                '$netProfit',
                                0
                            ]
                        }
                    },

                    // Total loss from losing trades
                    totalLosingPnL: {
                        $sum: {
                            $cond: [
                                { $lt: ['$netProfit', 0] },
                                '$netProfit',
                                0
                            ]
                        }
                    },

                    // Largest profitable trade
                    largestWinningTrade: {
                        $max: {
                            $cond: [
                                { $gt: ['$netProfit', 0] },
                                '$netProfit',
                                null
                            ]
                        }
                    },

                    // Largest losing trade
                    largestLosingTrade: {
                        $min: {
                            $cond: [
                                { $lt: ['$netProfit', 0] },
                                '$netProfit',
                                null
                            ]
                        }
                    },

                    // Average trade duration in seconds
                    averageTradeDurationSeconds: {
                        $avg: {
                            $divide: [
                                {
                                    $subtract: [
                                        '$closeTime',
                                        '$openTime'
                                    ]
                                },
                                1000
                            ]
                        }
                    }
                }
            }
        ]),

        Trade.countDocuments(openTradeFilter)
    ]);

    // Default values when no closed trades exist
    const stats = aggregationResult[0] || {
        closedTrades: 0,
        winningTrades: 0,
        losingTrades: 0,
        breakevenTrades: 0,

        grossProfit: 0,
        netPnL: 0,

        totalCommission: 0,
        totalSwap: 0,
        totalFees: 0,

        totalTradeQuantity: 0,

        totalWinningPnL: 0,
        totalLosingPnL: 0,

        largestWinningTrade: null,
        largestLosingTrade: null,

        averageTradeDurationSeconds: null
    };

    // Calculate win rate
    const winRate = stats.closedTrades > 0
        ? (stats.winningTrades / stats.closedTrades) * 100
        : null;

    // Calculate loss rate
    const lossRate = stats.closedTrades > 0
        ? (stats.losingTrades / stats.closedTrades) * 100
        : null;

    // Calculate breakeven rate
    const breakevenRate = stats.closedTrades > 0
        ? (stats.breakevenTrades / stats.closedTrades) * 100
        : null;

    // Calculate profit factor
    const profitFactor = safeDivide(
        stats.totalWinningPnL,
        Math.abs(stats.totalLosingPnL)
    );

    // Calculate average winning trade
    const averageWinningTrade = safeDivide(
        stats.totalWinningPnL,
        stats.winningTrades
    );

    // Calculate average losing trade
    const averageLosingTrade = safeDivide(
        stats.totalLosingPnL,
        stats.losingTrades
    );

    // Calculate average P&L per trade
    const averageTradePnL = safeDivide(
        stats.netPnL,
        stats.closedTrades
    );

    // Calculate average win/loss ratio
    const averageWinLossRatio =
        averageWinningTrade !== null &&
        averageLosingTrade !== null
            ? safeDivide(
                averageWinningTrade,
                Math.abs(averageLosingTrade)
            )
            : null;

    // Return formatted analytics
    return {
        currency,

        // Trade counts
        totalTrades: stats.closedTrades + openTrades,
        openTrades,
        closedTrades: stats.closedTrades,

        winningTrades: stats.winningTrades,
        losingTrades: stats.losingTrades,
        breakevenTrades: stats.breakevenTrades,

        // Trade percentages
        winRate: round(winRate),
        lossRate: round(lossRate),
        breakevenRate: round(breakevenRate),

        // Profit and loss
        grossProfit: round(stats.grossProfit),
        netPnL: round(stats.netPnL),

        totalWinningPnL: round(stats.totalWinningPnL),
        totalLosingPnL: round(stats.totalLosingPnL),

        // Trading costs
        totalCommission: round(stats.totalCommission),
        totalSwap: round(stats.totalSwap),
        totalFees: round(stats.totalFees),

        // Performance metrics
        profitFactor: round(profitFactor),

        averageWinningTrade: round(averageWinningTrade),
        averageLosingTrade: round(averageLosingTrade),
        averageTradePnL: round(averageTradePnL),

        largestWinningTrade: round(stats.largestWinningTrade),
        largestLosingTrade: round(stats.largestLosingTrade),

        averageWinLossRatio: round(averageWinLossRatio),
        expectancy: round(averageTradePnL),

        // Trade quantity
        totalTradeQuantity: round(stats.totalTradeQuantity, 8),

        // Trade duration
        averageTradeDurationSeconds: round(
            stats.averageTradeDurationSeconds,
            0
        )
    };
};

module.exports = {
    getOverview
};
