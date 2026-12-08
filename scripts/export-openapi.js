const fs = require('node:fs');
const path = require('node:path');
const { createOpenApi } = require('../docs/openapi');
const { schemas } = require('../validation/schemas');
fs.writeFileSync(
  path.join(__dirname, '../docs/openapi.json'),
  JSON.stringify(createOpenApi(schemas), null, 2) + '\n',
);
console.log('Updated docs/openapi.json');
