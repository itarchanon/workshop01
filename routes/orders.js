const express = require('express');
const router = express.Router();
const { createOrder, getOrders, getOrdersByProductId } = require('../controllers/orderController');
const auth = require('../middleware/auth');

router.get('/orders', auth, getOrders);
router.get('/products/:id/orders', auth, getOrdersByProductId);
router.post('/products/:id/orders', auth, createOrder);

module.exports = router;