import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  workers: 1,
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  testMatch: '**/*.spec.ts',
  testIgnore: ['**/*-auth.spec.ts', '**/auth-real*.spec.ts', '**/task-focus.spec.ts'],
  projects: [{ name: 'public' }],
  reporter: 'list',
  outputDir: process.env.NEXTMAJOR_PUBLIC_RESULTS || 'test-results',
  use: {
    baseURL: `http://127.0.0.1:${process.env.NEXTMAJOR_NORMAL_PORT || 4398}`,
    locale: 'en-GB',
    timezoneId: 'Asia/Jakarta',
    deviceScaleFactor: 1,
    serviceWorkers: 'block',
    trace: 'off',
    video: 'off',
    screenshot: 'off',
  },
  snapshotPathTemplate: '{testDir}/{arg}{ext}',
  expect: { toHaveScreenshot: { animations: 'disabled', maxDiffPixels: 0 } },
});
