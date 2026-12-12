const sendResponse = require('../utils/response');

// ใช้ต่อท้าย auth เสมอ เพราะต้องพึ่ง req.user ที่ auth แนบไว้
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return sendResponse(res, 403, 'forbidden', null);
  }
  next();
};

module.exports = requireRole;