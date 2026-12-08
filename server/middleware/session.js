const { randomBytes } = require('node:crypto');
const session = require('express-session');

const age = 30 * 60 * 1000;
const name = 'exam.sid';
const cookie = {
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production',
};

function createSession({ secret = process.env.SESSION_SECRET, store } = {}) {
  if (secret === undefined && !cookie.secure) {
    secret = randomBytes(32).toString('hex');
  }
  if (!secret || secret.length < 32) {
    throw new Error('SESSION_SECRET must contain at least 32 characters');
  }
  return session({
    name,
    cookie: { ...cookie, maxAge: age },
    secret,
    store,
    resave: false,
    saveUninitialized: false,
  });
}

function sessionCall(session, method) {
  return new Promise((resolve, reject) =>
    session[method]((error) => (error ? reject(error) : resolve())),
  );
}

module.exports = { age, name, cookie, createSession, sessionCall };
