const express = require('express');
const router = express.Router();
const { register, login, approveUser, getUsers, updateUser, updateUserRole, deleteUser } = require('../controllers/authController');
const auth = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');

router.post('/register', register);
router.post('/login', login);
router.put('/users/:id/approve', auth, requireRole('staff'), approveUser);
router.get('/users', auth, requireRole('staff'), getUsers);
router.put('/users/:id/role', auth, requireRole('staff'), updateUserRole);
router.put('/users/:id', auth, requireRole('staff'), updateUser);
router.delete('/users/:id', auth, requireRole('staff'), deleteUser);

module.exports = router;