const User = require('../models/userModel');
const bcrypt = require('bcrypt');

exports.signup = async (req, res) => {
    try {
        const { name, email, mobileNumber, password, role } = req.body;

        // Validate required fields
        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Name, email, and password are required',
            });
        }

        // Basic email format validation
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({
                success: false,
                message: 'Please provide a valid email address',
            });
        }

        // Password strength check
        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 6 characters long',
            });
        }

        // Validate mobileNumber if provided
        if (mobileNumber && !/^\d{10}$/.test(mobileNumber)) {
            return res.status(400).json({
                success: false,
                message: 'Mobile number must be 10 digits',
            });
        }

        // Validate role if provided
        const allowedRoles = ['user', 'admin'];
        if (role && !allowedRoles.includes(role)) {
            return res.status(400).json({
                success: false,
                message: `Role must be one of: ${allowedRoles.join(', ')}`,
            });
        }

        // Check for existing user (email or mobile)
        const existingUser = await User.findOne({
            $or: [
                { email: email.toLowerCase() },
                ...(mobileNumber ? [{ mobileNumber }] : []),
            ],
        });

        if (existingUser) {
            const field = existingUser.email === email.toLowerCase() ? 'Email' : 'Mobile number';
            return res.status(409).json({
                success: false,
                message: `${field} is already registered`,
            });
        }

        // Hash password
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        // Create user
        const newUser = await User.create({
            name,
            email: email.toLowerCase(),
            mobileNumber,
            password: hashedPassword,
            role: role || 'user',
        });

        // Remove password from response
        const userResponse = newUser.toObject();
        delete userResponse.password;

        return res.status(201).json({
            success: true,
            message: 'User registered successfully',
            data: userResponse,
        });
    } catch (error) {
        console.error('Signup error:', error);

        // Handle Mongoose duplicate key error as a fallback
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'User with these details already exists',
            });
        }

        // Handle Mongoose validation errors
        if (error.name === 'ValidationError') {
            return res.status(400).json({
                success: false,
                message: Object.values(error.errors).map((e) => e.message).join(', '),
            });
        }

        return res.status(500).json({
            success: false,
            message: 'Internal server error',
        });
    }
};


// controllers/userController.js
exports.getAllUsers = async (req, res) => {
    try {
        // ---- 1. Parse & sanitize query params ----
        const page  = Math.max(parseInt(req.query.page, 10)  || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100); // cap at 100
        const skip  = (page - 1) * limit;

        const { search, role, sortBy = 'createdAt', order = 'desc' } = req.query;

        // ---- 2. Build filter ----
        const filter = {};

        if (role && ['user', 'admin', 'trader'].includes(role)) {
            filter.role = role;
        }

        if (search && search.trim()) {
            const rx = new RegExp(search.trim(), 'i'); // case-insensitive
            filter.$or = [
                { name: rx },
                { email: rx },
                { mobileNumber: rx },
            ];
        }

        // ---- 3. Build sort ----
        const allowedSortFields = ['name', 'email', 'role', 'createdAt', 'updatedAt'];
        const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
        const sortOrder = order === 'asc' ? 1 : -1;
        const sort = { [sortField]: sortOrder };

        // ---- 4. Run query + count in parallel ----
        const [users, total] = await Promise.all([
            User.find(filter)
                .select('-password')          // never leak hashed passwords
                .sort(sort)
                .skip(skip)
                .limit(limit)
                .lean(),
            User.countDocuments(filter),
        ]);

        const totalPages = Math.ceil(total / limit) || 1;

        // ---- 5. Respond ----
        return res.status(200).json({
            success: true,
            message: 'Users fetched successfully',
            data: users,
            pagination: {
                total,
                page,
                limit,
                totalPages,
                hasNextPage: page < totalPages,
                hasPrevPage: page > 1,
            },
        });
    } catch (error) {
        console.error('getAllUsers error:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error',
        });
    }
};