const { AppError } = require('../../lib/errors');
const { hashPassword, verifyPassword } = require('../../lib/password');
const { publicUser } = require('../../middleware/auth');
const { sessionCall } = require('../../middleware/session');
const { emptyInput, loginBody, validate } = require('../../validation/schemas');

function loginAbl(users) {
  const dummyHash = hashPassword('placeholder-for-unknown-accounts');

  return async function login(req, res) {
    validate(emptyInput, req.query);
    if (!req.is('application/json')) {
      throw new AppError(415, 'unsupportedMediaType', 'Send application/json');
    }
    const { username, password } = validate(loginBody, req.body);
    const user = await users.findByUsername(username);
    const valid = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));
    if (!user || !valid) {
      throw new AppError(401, 'invalidCredentials', 'Invalid username or password');
    }

    await sessionCall(req.session, 'regenerate');
    req.session.userId = user.id;
    req.session.authenticatedAt = Date.now();
    await sessionCall(req.session, 'save');

    res.json(publicUser(user));
  };
}

module.exports = loginAbl;
