import { defineConfig } from '@playwright/test';
import { loadEnvFile } from 'node:process';

try {
  loadEnvFile();
} catch (error) {
  if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
}

const port = Number(process.env.PLAYWRIGHT_PORT || 4320);
const baseURL = `http://localhost:${port}`;
export default defineConfig({
  testDir: './e2e', testMatch: '**/*.spec.ts', workers: 1, fullyParallel: false, forbidOnly: true, retries: 0,
  reporter: 'list', use: { baseURL, locale: 'en-GB', timezoneId: 'Asia/Jakarta', deviceScaleFactor: 1, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: { command: `bun run db:setup && bun run preview -- --host 127.0.0.1 --port ${port}`, url: baseURL, reuseExistingServer: false, timeout: 120_000 },
  snapshotPathTemplate: '{testDir}/reference/{arg}{ext}',
  expect: { toHaveScreenshot: { animations: 'disabled', maxDiffPixels: 0 } },
});
