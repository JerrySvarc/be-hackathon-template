const { requireRoles } = require('../../middleware/auth');
const { name, cookie, sessionCall } = require('../../middleware/session');
const { emptyInput, validate } = require('../../validation/schemas');

async function logoutAbl(req, res) {
  requireRoles(req.user);
  validate(emptyInput, req.query);
  validate(emptyInput, req.body ?? {});
  await sessionCall(req.session, 'destroy');
  res.clearCookie(name, cookie);
  res.sendStatus(204);
}

module.exports = logoutAbl;
