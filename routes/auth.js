const express = require('express');
const router = express.Router();
const { register, login, approveUser } = require('../controllers/authController');
const auth = require('../middleware/auth');

router.post('/register', register);
router.post('/login', login);
router.put('/users/:id/approve', auth, approveUser);

// router.get('/me', auth, (req, res) => {
//     res.json({ status: 200, message: 'success', data: { _id: req.user._id, username: req.user.username } });
// });

module.exports = router;