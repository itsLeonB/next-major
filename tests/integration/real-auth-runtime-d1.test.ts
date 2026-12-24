import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import { importOpportunity } from '../../scripts/import-opportunity';
import { publicationData } from '../fixtures/catalog-publication';
import { withRuntime } from '../fixtures/clerk-real/launch';
import { runtimeControl, withD1Controls } from '../fixtures/clerk-real/runtime';

test('real-auth controls publish and seed only the disposable D1 used by another runtime connection', async () => {
  await withRuntime(async root => {
    const migration = Bun.spawn(['node', 'node_modules/wrangler/bin/wrangler.js', 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', '.wrangler/state'], {
      cwd: root, env: { PATH: process.env.PATH!, HOME: root, CI: '1', WRANGLER_SEND_METRICS: 'false' }, stdout: 'ignore', stderr: 'ignore',
    });
    expect(await migration.exited).toBe(0);
    const options = { configPath: join(root, 'wrangler.jsonc'), persist: { path: join(root, '.wrangler/state/v3') } };
    const control = await getPlatformProxy<Env>(options);
    const app = await getPlatformProxy<Env>(options);
    try {
      await importOpportunity(control.env.DB);
      const socket = join(root, 'control.sock');
      const read = () => app.env.DB.prepare("SELECT active, json_extract(source, '$.name') AS name FROM catalog_opportunities WHERE id = 'mext'").first();
      await withD1Controls(socket, control.env.DB, mode => importOpportunity(control.env.DB, publicationData(mode)), async () => {
        await runtimeControl('publish', 'update', socket);
        expect(await read()).toEqual({ active: 1, name: 'Reviewed MEXT' });
        await runtimeControl('publish', 'retire', socket);
        expect(await read()).toEqual({ active: 0, name: 'Reviewed MEXT' });
        await runtimeControl('sql', "INSERT INTO plans (id, student_id, opportunity_id, created_at, last_source, logo_path) SELECT 'run-plan', 'run-owner', id, '2026-07-01', source, logo_path FROM catalog_opportunities WHERE id = 'mext'", socket);
        await runtimeControl('sql', "UPDATE plans SET state = 'submitted', submitted_at = '' WHERE id = 'run-plan'", socket);
        expect(await app.env.DB.prepare("SELECT state, submitted_at FROM plans WHERE id = 'run-plan'").first()).toEqual({ state: 'submitted', submitted_at: '' });
        await runtimeControl('publish', 'restore', socket);
        expect(await read()).toEqual({ active: 1, name: 'MEXT Scholarship' });
      });
    } finally { await app.dispose(); await control.dispose(); }
  });
}, 60_000);
