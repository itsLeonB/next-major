import { defineConfig } from '@playwright/test';

const port = Number(process.env.NEXTMAJOR_FIXTURE_PORT || 4397);
export default defineConfig({
  testDir: './tests', workers: 1, fullyParallel: false, forbidOnly: true, retries: 0,
  testIgnore: ['**/auth-real*.spec.ts'],
  projects: [
    { name: 'public', testMatch: '**/*.spec.ts', testIgnore: ['**/*-auth.spec.ts', '**/auth-real*.spec.ts', '**/task-focus.spec.ts'], use: { baseURL: `http://127.0.0.1:${process.env.NEXTMAJOR_NORMAL_PORT || port + 1}` } },
    { name: 'features-mocked', testMatch: '**/*-auth.spec.ts', testIgnore: ['**/personal-calendar-auth.spec.ts', '**/private-opportunities-auth.spec.ts', '**/goals-auth.spec.ts', '**/tasks-auth.spec.ts', '**/plans-auth.spec.ts', '**/plan-lifecycle-auth.spec.ts', '**/downloads-auth.spec.ts', '**/support-auth.spec.ts', '**/shell-auth.spec.ts'] },
  ],
  reporter: 'list', outputDir: '.clerk-mock-proof/results',
  use: { baseURL: `http://127.0.0.1:${port}`, locale: 'en-GB', timezoneId: 'Asia/Jakarta', deviceScaleFactor: 1, serviceWorkers: 'block', trace: 'off', video: 'off', screenshot: 'off' },
  snapshotPathTemplate: '{testDir}/reference/{arg}{ext}',
  expect: { toHaveScreenshot: { animations: 'disabled', maxDiffPixels: 0 } },
});
