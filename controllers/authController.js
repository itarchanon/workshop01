const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const User = require('../models/User');
const sendResponse = require('../utils/response');
const mongoose = require('mongoose');

const register = async (req, res) => {
  try {
    const { username, password } = req.body;

    // ตรวจ input
    if (!username || !password) {
      return sendResponse(res, 400, 'username and password are required', null);
    }
    if (password.length < 6) {
      return sendResponse(res, 400, 'password must be at least 6 characters', null);
    }

    // เช็ค username ซ้ำ
    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return sendResponse(res, 400, 'username already exists', null);
    }

    // hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // บันทึก
    const user = await User.create({ username, password: hashedPassword });

    // ตอบกลับ (จะไม่ส่ง password กลับเพื่อความปลอดภัย)
    return sendResponse(res, 201, 'register success', {
      _id: user._id,
      username: user.username,
      isApproved: user.isApproved,
    });
  } catch (error) {
    console.error(error);
    return sendResponse(res, 500, 'internal server error', null);
  }
};

const login = async (req, res) => {
  try {
    const { username, password } = req.body;

    // ตรวจ input
    if (!username || !password) {
      return sendResponse(res, 400, 'username and password are required', null);
    }

    // หา user
    const user = await User.findOne({ username });
    if (!user) {
      return sendResponse(res, 401, 'invalid username or password', null);
    }

    // เทียบ password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return sendResponse(res, 401, 'invalid username or password', null);
    }

    // เช็คว่าถูก approve แล้วหรือยัง
    if (!user.isApproved) {
      return sendResponse(res, 401, 'account is waiting for approval', null);
    }

    // ออก token
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
      expiresIn: '1d',
    });

    // ตอบกลับ
    return sendResponse(res, 200, 'login success', {
      token,
      user: {
        _id: user._id,
        username: user.username,
      },
    });
  } catch (error) {
    console.error(error);
    return sendResponse(res, 500, 'internal server error', null);
  }
};

const approveUser = async (req, res) => {
  try {
    const { id } = req.params;

    // ตรวจรูปแบบ id
    if (!mongoose.isValidObjectId(id)) {
      return sendResponse(res, 400, 'invalid user id', null);
    }

    // หา user
    const user = await User.findById(id);
    if (!user) {
      return sendResponse(res, 400, 'user not found', null);
    }

    // เช็คว่า approve อยู่แล้วหรือไม่
    if (user.isApproved) {
      return sendResponse(res, 400, 'user is already approved', null);
    }

    // approve และบันทึก
    user.isApproved = true;
    await user.save();

    return sendResponse(res, 200, 'approve success', {
      _id: user._id,
      username: user.username,
      isApproved: user.isApproved,
    });
  } catch (error) {
    console.error(error);
    return sendResponse(res, 500, 'internal server error', null);
  }
};

module.exports = { register, login, approveUser };