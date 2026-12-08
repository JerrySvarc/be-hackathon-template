const express = require('express');
const getAbl = require('../abl/health/getAbl');

const router = express.Router();

router.get('/', getAbl);

module.exports = router;
