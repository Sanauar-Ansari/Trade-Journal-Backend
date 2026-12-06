const User = require('../models/userModel');
const bcrypt = require('bcrypt');

exports.signup=async (req, res) => {
    try {
        const { name, email, mobileNumber, password, role } = req.body;
        
        // Validate required fields
        if (!name || !email || !mobileNumber || !password) {
            return res.status(422).json({
                success: false,
                message: 'Name, email, mobile number and password are required',
                error: {
                    code: 'VALIDATION_ERROR',
                    details: 'All fields are required'
                }
            });
        }

        // Validate mobile number format (10 digits)
        if (!/^\d{10}$/.test(mobileNumber)) {
            return res.status(422).json({
                success: false,
                message: 'Invalid mobile number format',
                error: {
                    code: 'INVALID_MOBILE',
                    details: 'Mobile number must be exactly 10 digits'
                }
            });
        }

        // Validate emailId format (optional field)
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(422).json({
                success: false,
                message: 'Invalid email address format',
                error: {
                    code: 'INVALID_EMAIL',
                    details: 'Please enter a valid email address'
                }
            });
        }

        // Check if user already exists
        const existingUser = await User.findOne({ mobileNumber });
        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: 'User already exists',
                error: {
                    code: 'USER_EXISTS',
                    details: 'A user with this mobile number is already registered'
                }
            });
        }

        // Hash the decrypted password
        const saltRounds = 12;
        let passwordHash;
        try {
            passwordHash = await bcrypt.hash(password, saltRounds);
        } catch (error) {
            console.error('Password hashing error:', error);
            return res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: {
                    code: 'INTERNAL_ERROR',
                    details: 'Failed to process password'
                }
            });
        }

        // Create and save the new user
        const newUser = new User({ name, email, mobileNumber, password: passwordHash, role });
        await newUser.save();

        res.status(201).json({ message: 'User created successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Internal server error' });
    }
};