import { expect, test } from 'bun:test';
import { cp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { withBuildWorkspace } from './workspace';

function build(root: string, ...args: string[]) {
  const result = Bun.spawnSync(['bun', '--no-env-file', 'run', 'build', ...args], {
    cwd: root,
    env: {
      PATH: process.env.PATH!,
      HOME: join(root, 'home'),
      CI: '1',
      WRANGLER_SEND_METRICS: 'false',
    },
  });
  return { exitCode: result.exitCode, output: result.stdout.toString() + result.stderr.toString() };
}

for (const config of ['normal', 'public'])
  test(`${config} build succeeds and route generation ignores colocated tests`, async () => {
    await withBuildWorkspace(async (root) => {
      for (const suffix of ['test', 'spec']) {
        await writeFile(
          join(root, `src/routes/discovery-probe.${suffix}.tsx`),
          `
import { createFileRoute } from '@tanstack/react-router';
import '../this-module-must-not-be-resolved';
export const Route = createFileRoute('/discovery-probe.${suffix}')({ component: () => null });
`,
        );
      }
      const args = [];
      if (config === 'public') {
        const path = 'tests/fixtures/public/vite.normal.ts';
        await cp(path, join(root, path));
        args.push('--configLoader', 'native', '--config', path);
      }
      const result = build(root, ...args);
      expect(result.exitCode, result.output).toBe(0);
      expect(await readFile(join(root, 'src/routeTree.gen.ts'), 'utf8')).not.toContain(
        'discovery-probe',
      );
    });
  }, 120_000);

for (const [module, name, call] of [
  [
    'features/catalog/static-catalog.server',
    'readStaticOpportunity',
    "readStaticOpportunity('mext')",
  ],
  ['db/calendar.server', 'readCalendar', "readCalendar('en')"],
  ['features/auth/session.server', 'readSession', 'readSession()'],
  ['features/plans/plans.server', 'listPlans', "listPlans('not-a-session')"],
  ['db/plans.store.server', 'selectPlans', "selectPlans(null as never, 'not-an-owner')"],
  [
    'db/lifecycle.store.server',
    'changePlanLifecycle',
    "changePlanLifecycle(null as never, 'not-an-owner', 'plan', { action: 'undo' })",
  ],
  ['db/goals.store.server', 'readGoals', "readGoals(null as never, 'not-an-owner')"],
  ['db/tasks.store.server', 'selectTasks', "selectTasks(null as never, 'not-an-owner')"],
  [
    'db/personal-events.store.server',
    'selectEvents',
    "selectEvents(null as never, 'not-an-owner')",
  ],
  [
    'db/private-opportunities.store.server',
    'createPrivate',
    "createPrivate(null as never, 'not-an-owner', null as never)",
  ],
]) {
  test(`production build rejects the server-only browser import: ${module}`, async () => {
    await withBuildWorkspace(async (root) => {
      await writeFile(
        join(root, 'src/routes/import-protection-check.tsx'),
        `
import { createFileRoute } from '@tanstack/react-router';
import { ${name} } from '../${module}';
export const Route = createFileRoute('/import-protection-check')({ component: () => <button onClick={() => void ${call}}>Leak</button> });
`,
      );
      const result = build(root);
      expect(result.exitCode, result.output).not.toBe(0);
      expect(result.output).toContain('Import denied in client environment');
      expect(result.output).toContain(module);
    });
  }, 120_000);
}
