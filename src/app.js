const express=require('express');
const app=express();
const { connectDB } = require('./config/database');
const userRoutes = require('./routes/userRoutes');


app.get('/', (req, res) => {
    res.send('Hello World!');
});

// Routes
app.use('/api/users', userRoutes);


const PORT=process.env.PORT || 4000; 
connectDB().then(() => {
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
}).catch((err) => {
    console.error('Failed to connect to the database', err);
});

