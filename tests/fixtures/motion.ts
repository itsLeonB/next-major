import type { Page } from '@playwright/test';

export const setMotionCookie = (page: Page, value: string) =>
  page.context().addCookies([{ name: 'motion', value, domain: '127.0.0.1', path: '/' }]);
