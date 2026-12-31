import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const config = JSON.parse(readFileSync(new URL('./wrangler.jsonc', import.meta.url), 'utf8'));
const migrations = JSON.parse(
  readFileSync(new URL('./wrangler.preview-migrations.json', import.meta.url), 'utf8'),
);
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

test('Preview migrations target the Preview database, not production', () => {
  const database = migrations.d1_databases[0];
  expect(database.binding).toBe('DB');
  expect(database.database_id).toBe(config.previews.d1_databases[0].database_id);
  expect(database.database_id).not.toBe(config.d1_databases[0].database_id);
  expect(database.migrations_dir).toBe(config.d1_databases[0].migrations_dir);
});

test('Preview deployment requires migrations to pass first', () => {
  expect(pkg.scripts['deploy:preview']).toBe(
    'wrangler d1 migrations apply DB --remote --config wrangler.preview-migrations.json && wrangler preview',
  );
});
