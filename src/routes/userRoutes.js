const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');


// Route for user signup
router.post('/signup',userController.signup);

// Route for user signin
// router.post('/signin', userController.signin);

// Route to get all users with pagination
router.get('/', userController.getAllUsers);

module.exports = router;    