const express = require('express');
const router = express.Router();

const tradeController = require('../controllers/tradeController');

router.post('/', tradeController.createTrade);
router.get('/', tradeController.getAllTrades);

module.exports = router;