import { defineConfig } from '@playwright/test';
import publicConfig from './playwright.config.ts';

export default defineConfig({
  ...publicConfig,
  projects: [{ name: 'features' }],
  testMatch: ['**/*-auth.spec.ts', '**/task-focus.spec.ts'],
  testIgnore: [],
  timeout: 120_000,
  expect: { ...publicConfig.expect, timeout: 15_000 },
  use: {
    ...publicConfig.use,
    actionTimeout: 20_000,
    baseURL: `http://127.0.0.1:${process.env.NEXTMAJOR_NORMAL_PORT || 4400}`,
  },
});
