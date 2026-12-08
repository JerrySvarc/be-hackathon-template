const { emptyInput, validate } = require('../../validation/schemas');

function getAbl(req, res) {
  validate(emptyInput, req.query);
  res.json({ status: 'ok' });
}

module.exports = getAbl;
