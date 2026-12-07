require('dotenv').config();
const connectDB = require('./config/db');
const sendResponse = require('./utils/response');

var express = require('express');
var path = require('path');
var cookieParser = require('cookie-parser');
var logger = require('morgan');


var indexRouter = require('./routes/index');
var usersRouter = require('./routes/users');

var authRouter = require('./routes/auth');
var productRouter = require('./routes/products');
var orderRouter = require('./routes/orders');

var app = express();

connectDB();
app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/', indexRouter);
app.use('/users', usersRouter);

app.use('/api/v1', authRouter);
app.use('/api/v1/products', productRouter);
app.use('/api/v1', orderRouter);

app.use((req, res) => {
  return sendResponse(res, 400, 'route not found', null);
});

app.use((err, req, res, next) => {
  console.error(err);
  return sendResponse(res, 500, 'internal server error', null);
});


module.exports = app;
