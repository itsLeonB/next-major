import { defineConfig } from '@playwright/test';
import { loadEnvFile } from 'node:process';

try {
  loadEnvFile();
} catch (error) {
  if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
}

export default defineConfig({
  testDir: './e2e', testMatch: 'auth-real.spec.ts',
  globalSetup: './e2e/auth-real.setup.ts',
  projects: [{ name: 'auth-real' }],
  workers: 1, fullyParallel: false, forbidOnly: true, retries: 0,
  reporter: './e2e/fixtures/clerk-real/reporter.ts',
  outputDir: './.auth-real/results', preserveOutput: 'never',
  use: {
    baseURL: 'http://127.0.0.1:4399', locale: 'en-GB', timezoneId: 'Asia/Jakarta',
    trace: 'off', video: 'off', screenshot: 'off', serviceWorkers: 'block',
  },
  webServer: {
    command: 'bun --no-env-file e2e/fixtures/clerk-real/launch.ts',
    url: 'http://127.0.0.1:4399', reuseExistingServer: false,
  },
});
