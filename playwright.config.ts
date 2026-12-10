import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './e2e', testMatch: '**/*.spec.ts', workers: 1, fullyParallel: false, forbidOnly: true, retries: 0,
  reporter: 'list', use: { baseURL: 'http://localhost:4320', locale: 'en-GB', timezoneId: 'Asia/Jakarta', deviceScaleFactor: 1, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: { command: 'bun run db:setup && bun run preview -- --host 127.0.0.1 --port 4320', url: 'http://localhost:4320', reuseExistingServer: false, timeout: 120_000 },
  snapshotPathTemplate: '{testDir}/reference/{arg}{ext}',
  expect: { toHaveScreenshot: { animations: 'disabled', maxDiffPixels: 0 } },
});
