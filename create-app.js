const express = require('express');
const session = require('express-session');
const { createRouter } = require('./controller/api');
const { AppError } = require('./lib/errors');

const SESSION_MS = 30 * 60 * 1000;

function createApp({ users, auth, catalog, health, sessionSecret }) {
  if (!sessionSecret || sessionSecret.length < 32) {
    throw new Error('SESSION_SECRET must contain at least 32 characters');
  }

  const app = express();
  const cookie = {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
  };

  function loadUser(req, res, next) {
    const { userId, authenticatedAt } = req.session;
    if (!userId) return next();
    if (!authenticatedAt || Date.now() - authenticatedAt >= SESSION_MS) {
      return req.session.regenerate(next);
    }

    users
      .get(userId)
      .then((user) => {
        req.user = user;
        next();
      })
      .catch(next);
  }

  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));
  app.use(requireJson);
  app.use(
    session({
      name: 'exam.sid',
      secret: sessionSecret,
      resave: false,
      saveUninitialized: false,
      cookie: { ...cookie, maxAge: SESSION_MS },
    }),
  );
  app.use(loadUser);
  app.use(createRouter({ auth, catalog, health, cookie }));
  app.use(sendError);
  return app;
}

function requireJson(req, res, next) {
  if (['POST', 'PATCH', 'PUT'].includes(req.method) && !req.is('application/json')) {
    return next(
      new AppError(415, 'unsupportedMediaType', 'Send application/json (use {} for an empty body)'),
    );
  }
  next();
}

function sendError(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error.type === 'entity.parse.failed') {
    error = new AppError(400, 'invalidInput', 'Malformed JSON');
  } else if (error.type === 'entity.too.large') {
    error = new AppError(413, 'payloadTooLarge', 'Request body too large');
  } else if (!(error instanceof AppError)) {
    console.error(error);
    error = new AppError(500, 'internalError', 'Unexpected server error');
  }

  const { status, code, message, details } = error;
  res.status(status).json({ error: { code, message, details } });
}

module.exports = { createApp };
