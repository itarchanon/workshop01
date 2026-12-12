const express = require('express');
const router = express.Router();
const { getProducts, getProductById, createProduct, updateProduct, deleteProduct } = require('../controllers/productController');
const auth = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');




router.get('/', auth, getProducts);
router.get('/:id', auth, getProductById);
router.post('/', auth, requireRole('staff'), createProduct);
router.put('/:id', auth, requireRole('staff'), updateProduct);
router.delete('/:id', auth, requireRole('staff'), deleteProduct);

module.exports = router;