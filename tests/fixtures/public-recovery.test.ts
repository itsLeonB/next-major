import { expect, spyOn, test } from 'bun:test';
import type { Page, Route, TestInfo } from '@playwright/test';
import { test as browserTest } from './public/fixtures';
import { retryAfterRestore, withHeldHydration } from './public-recovery';

function heldPage(sendErrors: (Error | undefined)[], removalError?: Error) {
  let hold!: (route: Route) => Promise<void>;
  let recordClick!: (trusted: boolean) => void;
  let removed = 0,
    settled = 0;
  const sends: Promise<void>[] = [];
  const send = () => {
    const error = sendErrors[sends.length];
    const pending = hold({
      continue: async () => {
        try {
          await Promise.resolve();
          if (error) throw error;
        } finally {
          settled++;
        }
      },
    } as Route);
    void pending.catch(() => {});
    sends.push(pending);
  };
  const page = {
    url: () => 'http://127.0.0.1:4535/support',
    exposeFunction: async (_name: string, callback: typeof recordClick) => {
      recordClick = callback;
    },
    addInitScript: async () => {},
    evaluate: async () => {},
    route: async (_matches: unknown, handler: typeof hold) => {
      hold = handler;
    },
    unroute: async () => {
      removed++;
      if (removalError) throw removalError;
    },
    getByRole: () => ({
      click: async () => {
        recordClick(true);
        send();
      },
    }),
    waitForResponse: async () => ({ ok: () => true }),
  } as unknown as Page;
  return { page, send, sends, removed: () => removed, settled: () => settled };
}

for (const kind of ['retry', 'hydration'] as const) {
  test(`${kind} cleanup removes routes, drains sends and retains body/send errors`, async () => {
    const body = new Error('body failed'),
      send = new Error('send failed');
    const held = heldPage(kind === 'retry' ? [send] : [send, undefined]);
    const info = spyOn(browserTest, 'info').mockReturnValue({
      project: { use: { baseURL: 'http://127.0.0.1:4535' } },
    } as TestInfo);
    let failure: unknown;
    try {
      if (kind === 'retry')
        await retryAfterRestore(held.page, 'Try again', async () => {
          throw body;
        });
      else
        await withHeldHydration(held.page, async () => {
          held.send();
          held.send();
          throw body;
        });
    } catch (error) {
      failure = error;
    } finally {
      info.mockRestore();
    }
    expect(held.removed()).toBe(1);
    expect(held.settled()).toBe(held.sends.length);
    expect(failure).toBeInstanceOf(AggregateError);
    expect((failure as AggregateError).errors).toEqual([body, send]);
  });
}

test('hydration cleanup drains sends even when route removal fails', async () => {
  const remove = new Error('removal failed'),
    send = new Error('send failed');
  const held = heldPage([send, undefined], remove);
  const info = spyOn(browserTest, 'info').mockReturnValue({
    project: { use: { baseURL: 'http://127.0.0.1:4535' } },
  } as TestInfo);
  let failure: unknown;
  try {
    await withHeldHydration(held.page, async (release) => {
      held.send();
      held.send();
      release();
    });
  } catch (error) {
    failure = error;
  } finally {
    info.mockRestore();
  }
  expect(held.removed()).toBe(1);
  expect(held.settled()).toBe(2);
  expect(failure).toBeInstanceOf(AggregateError);
  expect((failure as AggregateError).errors).toEqual([remove, send]);
});

test('successful hydration cleanup removes the route once', async () => {
  const held = heldPage([undefined]);
  const info = spyOn(browserTest, 'info').mockReturnValue({
    project: { use: { baseURL: 'http://127.0.0.1:4535' } },
  } as TestInfo);
  try {
    await withHeldHydration(held.page, async (release) => {
      held.send();
      release();
      await held.sends[0];
    });
  } finally {
    info.mockRestore();
  }
  expect(held.removed()).toBe(1);
  expect(held.settled()).toBe(1);
});
