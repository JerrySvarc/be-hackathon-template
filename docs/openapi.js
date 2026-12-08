// Keep route contracts in one compact table; validation schemas are reused verbatim.
function createOpenApi(schemas) {
  const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
  const paths = {};
  const routes = [
    ['get', '/health', 'Database readiness', null, 'Health', 200, false],
    ['get', '/openapi.json', 'This API contract', null, 'Document', 200, false],
    ['post', '/auth/login', 'Login using demo credentials', 'login', 'User', 200, false],
    ['get', '/auth/me', 'Current identity and role', null, 'User', 200, true],
    ['post', '/auth/logout', 'Destroy session and clear cookie', 'empty', null, 204, true],
    ['get', '/items', 'Public catalog with availability', null, 'Item[]', 200, false],
    ['get', '/items/{id}', 'Public item with availability', null, 'Item', 200, false],
    ['post', '/items', 'Admin: create an item', 'createItem', 'Item', 201, true],
    [
      'patch',
      '/items/{id}',
      'Admin: update at least one item field',
      'updateItem',
      'Item',
      200,
      true,
    ],
    ['get', '/items/{id}/loans', 'Admin: item loans', null, 'Loan[]', 200, true],
    ['get', '/loans', 'Current user’s loans', null, 'Loan[]', 200, true],
    ['post', '/loans', 'Editor: borrow one piece', 'createLoan', 'Loan', 201, true],
    ['get', '/loans/{id}', 'Owner or admin: loan details', null, 'Loan', 200, true],
    [
      'post',
      '/loans/{id}/return',
      'Editor: return own active loan once',
      'empty',
      'Loan',
      200,
      true,
    ],
    [
      'get',
      '/loans/{id}/audit',
      'Owner or admin: audit ordered oldest first',
      null,
      'AuditEvent[]',
      200,
      true,
    ],
  ];
  for (const [method, path, summary, input, output, status, protectedRoute] of routes) {
    const responseSchema = output?.endsWith('[]')
      ? { type: 'array', items: ref(output.slice(0, -2)) }
      : ref(output);
    const operation = {
      summary,
      security: protectedRoute ? [{ session: [] }] : [],
      responses: {
        [status]: {
          description: 'Success',
          ...(output ? { content: { 'application/json': { schema: responseSchema } } } : {}),
        },
        default: { $ref: '#/components/responses/Error' },
      },
    };
    if (path.includes('{id}'))
      operation.parameters = [
        { name: 'id', in: 'path', required: true, schema: schemas.id.properties.id },
      ];
    if (input)
      operation.requestBody = {
        required: true,
        content: { 'application/json': { schema: ref(input) } },
      };
    (paths[path] ||= {})[method] = operation;
  }
  const string = { type: 'string' };
  const uuid = { type: 'string', format: 'uuid' };
  const date = { type: 'string', format: 'date-time' };
  const model = (properties, required = Object.keys(properties)) => ({
    type: 'object',
    properties,
    required,
    additionalProperties: false,
  });
  return {
    openapi: '3.0.3',
    info: {
      title: 'Hackathon lending API',
      version: '1.0.0',
      description:
        'Query parameters are not supported. POST and PATCH require JSON, including {} for empty input.',
    },
    servers: [{ url: 'http://localhost:8889' }],
    paths,
    components: {
      responses: {
        Error: {
          description: 'Request failed',
          content: { 'application/json': { schema: ref('Error') } },
        },
      },
      securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: 'exam.sid' } },
      schemas: {
        ...schemas,
        User: model({
          id: uuid,
          username: string,
          displayName: string,
          role: { enum: ['editor', 'viewer', 'admin'], type: 'string' },
        }),
        Item: model(
          {
            id: uuid,
            ...schemas.createItem.properties,
            available: { type: 'integer', minimum: 0 },
          },
          ['id', 'name', 'description', 'total'],
        ),
        Loan: model({
          id: uuid,
          itemId: uuid,
          ownerId: uuid,
          status: { type: 'string', enum: ['active', 'returned'] },
          createdAt: date,
        }),
        AuditEvent: model({
          id: uuid,
          loanId: uuid,
          actorId: uuid,
          action: { type: 'string', enum: ['loan.created', 'loan.returned'] },
          at: date,
        }),
        Health: model({ status: { type: 'string', enum: ['ok'] } }),
        Document: { type: 'object' },
        Error: model({
          error: model(
            {
              code: string,
              message: string,
              details: { type: 'array', items: { type: 'object' } },
            },
            ['code', 'message'],
          ),
        }),
      },
    },
  };
}
module.exports = { createOpenApi };
