
const { parse } = require('csv-parse/sync');

// Convert CSV string into number
const parseNumber = (value, defaultValue = null) => {
    if (value == null || String(value).trim() === '') {
        return defaultValue;
    }

    const number = Number(value);

    if (!Number.isFinite(number)) {
        throw new Error(`Invalid numeric value: ${value}`);
    }

    return number;
};

// Convert CSV string into date
const parseDate = (value) => {
    if (!value || !value.trim()) {
        return null;
    }

    // Require an explicit timezone
    if (!/(Z|[+-]\d{2}:\d{2})$/i.test(value.trim())) {
        throw new Error(
            `Date must include a timezone: ${value}`
        );
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        throw new Error(`Invalid date: ${value}`);
    }

    return date;
};

// Read CSV file
const parseTradeCSV = (buffer) => {
    const records = parse(buffer.toString('utf-8'), {
        columns: (headers) => {
            const normalized = headers.map(h => h.trim());

            const requiredHeaders = [
                'externalTradeId',
                'symbol',
                'direction',
                'tradeQuantity',
                'status',
                'entryPrice',
                'exitPrice',
                'stopLoss',
                'takeProfit',
                'grossProfit',
                'commission',
                'swap',
                'fee',
                'openTime',
                'closeTime'
            ];

            for (const header of requiredHeaders) {
                if (!normalized.includes(header)) {
                    throw new Error(
                        `Missing required column: ${header}`
                    );
                }
            }

            if (new Set(normalized).size !== normalized.length) {
                throw new Error('Duplicate CSV column names');
            }

            return normalized;
        },
        skip_empty_lines: true,
        trim: true,
        bom: true,
        max_record_size: 65536
    });

    return records;
};

// Normalize individual CSV record
const normalizeTrade = (record) => {
    const externalTradeId = record.externalTradeId?.trim();

    if (!externalTradeId) {
        throw new Error('External trade ID is required');
    }

    const closeTime = parseDate(record.closeTime);

    return {
        externalTradeId,

        symbol: record.symbol?.trim().toUpperCase(),

        direction: record.direction?.trim().toUpperCase(),

        tradeQuantity: parseNumber(record.tradeQuantity),

        status: record.status?.trim().toLowerCase() ||(closeTime ? 'closed' : 'open'),

        entryPrice: parseNumber(record.entryPrice),

        exitPrice: parseNumber(record.exitPrice),

        stopLoss: parseNumber(record.stopLoss),

        takeProfit: parseNumber(record.takeProfit),

        grossProfit: parseNumber(record.grossProfit),

        commission: parseNumber(record.commission, 0),

        swap: parseNumber(record.swap, 0),

        fee: parseNumber(record.fee, 0),

        openTime: parseDate(record.openTime),

        closeTime,

        // strategy: record.strategy?.trim() || null,

        // notes: record.notes?.trim() || null,

        // tags: record.tags
        //     ? record.tags.split('|')
        //         .map(tag => tag.trim())
        //         .filter(Boolean)
        //     : [],

        // screenshots: []
    };
};

module.exports = {parseTradeCSV,normalizeTrade};
