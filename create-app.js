const express = require('express');
const session = require('express-session');
const { createRouter } = require('./controller/api');
const { AppError } = require('./lib/errors');
function createApp({ users, auth, catalog, health, sessionSecret, logger = console }) {
  if (!sessionSecret || sessionSecret.length < 32) throw new Error('SESSION_SECRET must contain at least 32 characters');
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));
  app.use((req, res, next) => {
    if (['POST', 'PATCH', 'PUT'].includes(req.method) && !req.is('application/json')) {
      return next(new AppError(415, 'unsupportedMediaType', 'Send application/json (use {} for an empty body)'));
    }
    next();
  });
  app.use(session({
    name: 'exam.sid', secret: sessionSecret, resave: false, saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', maxAge: 30 * 60 * 1000 },
    rolling: false,
  }));
  app.use((req, res, next) => {
    if (req.session.userId && (!req.session.authenticatedAt || Date.now() - req.session.authenticatedAt >= 30 * 60 * 1000)) {
      return req.session.regenerate((error) => error ? next(error) : next());
    }
    // Load the current role from the database, never from a client-supplied field.
    Promise.resolve(req.session.userId ? users.get(req.session.userId) : undefined)
      .then((user) => { req.user = user; next(); }).catch(next);
  });
  app.use(createRouter({ auth, catalog, health }));
  app.use((error, req, res, next) => { // eslint-disable-line no-unused-vars
    if (error.type === 'entity.parse.failed') error = new AppError(400, 'invalidInput', 'Malformed JSON');
    if (error.type === 'entity.too.large') error = new AppError(413, 'payloadTooLarge', 'Request body too large');
    if (!(error instanceof AppError)) {
      logger.error(error);
      error = new AppError(500, 'internalError', 'Unexpected server error');
    }
    res.status(error.status).json({ error: { code: error.code, message: error.message, ...(error.details ? { details: error.details } : {}) } });
  });
  return app;
}
module.exports = { createApp };
