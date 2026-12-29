const BrokerAccount = require('../models/brokerAccountModel');
const User = require('../models/userModel');

const handleError = (res, error, context) => {
    console.error(`${context} error:`, error);

    if (error.code === 11000) {
        return res.status(409).json({
            success: false,
            message: 'Broker account already exists',
        });
    }

    if (error.name === 'ValidationError') {
        return res.status(400).json({
            success: false,
            message: Object.values(error.errors).map((item) => item.message).join(', '),
        });
    }

    return res.status(500).json({
        success: false,
        message: 'Internal server error',
    });
};

exports.createBrokerAccount = async (req, res) => {
    try {
        const {userId,brokerName,platform,accountNumber,accountType,currency,initialBalance} = req.body;

        // Check authentication
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'Please provide userId'
            });
        }

        // Validate required fields
        if (!brokerName || !platform || !accountNumber) {
            return res.status(400).json({
                success: false,
                message: 'Please provide all required fields like brokerName, platform, and accountNumber'
            });
        }

        const user = await User.findOne({ id: userId });
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Normalize account details
        const normalizedBrokerName = brokerName.trim().toUpperCase();
        const normalizedPlatform = platform.trim().toUpperCase();
        const normalizedAccountNumber = String(accountNumber).trim();

        // Check if broker account already exists
        const existingAccount = await BrokerAccount.findOne({
            userId,
            brokerName: normalizedBrokerName,
            platform: normalizedPlatform,
            accountNumber: normalizedAccountNumber,
        });

        if (existingAccount) {
            return res.status(409).json({
                success: false,
                message: 'Broker account already exists'
            });
        }

        // Create broker account
        const brokerAccount = await BrokerAccount.create({
            userId,
            brokerName: normalizedBrokerName,
            platform: normalizedPlatform,
            accountNumber: normalizedAccountNumber,
            accountType,
            currency,
            initialBalance
        });

        return res.status(201).json({
            success: true,
            message: 'Broker account created successfully',
            data: brokerAccount
        });
    } catch (error) {
        return handleError(res, error, 'createBrokerAccount');
    }
};

// exports.getBrokerAccounts = async (req, res) => {
//     try {
//         const { userId, platform, accountType, isActive } = req.query;

//         if (!userId) {
//             return res.status(400).json({
//                 success: false,
//                 message: 'User ID is required',
//             });
//         }

//         const filter = { userId };

//         if (platform) {
//             filter.platform = platform;
//         }

//         if (accountType) {
//             filter.accountType = accountType;
//         }

//         if (isActive !== undefined) {
//             filter.isActive = isActive === 'true';
//         }

//         const brokerAccounts = await BrokerAccount.find(filter).sort({ createdAt: -1 });

//         return res.status(200).json({
//             success: true,
//             message: 'Broker accounts fetched successfully',
//             data: brokerAccounts,
//         });
//     } catch (error) {
//         return handleError(res, error, 'getBrokerAccounts');
//     }
// };

exports.getBrokerAccountById = async (req, res) => {
    try {
        const brokerAccount = await BrokerAccount.findOne({ id: req.params.id });

        if (!brokerAccount) {
            return res.status(404).json({
                success: false,
                message: 'Broker account not found',
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Broker account fetched successfully',
            data: brokerAccount,
        });
    } catch (error) {
        return handleError(res, error, 'getBrokerAccountById');
    }
};

exports.updateBrokerAccount = async (req, res) => {
   try {
        // const {userId} = req.body;
        const { id } = req.params;

        // if (!userId) {
        //     return res.status(401).json({
        //         success: false,
        //         message: 'Please provide userId to update the broker account'
        //     });
        // }

        // Find broker account associated with the user
        const brokerAccount = await BrokerAccount.findOne({id});

        if (!brokerAccount) {
            return res.status(404).json({
                success: false,
                message: 'Broker account not found'
            });
        }

        // Fields allowed to be updated
        const allowedFields = [
            'brokerName',
            'platform',
            'accountNumber', 
            'accountType',
            'currency',
            'initialBalance'
        ];

        const updateData = {};

        allowedFields.forEach((field) => {
            if (req.body[field] !== undefined) {
                updateData[field] = req.body[field];
            }
        });

        // Check if there are any fields to update
        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({
                success: false,
                message: 'No valid fields provided for update'
            });
        }

        // Update broker account
        const updatedAccount = await BrokerAccount.findOneAndUpdate(
            {
                id
                
            },
            {
                $set: updateData
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!updatedAccount) {
            return res.status(404).json({
                success: false,
                message: 'Broker account not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Broker account updated successfully',
            data: updatedAccount
        });
    } catch (error) {
        return handleError(res, error, 'updateBrokerAccount');
    }
};

// exports.deleteBrokerAccount = async (req, res) => {
//     try {
//         const brokerAccount = await BrokerAccount.findOneAndDelete({ id: req.params.id });

//         if (!brokerAccount) {
//             return res.status(404).json({
//                 success: false,
//                 message: 'Broker account not found',
//             });
//         }

//         return res.status(200).json({
//             success: true,
//             message: 'Broker account deleted successfully',
//             data: { id: brokerAccount.id },
//         });
//     } catch (error) {
//         return handleError(res, error, 'deleteBrokerAccount');
//     }
// };
    