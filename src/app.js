const express=require('express');
const cors = require('cors');
const app=express();
const { connectDB } = require('./config/database');
const userRoutes = require('./routes/userRoutes');
const brokerAccountRoutes = require('./routes/brokerAccountRoute');
const tradeRoutes = require('./routes/tradeRoutes');
const tradeAnalytics = require('./routes/analyticsRoutes');
app.use(cors({ origin: 'http://localhost:5173' }));

// Body parser — MUST be before routes
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) => {
    res.send('Hello Trader!');
});

// Routes
app.use('/api/users', userRoutes);
app.use('/api/broker-accounts', brokerAccountRoutes);
app.use('/api/trades', tradeRoutes);
app.use('/api/analytics', tradeAnalytics);


const PORT=process.env.PORT || 4000; 
connectDB().then(() => {
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
}).catch((err) => {
    console.error('Failed to connect to the database', err);
});

