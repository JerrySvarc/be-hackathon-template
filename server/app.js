const express = require('express');
const swaggerUi = require('swagger-ui-express');

const healthController = require('./controller/health');
const createAuthRouter = require('./controller/auth');
const createUserDao = require('./dao/user-dao');
const openApi = require('./docs/openapi');
const { AppError } = require('./lib/errors');
const { loadUser } = require('./middleware/auth');
const { createSession } = require('./middleware/session');
const wrap = require('./middleware/wrap');

const app = express();
const users = createUserDao();

app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));
app.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(openApi, {
    swaggerOptions: { validatorUrl: null },
  }),
);
app.use('/', healthController);
app.use(createSession());
app.use(wrap(loadUser(users)));
app.use('/auth', createAuthRouter(users));

app.use((req, res, next) => next(new AppError(404, 'notFound', 'Route not found')));
app.use((error, req, res, next) => {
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
});

if (require.main === module) {
  const port = Number(process.env.PORT ?? 8889);
  app.listen(port, () => console.log(`API listening on port ${port}`));
}

module.exports = app;
