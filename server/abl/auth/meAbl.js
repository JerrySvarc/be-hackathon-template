const { requireRoles } = require('../../middleware/auth');
const { emptyInput, validate } = require('../../validation/schemas');

function meAbl(req, res) {
  requireRoles(req.user);
  validate(emptyInput, req.query);
  res.json(req.user);
}

module.exports = meAbl;
