const express = require('express');
const { validate } = require('../validation/schemas');
const { requireRoles } = require('../middleware/auth');
const { AppError } = require('../lib/errors');
const { schemas } = require('../validation/schemas');
const { createOpenApi } = require('../docs/openapi');
const wrap = (handler) => (req, res, next) => Promise.resolve().then(() => handler(req, res)).catch(next);
const sessionCall = (session, method) => new Promise((resolve, reject) => session[method]((error) => error ? reject(error) : resolve()));

function createRouter({ auth, catalog, health }) {
  const router = express.Router();
  // Query parameters are deliberately unsupported; reject rather than silently ignore.
  router.use((req, res, next) => {
    try { validate('empty', req.query); next(); } catch (error) { next(error); }
  });
  router.get('/health', wrap(async (req, res) => { await health(); res.json({ status: 'ok' }); }));
  router.get('/openapi.json', (req, res) => res.json(createOpenApi(schemas)));
  router.post('/auth/login', wrap(async (req, res) => {
    const user = await auth.login(req.body);
    await sessionCall(req.session, 'regenerate');
    req.session.userId = user.id;
    req.session.authenticatedAt = Date.now();
    await sessionCall(req.session, 'save');
    res.json(user);
  }));
  router.get('/auth/me', wrap(async (req, res) => res.json(auth.me(req.user))));
  router.post('/auth/logout', wrap(async (req, res) => {
    requireRoles(req.user);
    validate('empty', req.body);
    await sessionCall(req.session, 'destroy');
    res.clearCookie('exam.sid', { path: '/', httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production' });
    res.status(204).end();
  }));
  router.get('/items', wrap(async (req, res) => res.json(await catalog.listItems())));
  router.get('/items/:id', wrap(async (req, res) => res.json(await catalog.getItem(req.params.id))));
  router.post('/items', wrap(async (req, res) => res.status(201).json(await catalog.createItem(req.user, req.body))));
  router.patch('/items/:id', wrap(async (req, res) => res.json(await catalog.updateItem(req.user, req.params.id, req.body))));
  router.get('/items/:id/loans', wrap(async (req, res) => res.json(await catalog.listItemLoans(req.user, req.params.id))));
  router.get('/loans', wrap(async (req, res) => res.json(await catalog.listOwnLoans(req.user))));
  router.post('/loans', wrap(async (req, res) => res.status(201).json(await catalog.createLoan(req.user, req.body))));
  router.get('/loans/:id', wrap(async (req, res) => res.json(await catalog.getLoan(req.user, req.params.id))));
  router.post('/loans/:id/return', wrap(async (req, res) => {
    requireRoles(req.user, ['editor']);
    validate('empty', req.body);
    res.json(await catalog.returnLoan(req.user, req.params.id));
  }));
  router.get('/loans/:id/audit', wrap(async (req, res) => res.json(await catalog.listAudit(req.user, req.params.id))));
  router.use((req, res, next) => next(new AppError(404, 'notFound', 'Record not found')));
  return router;
}
module.exports = { createRouter };
