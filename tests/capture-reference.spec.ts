import { expect } from '@playwright/test';
import { test } from './fixtures/clerk-mock/fixtures';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const run = promisify(execFile);

test('maintained legacy capture completes all bilingual states unattended', async () => {
  test.setTimeout(60_000);
  const output = await mkdtemp(join(tmpdir(), 'nextmajor-reference-'));
  try {
    await run('bun', ['--no-env-file', 'scripts/capture-catalog-reference.ts', output], { timeout: 55_000 });
    const manifest = JSON.parse(await readFile(join(output, 'manifest.json'), 'utf8'));
    const recorded = JSON.parse(await readFile('tests/reference/discovery/manifest.json', 'utf8'));
    expect(manifest).toEqual({ ...recorded, source: 'tests/reference/legacy/index.html' });
    expect(manifest.sha256).toBe(createHash('sha256').update(await readFile('tests/reference/legacy/index.html')).digest('hex'));
    const files = await readdir(output);
    expect(files.filter(name => name.endsWith('.png')).sort()).toEqual(
      ['desktop', 'mobile'].flatMap(size => ['id', 'en'].flatMap(lang => recorded.states.map((state: string) => `${size}-${lang}-${state}.png`))).sort(),
    );
  } finally { await rm(output, { recursive: true, force: true }); }
});
