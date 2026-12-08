const { z } = require('zod');
const { AppError } = require('../lib/errors');

function credential(maxLength, format) {
  return z
    .string()
    .regex(/\S/, 'Must contain a non-whitespace character')
    .refine((value) => Array.from(value).length <= maxLength, `Maximum ${maxLength} characters`)
    .meta({ minLength: 1, maxLength, ...(format && { format }) });
}

const emptyInput = z.strictObject({});
const loginBody = z.strictObject({
  username: credential(120),
  password: credential(256, 'password'),
});

function validate(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new AppError(400, 'invalidInput', 'Input validation failed', result.error.issues);
  }
  return result.data;
}

module.exports = { emptyInput, loginBody, validate };
