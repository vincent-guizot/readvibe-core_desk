import fs from 'node:fs';
import path from 'node:path';
import { buildOpenApiDocument } from '../src/docs/openapi';

const doc = buildOpenApiDocument();
const json = JSON.stringify(doc, null, 2) + '\n';
const targets = [
  path.resolve(__dirname, '../docs/openapi.json'),
  path.resolve(__dirname, '../../../documentations/api/openapi.json'),
];

for (const target of targets) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, json, 'utf8');
  console.log(`Exported OpenAPI (${Object.keys(doc.paths).length} paths) -> ${target}`);
}
