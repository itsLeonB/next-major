import { expect, test } from 'bun:test';
import { readFile } from 'node:fs/promises';
import { parse } from 'yaml';

test('browser cache follows browser revisions, not unrelated dependency changes', async () => {
  const workflow = parse(await readFile('.github/workflows/test.yml', 'utf8'));
  const steps = workflow.jobs.test.steps;
  const cache = steps.find(
    (step: { with?: { path?: string } }) => step.with?.path === '~/.cache/ms-playwright',
  );
  expect(cache.if).toBe('matrix.browser');
  expect(cache.with.key).toBe(
    "playwright-${{ runner.os }}-${{ runner.arch }}-${{ hashFiles('node_modules/playwright-core/browsers.json') }}",
  );
  const install = steps.findIndex(
    (step: { run?: string }) => step.run === 'bun install --frozen-lockfile',
  );
  expect(install).toBeGreaterThan(-1);
  expect(steps.indexOf(cache)).toBeGreaterThan(install);
  expect(
    (await Bun.file('node_modules/playwright-core/browsers.json').json()).browsers.length,
  ).toBeGreaterThan(0);
  expect(
    steps.find(
      (step: { run?: string }) =>
        step.run === 'node node_modules/@playwright/test/cli.js install --with-deps chromium',
    ).if,
  ).toBe('matrix.browser');
  expect(workflow.concurrency['cancel-in-progress']).toBe(
    "${{ github.event_name == 'pull_request' }}",
  );
});
