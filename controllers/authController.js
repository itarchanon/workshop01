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
        role: user.role,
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

const getUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    return sendResponse(res, 200, 'success', users);
  } catch (error) {
    console.error(error);
    return sendResponse(res, 500, 'internal server error', null);
  }
};

const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { username } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return sendResponse(res, 400, 'invalid user id', null);
    }
    if (!username || !username.trim()) {
      return sendResponse(res, 400, 'username is required', null);
    }

    const user = await User.findByIdAndUpdate(
      id,
      { username },
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return sendResponse(res, 400, 'user not found', null);
    }
    return sendResponse(res, 200, 'update user success', user);
  } catch (error) {
    if (error.code === 11000) {
      return sendResponse(res, 400, 'username already exists', null);
    }
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return sendResponse(res, 400, error.message, null);
    }
    console.error(error);
    return sendResponse(res, 500, 'internal server error', null);
  }
};

const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return sendResponse(res, 400, 'invalid user id', null);
    }
    if (String(req.user._id) === id) {
      return sendResponse(res, 400, 'cannot delete yourself', null);
    }

    const user = await User.findByIdAndDelete(id).select('-password');
    if (!user) {
      return sendResponse(res, 400, 'user not found', null);
    }
    return sendResponse(res, 200, 'delete user success', user);
  } catch (error) {
    console.error(error);
    return sendResponse(res, 500, 'internal server error', null);
  }
};

const updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return sendResponse(res, 400, 'invalid user id', null);
    }
    if (!['customer', 'staff'].includes(role)) {
      return sendResponse(res, 400, 'role must be customer or staff', null);
    }
    if (String(req.user._id) === id) {
      return sendResponse(res, 400, 'cannot change your own role', null);
    }

    const user = await User.findByIdAndUpdate(
      id,
      { role },
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return sendResponse(res, 400, 'user not found', null);
    }
    return sendResponse(res, 200, 'update role success', user);
  } catch (error) {
    console.error(error);
    return sendResponse(res, 500, 'internal server error', null);
  }
};

module.exports = { register, login, approveUser, getUsers, updateUser, deleteUser, updateUserRole };