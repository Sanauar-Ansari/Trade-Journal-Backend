const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');

const tradeSchema = new mongoose.Schema({

    // ==============================
    // Identification
    // ==============================

    id: {
        type: String,
        default: () => uuidv4(),
        immutable: true,
        unique: true
    },

    userId: {
        type: String,
        required: [true, 'User ID is required'],
        immutable: true
    },

    brokerAccountId: {
        type: String,
        required: [true, 'Broker account ID is required'],
        immutable: true
    },

    // ==============================
    // Trade Information
    // ==============================

    symbol: {
        type: String,
        required: [true, 'Trading symbol is required'],
        trim: true,
        uppercase: true,
        maxlength: 50
    },

    direction: {
        type: String,
        enum: ['BUY', 'SELL'],
        required: [true, 'Trade direction is required']
    },

    tradeQuantity: {
        type: Number,
        required: [true, 'Trade quantity is required'],
        validate: {
            validator: value => Number.isFinite(value) && value > 0,
            message: 'Trade quantity must be greater than zero'
        }
    },

    status: {
        type: String,
        enum: ['open', 'closed'],
        default: 'open'
    },

        // ==============================
    // Price Information
    // ==============================

    entryPrice: {
        type: Number,
        required: [true, 'Entry price is required'],
        min: 0
    },

    exitPrice: {
        type: Number,
        default: null,
        min: 0
    },

    stopLoss: {
        type: Number,
        default: null,
        min: 0
    },

    takeProfit: {
        type: Number,
        default: null,
        min: 0
    },

        // ==============================
    // Financial Information
    // ==============================

    grossProfit: {
        type: Number,
        default: null
    },

    commission: {
        type: Number,
        default: 0
    },

    swap: {
        type: Number,
        default: 0
    },

    fee: {
        type: Number,
        default: 0
    },

    netProfit: {
        type: Number,
        default: null
    },

    currency: {
        type: String,
        required: [true, 'Trade currency is required'],
        uppercase: true,
        trim: true
    },

        // ==============================
    // Trade Timing
    // ==============================

    openTime: {
        type: Date,
        required: [true, 'Trade opening time is required']
    },

    closeTime: {
        type: Date,
        default: null
    },

        // ==============================
    // Broker Synchronization
    // ==============================

    source: {
        type: String,
        enum: ['manual', 'file_import', 'broker_sync'],
        default: 'manual'
    },

    externalTradeId: {
       type: String,
       required: [true, 'External trade ID is required'],
       trim: true,
       maxlength: 100
    },

    lastSyncedAt: {
        type: Date,
        default: null
    },

    // ==============================
    // Trading Journal
    // ==============================

    // strategy: {
    //     type: String,
    //     trim: true,
    //     maxlength: 100,
    //     default: null
    // },

    // notes: {
    //     type: String,
    //     trim: true,
    //     maxlength: 5000,
    //     default: null
    // },

    // tags: {
    //     type: [{
    //         type: String,
    //         trim: true,
    //         maxlength: 50
    //     }],
    //     default: []
    // },

    // screenshots: {
    //     type: [String],
    //     default: []
    // }

}, {
    timestamps: true
});

// Validate trade information and calculate net profit
tradeSchema.pre('validate', function () {

    if (this.closeTime && this.closeTime < this.openTime) {
        this.invalidate(
            'closeTime',
            'Closing time cannot be before opening time'
        );
    }

    if (this.status === 'closed') {

        if (this.exitPrice == null) {
            this.invalidate(
                'exitPrice',
                'Exit price is required for closed trades'
            );
        }

        if (!this.closeTime) {
            this.invalidate(
                'closeTime',
                'Closing time is required for closed trades'
            );
        }

        if (this.grossProfit == null) {
            this.invalidate(
                'grossProfit',
                'Gross profit is required for closed trades'
            );
        }
    }

    if (this.status === 'open') {

        if (this.closeTime != null || this.exitPrice != null) {
            this.invalidate(
                'status',
                'Open trades cannot have closing details'
            );
        }

        if (this.grossProfit != null) {
            this.invalidate(
                'grossProfit',
                'Gross profit must be null for open trades'
            );
        }
    }

    // Calculate net profit using signed financial values
    this.netProfit = this.grossProfit == null? null: this.grossProfit +this.commission +this.swap +this.fee;
});

// Index for fetching user trades
tradeSchema.index({userId: 1,openTime: -1});

// Index for account-wise trading history
tradeSchema.index({userId: 1,brokerAccountId: 1,openTime: -1});

// Index for closed trade analytics
tradeSchema.index({userId: 1,brokerAccountId: 1,status: 1,closeTime: -1});

// Prevent duplicate trades within a broker account
tradeSchema.index({brokerAccountId: 1,externalTradeId: 1},{unique: true});

const Trade = mongoose.model('Trade', tradeSchema);

module.exports = Trade;