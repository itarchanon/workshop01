const express = require('express');
const router = express.Router();
const { register, login, approveUser } = require('../controllers/authController');
const auth = require('../middleware/auth');

router.post('/register', register);
router.post('/login', login);
router.put('/users/:id/approve', auth, approveUser);

module.exports = router;