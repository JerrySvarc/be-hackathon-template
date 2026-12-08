const Ajv = require('ajv');
const ajv = new Ajv({ allErrors: true });
require('ajv-formats')(ajv);
const { AppError } = require('../lib/errors');
const uuid = { type: 'string', format: 'uuid' };
const name = { type: 'string', minLength: 1, maxLength: 120, pattern: '\\S' };
const itemFields = {
  name,
  description: { type: 'string', maxLength: 1000 },
  total: { type: 'integer', minimum: 1, maximum: 100 },
};
const object = (properties, required = Object.keys(properties)) => ({
  type: 'object',
  properties,
  ...(required.length ? { required } : {}),
  additionalProperties: false,
});
const schemas = {
  empty: object({}),
  id: object({ id: uuid }),
  login: object({
    username: { type: 'string', minLength: 1, maxLength: 120, pattern: '\\S' },
    password: { type: 'string', minLength: 1, maxLength: 256 },
  }),
  createItem: object(itemFields, ['name', 'total']),
  updateItem: { ...object(itemFields, []), minProperties: 1 },
  createLoan: object({ itemId: uuid }),
};
const validators = Object.fromEntries(
  Object.entries(schemas).map(([key, schema]) => [key, ajv.compile(schema)]),
);
function validate(key, value) {
  const validator = validators[key];
  if (!validator(value)) {
    throw new AppError(
      400,
      'invalidInput',
      'Input validation failed',
      structuredClone(validator.errors),
    );
  }
}
module.exports = { validate, schemas };
