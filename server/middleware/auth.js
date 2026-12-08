const { AppError } = require('../lib/errors');
const { age, sessionCall } = require('./session');

function publicUser({ id, username, displayName, role }) {
  return { id, username, displayName, role };
}

function loadUser(users) {
  return async function resolveUser(req, res, next) {
    const { userId, authenticatedAt } = req.session;
    if (userId) {
      const current =
        authenticatedAt && Date.now() - authenticatedAt < age && (await users.findById(userId));
      if (current) {
        req.user = publicUser(current);
      } else {
        await sessionCall(req.session, 'regenerate');
      }
    }
    next();
  };
}

function requireRoles(user, ...roles) {
  if (!user) throw new AppError(401, 'unauthenticated', 'Login required');
  if (roles.length && !roles.includes(user.role)) {
    throw new AppError(403, 'forbidden', 'Role not permitted');
  }
}

function requireOwner(user, ownerId) {
  requireRoles(user);
  if (user.id !== ownerId) throw new AppError(404, 'notFound', 'Record not found');
}

module.exports = { loadUser, publicUser, requireRoles, requireOwner };
