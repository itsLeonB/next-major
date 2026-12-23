import { defineConfig } from '@playwright/test';
import { developmentKeys } from './tests/fixtures/clerk-real/credentials.ts';
import { loadEnvFile } from 'node:process';

try {
  loadEnvFile();
} catch (error) {
  if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
}

export default defineConfig({
  testDir: './tests', testMatch: 'auth-real.spec.ts',
  globalSetup: './tests/auth-real.setup.ts',
  projects: [{ name: 'auth-real' }],
  workers: 1, fullyParallel: false, forbidOnly: true, retries: 0,
  reporter: './tests/fixtures/clerk-real/reporter.ts',
  timeout: 120_000, expect: { timeout: 15_000 },
  outputDir: `./.auth-real/results-${process.pid}`, preserveOutput: 'never',
  use: {
    baseURL: 'http://127.0.0.1:4399', locale: 'en-GB', timezoneId: 'Asia/Jakarta',
    actionTimeout: 20_000, trace: 'off', video: 'off', screenshot: 'off', serviceWorkers: 'block',
  },
  webServer: developmentKeys() && {
    timeout: 120_000, gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
    command: 'bun --no-env-file tests/fixtures/clerk-real/launch.ts',
    url: 'http://127.0.0.1:4399/assets/brand.svg', reuseExistingServer: false,
  },
});
