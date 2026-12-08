const jwt = require('jsonwebtoken');
const User = require('../models/User');
const sendResponse = require('../utils/response');

const auth = async (req, res, next) => {
  try {
    // อ่าน header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return sendResponse(res, 401, 'token is required', null);
    }

    // ตัดคำว่า "Bearer " ออก เหลือแต่ token
    const token = authHeader.split(' ')[1];

    // ตรวจ token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // หา user จาก userId ใน token
    const user = await User.findById(decoded.userId);
    if (!user) {
      return sendResponse(res, 401, 'user not found', null);
    }

    // เช็ค approve อีกครั้ง
    if (!user.isApproved) {
      return sendResponse(res, 401, 'account is waiting for approval', null);
    }

    // แนบ user ไว้ใน req แล้วส่งต่อ
    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return sendResponse(res, 401, 'invalid or expired token', null);
    }
    console.error(error);
    return sendResponse(res, 500, 'internal server error', null);
  }
};

module.exports = auth;