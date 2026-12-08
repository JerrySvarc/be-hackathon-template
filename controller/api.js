const express = require('express');
const { validate, schemas } = require('../validation/schemas');
const { notFound } = require('../lib/errors');
const { createOpenApi } = require('../docs/openapi');
const wrap = (handler) => (req, res, next) =>
  Promise.resolve()
    .then(() => handler(req, res))
    .catch(next);
const sessionCall = (session, method) =>
  new Promise((resolve, reject) => session[method]((error) => (error ? reject(error) : resolve())));

function createRouter({ auth, catalog, health, cookie }) {
  const router = express.Router();
  router.use((req, res, next) => {
    validate('empty', req.query);
    next();
  });
  router.get(
    '/health',
    wrap(async (req, res) => {
      await health();
      res.json({ status: 'ok' });
    }),
  );
  const contract = createOpenApi(schemas);
  router.get('/openapi.json', (req, res) => res.json(contract));
  router.post(
    '/auth/login',
    wrap(async (req, res) => {
      const user = await auth.login(req.body);
      await sessionCall(req.session, 'regenerate');
      req.session.userId = user.id;
      req.session.authenticatedAt = Date.now();
      await sessionCall(req.session, 'save');
      res.json(user);
    }),
  );
  router.get('/auth/me', (req, res) => res.json(auth.me(req.user)));
  router.post(
    '/auth/logout',
    wrap(async (req, res) => {
      auth.logout(req.user, req.body);
      await sessionCall(req.session, 'destroy');
      res.clearCookie('exam.sid', cookie);
      res.status(204).end();
    }),
  );

  router.get(
    '/items',
    wrap(async (req, res) => res.json(await catalog.listItems())),
  );
  router.get(
    '/items/:id',
    wrap(async (req, res) => res.json(await catalog.getItem(req.params.id))),
  );
  router.post(
    '/items',
    wrap(async (req, res) => res.status(201).json(await catalog.createItem(req.user, req.body))),
  );
  router.patch(
    '/items/:id',
    wrap(async (req, res) => res.json(await catalog.updateItem(req.user, req.params.id, req.body))),
  );
  router.get(
    '/items/:id/loans',
    wrap(async (req, res) => res.json(await catalog.listItemLoans(req.user, req.params.id))),
  );

  router.get(
    '/loans',
    wrap(async (req, res) => res.json(await catalog.listOwnLoans(req.user))),
  );
  router.post(
    '/loans',
    wrap(async (req, res) => res.status(201).json(await catalog.createLoan(req.user, req.body))),
  );
  router.get(
    '/loans/:id',
    wrap(async (req, res) => res.json(await catalog.getLoan(req.user, req.params.id))),
  );
  router.post(
    '/loans/:id/return',
    wrap(async (req, res) => res.json(await catalog.returnLoan(req.user, req.params.id, req.body))),
  );
  router.get(
    '/loans/:id/audit',
    wrap(async (req, res) => res.json(await catalog.listAudit(req.user, req.params.id))),
  );
  router.use((req, res, next) => next(notFound()));
  return router;
}
module.exports = { createRouter };
