const express=require('express');
const app=express();
const { connectDB } = require('./config/database');
connectDB();



app.get('/', (req, res) => {
    res.send('Hello World!');
});


const PORT=process.env.PORT || 4000; 
app.listen(PORT,()=>{
    console.log(`Server running on port ${PORT}`);
});

