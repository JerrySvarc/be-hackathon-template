const { AppError } = require('../lib/errors');
function requireRoles(user, roles) {
  if (!user) throw new AppError(401, 'unauthenticated', 'Login required');
  if (roles && !roles.includes(user.role))
    throw new AppError(403, 'forbidden', 'Role not permitted');
}
module.exports = { requireRoles };
