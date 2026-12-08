const express = require('express');

const loginAbl = require('../abl/auth/loginAbl');
const meAbl = require('../abl/auth/meAbl');
const logoutAbl = require('../abl/auth/logoutAbl');
const wrap = require('../middleware/wrap');

function createAuthRouter(users) {
  const router = express.Router();

  router.post('/login', wrap(loginAbl(users)));
  router.get('/me', meAbl);
  router.post('/logout', wrap(logoutAbl));

  return router;
}

module.exports = createAuthRouter;
