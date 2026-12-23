import { defineConfig } from '@playwright/test';
import { developmentKeys } from './tests/fixtures/clerk-real/credentials.ts';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadEnvFile } from 'node:process';

try {
  loadEnvFile(new URL('./.env', import.meta.url));
} catch (error) {
  if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
}

// Playwright reloads this config in workers. They must inherit the launcher's socket.
if (process.env.TEST_WORKER_INDEX === undefined) {
  const root = mkdtempSync(join(tmpdir(), 'nextmajor-ipc-'));
  process.env.NEXTMAJOR_REAL_SOCKET = join(root, 'control.sock');
  process.once('exit', () => rmSync(root, { recursive: true, force: true }));
}

export default defineConfig({
  testDir: './tests', testMatch: ['auth-real.spec.ts', 'personal-calendar-auth.spec.ts', 'private-opportunities-auth.spec.ts', 'goals-auth.spec.ts', 'tasks-auth.spec.ts', 'task-focus.spec.ts', 'plans-auth.spec.ts', 'plan-lifecycle-auth.spec.ts', 'downloads-auth.spec.ts', 'support-auth.spec.ts', 'shell-auth.spec.ts'],
  globalSetup: './tests/auth-real.setup.ts',
  projects: [{ name: 'auth-real' }],
  workers: 1, fullyParallel: false, forbidOnly: true, retries: 0,
  reporter: './tests/fixtures/clerk-real/reporter.ts',
  timeout: 120_000, expect: { timeout: 15_000, toHaveScreenshot: { animations: 'disabled', maxDiffPixels: 0 } },
  snapshotPathTemplate: '{testDir}/reference/{arg}{ext}',
  outputDir: `./.auth-real/results-${process.pid}`, preserveOutput: 'never',
  use: {
    baseURL: 'http://127.0.0.1:4399', locale: 'en-GB', timezoneId: 'Asia/Jakarta', deviceScaleFactor: 1,
    actionTimeout: 20_000, trace: 'off', video: 'off', screenshot: 'off', serviceWorkers: 'block',
  },
  webServer: developmentKeys() && {
    timeout: 120_000, gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
    command: 'bun tests/fixtures/clerk-real/launch.ts',
    url: 'http://127.0.0.1:4399/assets/brand.svg', reuseExistingServer: false,
  },
});
