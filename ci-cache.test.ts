import { expect, test } from 'bun:test';
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'yaml';

test.each([
  ['healthy', 0, false],
  ['missing', 0, true],
  ['unresolved', 1, true],
  ['ldd-failure', 7, false],
  ['recheck-failure', 7, true],
  ['install-failure', 8, true],
  ['no-browser', 1, false],
] as const)('browser dependency check: %s', async (scenario, exitCode, installsDeps) => {
  const workflow = parse(await readFile('.github/workflows/test.yml', 'utf8'));
  const steps = workflow.jobs.test.steps;
  const check = steps.find((step: { run?: string }) => step.run?.includes('libraries=$(ldd'));
  expect(check.if).toBe('matrix.browser');
  const install = steps.findIndex(
    (step: { run?: string }) =>
      step.run === 'node node_modules/@playwright/test/cli.js install --only-shell chromium',
  );
  expect(install).toBeGreaterThan(-1);
  expect(steps.indexOf(check)).toBeGreaterThan(install);
  expect(check['continue-on-error']).toBeUndefined();

  const home = await mkdtemp(join(tmpdir(), 'nextmajor-browser-setup-'));
  try {
    const bin = join(home, 'bin');
    const cache = join(home, '.cache/ms-playwright');
    await mkdir(bin);
    await mkdir(cache, { recursive: true });
    if (scenario !== 'no-browser') await writeFile(join(cache, 'chrome-headless-shell'), '');
    const mocks = {
      ldd: `#!/bin/bash
if [[ "$SCENARIO" == ldd-failure ]]; then exit 7; fi
if [[ -f "$HOME/installed" ]]; then
  if [[ "$SCENARIO" == recheck-failure ]]; then exit 7; fi
  if [[ "$SCENARIO" != unresolved ]]; then exit 0; fi
fi
if [[ "$SCENARIO" != healthy ]]; then echo 'libtest.so => not found'; fi
`,
      node: `#!/bin/bash
printf '%s\\n' "$*" > "$HOME/installed"
if [[ "$SCENARIO" == install-failure ]]; then exit 8; fi
`,
    };
    for (const [name, script] of Object.entries(mocks)) {
      await writeFile(join(bin, name), script);
      await chmod(join(bin, name), 0o755);
    }
    const result = Bun.spawnSync(['bash', '-e', '-o', 'pipefail', '-c', check.run], {
      env: { ...process.env, HOME: home, PATH: `${bin}:${process.env.PATH}`, SCENARIO: scenario },
    });
    expect(result.exitCode).toBe(exitCode);
    expect(await Bun.file(join(home, 'installed')).exists()).toBe(installsDeps);
    if (installsDeps) {
      expect(await readFile(join(home, 'installed'), 'utf8')).toBe(
        'node_modules/@playwright/test/cli.js install-deps chromium\n',
      );
    }
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test('browser cache follows browser revisions, not unrelated dependency changes', async () => {
  const workflow = parse(await readFile('.github/workflows/test.yml', 'utf8'));
  const steps = workflow.jobs.test.steps;
  const cache = steps.find(
    (step: { with?: { path?: string } }) => step.with?.path === '~/.cache/ms-playwright',
  );
  expect(cache.if).toBe('matrix.browser');
  expect(cache.with.key).toBe(
    "playwright-chromium-shell-${{ runner.os }}-${{ runner.arch }}-${{ hashFiles('node_modules/playwright-core/browsers.json') }}",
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
        step.run === 'node node_modules/@playwright/test/cli.js install --only-shell chromium',
    ).if,
  ).toBe('matrix.browser');
  expect(workflow.concurrency['cancel-in-progress']).toBe(
    "${{ github.event_name == 'pull_request' }}",
  );
});
