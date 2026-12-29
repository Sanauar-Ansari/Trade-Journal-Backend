const express = require('express');
const router = express.Router();
const brokerAccountController = require('../controllers/brokerAccountController');

router.post('/', brokerAccountController.createBrokerAccount);
// router.get('/', brokerAccountController.getBrokerAccounts);
router.get('/:id', brokerAccountController.getBrokerAccountById);
router.patch('/:id', brokerAccountController.updateBrokerAccount);
// router.delete('/:id', brokerAccountController.deleteBrokerAccount);

module.exports = router;
