const { z } = require('zod');
const { loginBody } = require('../validation/schemas');

const userResponse = {
  description: 'Current user and application role',
  content: { 'application/json': { schema: { $ref: '#/components/schemas/User' } } },
};
const errors = { $ref: '#/components/responses/Error' };
const session = [{ session: [] }];

module.exports = {
  openapi: '3.0.3',
  info: { title: 'Express exam starter', version: '1.0.0' },
  servers: [{ url: '/' }],
  paths: {
    '/': {
      get: {
        summary: 'Check API status',
        responses: {
          200: {
            description: 'API is running',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['status'],
                  properties: { status: { type: 'string', enum: ['ok'] } },
                },
              },
            },
          },
          400: errors,
        },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Start a session with a username and password',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: z.toJSONSchema(loginBody, { target: 'openapi-3.0' }) },
          },
        },
        responses: {
          200: {
            ...userResponse,
            headers: {
              'Set-Cookie': { description: 'Session cookie', schema: { type: 'string' } },
            },
          },
          400: errors,
          401: errors,
          415: errors,
          default: errors,
        },
      },
    },
    '/auth/me': {
      get: {
        summary: 'Read the authenticated identity',
        security: session,
        responses: { 200: userResponse, 400: errors, 401: errors, default: errors },
      },
    },
    '/auth/logout': {
      post: {
        summary: 'Destroy the session and clear the cookie',
        security: session,
        responses: {
          204: { description: 'Logged out' },
          400: errors,
          401: errors,
          default: errors,
        },
      },
    },
  },
  components: {
    securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: 'exam.sid' } },
    schemas: {
      User: {
        type: 'object',
        required: ['id', 'username', 'displayName', 'role'],
        properties: {
          id: { type: 'string' },
          username: { type: 'string' },
          displayName: { type: 'string' },
          role: { type: 'string' },
        },
      },
    },
    responses: {
      Error: {
        description: 'Request failed',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['error'],
              properties: {
                error: {
                  type: 'object',
                  required: ['code', 'message'],
                  properties: {
                    code: { type: 'string' },
                    message: { type: 'string' },
                    details: { type: 'array', items: { type: 'object' } },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
};
