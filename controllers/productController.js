const mongoose = require('mongoose');
const Product = require('../models/Product');
const sendResponse = require('../utils/response');

const getProducts = async (req, res) => {
  try {
    const products = await Product.find();
    return sendResponse(res, 200, 'success', products);
  } catch (error) {
    console.error(error);
    return sendResponse(res, 500, 'internal server error', null);
  }
};

const getProductById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return sendResponse(res, 400, 'invalid product id', null);
    }

    const product = await Product.findById(id);
    if (!product) {
      return sendResponse(res, 400, 'product not found', null);
    }

    return sendResponse(res, 200, 'success', product);
  } catch (error) {
    console.error(error);
    return sendResponse(res, 500, 'internal server error', null);
  }
};

const createProduct = async (req, res) => {
  try {
    const { name, price, stock } = req.body;

    const product = await Product.create({ name, price, stock });

    return sendResponse(res, 201, 'create product success', product);
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return sendResponse(res, 400, error.message, null);
    }
    console.error(error);
    return sendResponse(res, 500, 'internal server error', null);
  }
};

const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return sendResponse(res, 400, 'invalid product id', null);
    }

    // หยิบเฉพาะ field ที่อนุญาต และที่ client ส่งมาจริง
    const { name, price, stock } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (price !== undefined) updates.price = price;
    if (stock !== undefined) updates.stock = stock;

    if (Object.keys(updates).length === 0) {
      return sendResponse(res, 400, 'no data to update', null);
    }

    const product = await Product.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

    if (!product) {
      return sendResponse(res, 400, 'product not found', null);
    }

    return sendResponse(res, 200, 'update product success', product);
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return sendResponse(res, 400, error.message, null);
    }
    console.error(error);
    return sendResponse(res, 500, 'internal server error', null);
  }
};

const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return sendResponse(res, 400, 'invalid product id', null);
    }

    const product = await Product.findByIdAndDelete(id);
    if (!product) {
      return sendResponse(res, 400, 'product not found', null);
    }

    return sendResponse(res, 200, 'delete product success', product);
  } catch (error) {
    console.error(error);
    return sendResponse(res, 500, 'internal server error', null);
  }
};

module.exports = { getProducts, getProductById, createProduct, updateProduct, deleteProduct };