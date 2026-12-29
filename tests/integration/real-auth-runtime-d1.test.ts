import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import { withRuntime } from '../fixtures/clerk-real/launch';
import { runtimeControl, withD1Controls } from '../fixtures/clerk-real/runtime';

test('real-auth controls modify only the disposable D1 used by another runtime connection', async () => {
  await withRuntime(async (root) => {
    const migration = Bun.spawn(
      [
        'node',
        'node_modules/wrangler/bin/wrangler.js',
        'd1',
        'migrations',
        'apply',
        'DB',
        '--local',
        '--persist-to',
        '.wrangler/state',
      ],
      {
        cwd: root,
        env: { PATH: process.env.PATH!, HOME: root, CI: '1', WRANGLER_SEND_METRICS: 'false' },
        stdout: 'ignore',
        stderr: 'ignore',
      },
    );
    expect(await migration.exited).toBe(0);
    const options = {
      configPath: join(root, 'wrangler.jsonc'),
      persist: { path: join(root, '.wrangler/state/v3') },
    };
    const control = await getPlatformProxy<Env>(options);
    const app = await getPlatformProxy<Env>(options);
    try {
      const socket = join(root, 'control.sock');
      await withD1Controls(
        socket,
        control.env.DB,
        async () => {
          throw Error('Static releases only');
        },
        async () => {
          await runtimeControl(
            'sql',
            "INSERT INTO plans (id, student_id, opportunity_id, created_at, last_source, logo_path) VALUES ('run-plan', 'run-owner', 'retired', '2026-07-01', '{}', '')",
            socket,
          );
          await runtimeControl(
            'sql',
            "UPDATE plans SET state = 'submitted', submitted_at = '' WHERE id = 'run-plan'",
            socket,
          );
          expect(
            await app.env.DB.prepare(
              "SELECT state, submitted_at FROM plans WHERE id = 'run-plan'",
            ).first(),
          ).toEqual({ state: 'submitted', submitted_at: '' });
        },
      );
    } finally {
      await app.dispose();
      await control.dispose();
    }
  });
}, 60_000);
