const mongoose = require('mongoose');
const Product = require('../models/Product');
const Order = require('../models/Order');
const sendResponse = require('../utils/response');

const createOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity } = req.body;

    // ตรวจ id
    if (!mongoose.isValidObjectId(id)) {
      return sendResponse(res, 400, 'invalid product id', null);
    }

    // ตรวจ quantity (ต้องเป็นจำนวนเต็ม >= 1)
    if (!Number.isInteger(quantity) || quantity < 1) {
      return sendResponse(res, 400, 'quantity must be an integer of at least 1', null);
    }

    // เช็คและหัก stock ในคำสั่งเดียว (atomic) ตรงจากฐานข้อมูล
    const product = await Product.findOneAndUpdate(
      { _id: id, stock: { $gte: quantity } },
      { $inc: { stock: -quantity } },
      { new: true }
    );

    if (!product) {
      // แยกว่าไม่พบสินค้า หรือ stock ไม่พอ
      const exists = await Product.exists({ _id: id });
      if (!exists) {
        return sendResponse(res, 400, 'product not found', null);
      }
      return sendResponse(res, 400, 'not enough stock', null);
    }

    // สร้าง Order (ถ้าล้มเหลว คืน stock)
    try {
      const order = await Order.create({
        product: product._id,
        user: req.user._id,
        quantity,
      });
      return sendResponse(res, 201, 'create order success', order);
    } catch (orderError) {
      await Product.findByIdAndUpdate(id, { $inc: { stock: quantity } });
      throw orderError;
    }
  } catch (error) {
    console.error(error);
    return sendResponse(res, 500, 'internal server error', null);
  }
};

const getOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('product', 'name price')
      .populate('user', 'username')
      .sort({ createdAt: -1 });

    return sendResponse(res, 200, 'success', orders);
  } catch (error) {
    console.error(error);
    return sendResponse(res, 500, 'internal server error', null);
  }
};

const getOrdersByProductId = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return sendResponse(res, 400, 'invalid product id', null);
    }

    const exists = await Product.exists({ _id: id });
    if (!exists) {
      return sendResponse(res, 400, 'product not found', null);
    }

    const orders = await Order.find({ product: id })
      .populate('user', 'username')
      .sort({ createdAt: -1 });

    return sendResponse(res, 200, 'success', orders);
  } catch (error) {
    console.error(error);
    return sendResponse(res, 500, 'internal server error', null);
  }
};

module.exports = { createOrder, getOrders, getOrdersByProductId };