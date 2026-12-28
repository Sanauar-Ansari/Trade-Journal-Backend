const mongoose=require('mongoose');
const { v4: uuidv4 } = require('uuid');

const userSchema = new mongoose.Schema({
    id: {
        type: String,
        default:()=> uuidv4(),
        immutable: true,
        unique: true
    },
    name: {
            type: String,
            required: [true, 'Name is required'],
            trim: true,
            maxlength: 100
        },

    email: {
            type: String,
            required: [true, 'Email is required'],
            unique: true,
            lowercase: true,
            trim: true,
            match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email']
        },

    mobileNumber: {
        type: String,
        required: [true, 'Mobile number is required'],
        unique: true,
        trim: true,
        match: [/^[0-9]{10}$/, 'Please enter a valid 10-digit mobile number']
    },

    password: {
            type: String,
            required: [true, 'Password is required'],
            minlength: 8,
            select: false
        },

    profileImage: {
            type: String,
            default: null
        },

    role: {
            type: String,
            enum: ['user', 'admin'],
            default: 'user'
        },

    baseCurrency: {
            type: String,
            enum: ['USD', 'INR', 'EUR', 'GBP'],
            default: 'USD'
        },

},      {
    timestamps: true
         }
);

const User = mongoose.model('User', userSchema);
module.exports = User;