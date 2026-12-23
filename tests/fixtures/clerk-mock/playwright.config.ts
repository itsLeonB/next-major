import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.', testMatch: '**/*.proof.ts', workers: 1, retries: 0, forbidOnly: true,
  reporter: 'line', outputDir: '../../../.clerk-mock-proof/results',
  use: { baseURL: `http://127.0.0.1:${process.env.NEXTMAJOR_FIXTURE_PORT || 4397}`, locale: 'en-GB', timezoneId: 'Asia/Jakarta', deviceScaleFactor: 1, serviceWorkers: 'block', trace: 'off', video: 'off', screenshot: 'off' },
});
