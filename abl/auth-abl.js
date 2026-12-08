const { AppError } = require('../lib/errors');
const { requireRoles } = require('../middleware/auth');
const { validate } = require('../validation/schemas');
const { verifyPassword, hashPassword } = require('../lib/password');
function createAuthAbl(users) {
  // Unknown accounts still perform a password hash to reduce username timing leaks.
  const dummyHash = hashPassword('not-a-real-account-password');
  return {
    async login(input) {
      validate('login', input);
      const user = await users.findForLogin(input.username);
      const valid = await verifyPassword(input.password, user?.passwordHash || (await dummyHash));
      if (!user || !valid)
        throw new AppError(401, 'invalidCredentials', 'Invalid username or password');
      const { id, username, displayName, role } = user;
      return { id, username, displayName, role };
    },
    me(user) {
      requireRoles(user);
      return user;
    },
    logout(user, input) {
      requireRoles(user);
      validate('empty', input);
    },
  };
}
module.exports = { createAuthAbl };
