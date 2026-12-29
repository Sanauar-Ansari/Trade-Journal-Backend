const express = require('express');
const router = express.Router();
const tradeController = require('../controllers/tradeController');
const { uploadTradeFile } = require('../moddleware/tradeUploadMiddleware');


router.post('/', tradeController.createTrade);
router.get('/', tradeController.getAllTrades);
// Import trades from file
router.post('/import', uploadTradeFile, tradeController.importTrades);

module.exports = router;