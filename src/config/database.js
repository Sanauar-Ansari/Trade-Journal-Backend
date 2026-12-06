const mongoose=require('mongoose');
const dotenv=require('dotenv');
dotenv.config();

const connectDB = async () => { 
    try {
        await mongoose.connect(process.env.MONGODB_URI, {
            
        });
        console.log('Connected to MongoDB successfully');
    } catch (error) {
        console.error('MongoDB connection error:', error); // failure found here
        process.exit(1);  // 2. stop the entire app, report "failure" 
    }
};


module.exports = { connectDB };
