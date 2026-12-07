const sendResponse = (res, status, message, data = null) => {
  return res.status(status).json({
    status: status,
    message: message,
    data: data,
  });
};

module.exports = sendResponse;