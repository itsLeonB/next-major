import { expect } from '@playwright/test';
import { test } from './fixtures/clerk-mock/fixtures';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
const hash = (buffer: Buffer) => createHash('sha256').update(buffer).digest('hex');
test('private Opportunity references reproduce actual legacy create/edit states in both languages and widths', async () => {
  test.setTimeout(60_000);
  const output = await mkdtemp(join(tmpdir(), 'nextmajor-private-reference-'));
  try {
    await promisify(execFile)('bun', ['--no-env-file', 'scripts/capture-private-reference.ts', output], { timeout: 55_000 });
    const recorded = JSON.parse(await readFile('tests/reference/private/manifest.json', 'utf8'));
    expect(JSON.parse(await readFile(join(output, 'manifest.json'), 'utf8'))).toEqual({ ...recorded, source: 'tests/reference/legacy/index.html' });
    expect(recorded.sha256).toBe(hash(await readFile('tests/reference/legacy/index.html')));
    for (const width of [390,1440]) for (const lang of ['id','en']) for (const state of ['create','edit']) {
      const name = `${width}-${lang}-${state}-dialog.png`;
      await expect(await readFile(join(output, name))).toMatchSnapshot(['private', name], { maxDiffPixels: 0 });
    }
  } finally { await rm(output, { recursive: true, force: true }); }
});
