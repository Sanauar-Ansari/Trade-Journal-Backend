const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');

const brokerAccountSchema = new mongoose.Schema({

    id:{
        type: String,
        default:()=> uuidv4(),
        immutable: true,
        unique: true
    },

    userId: {
        type: String,
        required: [true, 'User ID is required'],
        immutable: true,
        index: true
    },


    brokerName: {
        type: String,
        required: [true, 'Broker name is required'],
        trim: true,
        uppercase: true,
        maxlength: 100
    },

    platform: {
        type: String,
        enum: ['MT4', 'MT5', 'OTHER'],
        required: [true, 'Trading platform is required']
    },

    accountNumber: {
        type: String,
        required: [true, 'Account number is required'],
        trim: true
    },

    accountType: {
        type: String,
        enum: ['real', 'demo'],
        default: 'real'
    },

    currency: {
        type: String,
        uppercase: true,
        trim: true,
        default: 'USD'
    },

    initialBalance: {
        type: Number,
        min: 0,
        default: null
    },

    syncEnabled: {
        type: Boolean,
        default: false
    },

    connectionStatus: {
        type: String,
        enum: ['connected', 'disconnected', 'error'],
        default: 'disconnected'
    },

    lastSyncedAt: {
        type: Date,
        default: null
    },

    isActive: {
        type: Boolean,
        default: true
    }
}, { timestamps: true });

// Prevent duplicate broker accounts for the same user
brokerAccountSchema.index({ userId: 1, brokerName: 1, platform: 1, accountNumber: 1 }, { unique: true });

const BrokerAccount = mongoose.model('BrokerAccount',brokerAccountSchema);
module.exports = BrokerAccount;

