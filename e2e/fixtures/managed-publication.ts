import { test as base } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const publish = (mode: 'update' | 'retire' | 'restore') => execFileSync('bun', ['e2e/fixtures/catalog-publication.ts', mode], { stdio: 'pipe' });
export const publicationSql = (command: string) => execFileSync('bunx', ['wrangler', 'd1', 'execute', 'nextmajor-local', '--local', '--json', '--command', command], { stdio: 'pipe' });

export const test = base.extend<{ managedPublication: typeof publish }>({
  managedPublication: async ({}, use) => {
    publish('restore');
    await use(publish);
    // Playwright runs fixture teardown even when a pending action outlives the test timeout.
    try { publicationSql('DROP TRIGGER IF EXISTS reject_publication'); }
    finally { publish('restore'); }
  },
});
