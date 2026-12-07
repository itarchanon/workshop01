var express = require('express');
var router = express.Router();

/* GET users listing. */
router.get('/', function (req, res, next) {
  res.send('workshop1 is here!!!');
});

module.exports = router;
