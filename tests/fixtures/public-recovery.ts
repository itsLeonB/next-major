import type { Page, Route } from '@playwright/test';
import { test, expect } from './public/fixtures';

async function observeRetryClicks(page: Page) {
  const clicks = { total: 0, trusted: 0 };
  await page.exposeFunction('recordPublicRetryClick', (trusted: boolean) => {
    clicks.total++;
    if (trusted) clicks.trusted++;
  });
  const observe = () => {
    document.addEventListener(
      'click',
      (event) => {
        const button = event.target instanceof Element ? event.target.closest('button') : null;
        if (
          ['Try again', 'Coba lagi', 'Retry destinations'].includes(
            button?.textContent?.trim() ?? '',
          )
        ) {
          void (window as Window & { recordPublicRetryClick?: (trusted: boolean) => Promise<void> })
            .recordPublicRetryClick!(event.isTrusted);
        }
      },
      true,
    );
  };
  await page.addInitScript(observe);
  await page.evaluate(observe);
  return clicks;
}

async function finishRoutes(
  page: Page,
  matches: (url: URL) => boolean,
  hold: (route: Route) => Promise<void>,
  pending: Promise<void>[],
  errors: unknown[],
) {
  try {
    await page.unroute(matches, hold);
  } catch (error) {
    errors.push(error);
  }
  for (const result of await Promise.allSettled(pending))
    if (result.status === 'rejected') errors.push(result.reason);
  if (errors.length === 1) throw errors[0];
  if (errors.length) throw new AggregateError(errors, 'Public recovery or route cleanup failed');
}

export async function retryAfterRestore(
  page: Page,
  label: string,
  restore: () => Promise<unknown>,
) {
  const clicks = await observeRetryClicks(page);
  const origin = new URL(page.url()).origin;
  const matches = (url: URL) => url.origin === origin && url.pathname.startsWith('/_serverFn/');
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let requests = 0;
  const pending: Promise<void>[] = [];
  const hold = (route: Route) => {
    requests++;
    const sent = gate.then(() => route.continue());
    pending.push(sent);
    return sent;
  };
  await page.route(matches, hold);
  const errors: unknown[] = [];
  try {
    await page.getByRole('button', { name: label, exact: true }).click();
    await expect.poll(() => requests, 'native retry reaches the held RPC').toBe(1);
    const response = page.waitForResponse((response) => matches(new URL(response.url())));
    await restore();
    release();
    expect((await response).ok()).toBe(true);
    expect(requests, 'native retry sends one real RPC').toBe(1);
    expect(clicks, 'one trusted native retry click').toEqual({ total: 1, trusted: 1 });
  } catch (error) {
    errors.push(error);
  } finally {
    release();
    await finishRoutes(page, matches, hold, pending, errors);
  }
}

export async function withHeldHydration(page: Page, check: (release: () => void) => Promise<void>) {
  const origin = new URL(test.info().project.use.baseURL!).origin;
  const matches = (url: URL) =>
    url.origin === origin && url.pathname.startsWith('/assets/') && url.pathname.endsWith('.js');
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let assets = 0;
  const clicks = await observeRetryClicks(page);
  const pending: Promise<void>[] = [];
  const hold = (route: Route) => {
    assets++;
    const sent = gate.then(() => route.continue());
    pending.push(sent);
    return sent;
  };
  await page.route(matches, hold);
  const errors: unknown[] = [];
  try {
    await check(release);
    expect(assets, 'real hydration assets reached the gate').toBeGreaterThan(0);
    expect(clicks.total, 'SSR recovers without a retry click').toBe(0);
  } catch (error) {
    errors.push(error);
  } finally {
    release();
    await finishRoutes(page, matches, hold, pending, errors);
  }
}
