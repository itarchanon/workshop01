const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const User = require('../models/User');
const sendResponse = require('../utils/response');
const mongoose = require('mongoose');

const register = async (req, res) => {
  try {
    const { username, password } = req.body;

    // 1.ตรวจ input
    if (!username || !password) {
      return sendResponse(res, 400, 'username and password are required', null);
    }
    if (password.length < 6) {
      return sendResponse(res, 400, 'password must be at least 6 characters', null);
    }

    // 2.เช็ค username ซ้ำ
    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return sendResponse(res, 400, 'username already exists', null);
    }

    // 3.hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // 4.บันทึก
    const user = await User.create({ username, password: hashedPassword });

    // 5.ตอบกลับ (ไม่ส่ง password กลับ)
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

    // 1. ตรวจ input
    if (!username || !password) {
      return sendResponse(res, 400, 'username and password are required', null);
    }

    // 2. หา user
    const user = await User.findOne({ username });
    if (!user) {
      return sendResponse(res, 401, 'invalid username or password', null);
    }

    // 3. เทียบ password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return sendResponse(res, 401, 'invalid username or password', null);
    }

    // 4. เช็คว่าถูก approve แล้วหรือยัง
    if (!user.isApproved) {
      return sendResponse(res, 401, 'account is waiting for approval', null);
    }

    // 5. ออก token
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
      expiresIn: '1d',
    });

    // 6. ตอบกลับ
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

    // 1. ตรวจรูปแบบ id
    if (!mongoose.isValidObjectId(id)) {
      return sendResponse(res, 400, 'invalid user id', null);
    }

    // 2. หา user
    const user = await User.findById(id);
    if (!user) {
      return sendResponse(res, 400, 'user not found', null);
    }

    // 3. เช็คว่า approve อยู่แล้วหรือไม่
    if (user.isApproved) {
      return sendResponse(res, 400, 'user is already approved', null);
    }

    // 4. approve และบันทึก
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