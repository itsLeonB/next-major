import { test, expect } from 'bun:test';
import { observeDownload } from './observe-download';

function callback(
  body: string,
  started: () => number,
  finished: (id: number) => void,
  read: () => Promise<void>,
  action: () => void,
) {
  const source = observeDownload(
    `onClick={async (event) => {\n${body}\n        }}\n      >\n        {children}\n      </Button>`,
    './observer',
  );
  const arrow = source.slice(
    source.indexOf('onClick={') + 'onClick={'.length,
    source.indexOf('}}\n      >') + 1,
  );
  return new Function(
    'beginDownloadCallback',
    'finishDownloadCallback',
    'read',
    'action',
    `return (${arrow})`,
  )(started, finished, read, action) as () => Promise<void>;
}

test('observer matches the formatted production download callback', async () => {
  const source = await Bun.file('src/features/downloads/private-download.tsx').text();
  expect(() => observeDownload(source, './observer')).not.toThrow();
});

test('observer waits for the real callback continuation, not a completed response or frames', async () => {
  let decode!: () => void,
    acted = false;
  const decoded = new Promise<void>((resolve) => {
      decode = resolve;
    }),
    finished: number[] = [];
  const handler = callback(
    'await read(); action();',
    () => 1,
    (id) => finished.push(id),
    () => decoded,
    () => {
      acted = true;
    },
  );
  const pending = handler();
  await Promise.resolve();
  await Promise.resolve();
  expect(finished).toEqual([]);
  expect(acted).toBe(false);
  decode();
  await pending;
  expect(acted).toBe(true);
  expect(finished).toEqual([1]);
});

test('observer acknowledges stale early return and rejected reads without changing their result', async () => {
  for (const body of ['await read(); return;', 'await read();']) {
    const finished: number[] = [],
      error = new Error('native read failed');
    const handler = callback(
      body,
      () => 7,
      (id) => finished.push(id),
      async () => {
        if (!body.includes('return')) throw error;
      },
      () => {
        throw new Error('Unexpected action');
      },
    );
    if (body.includes('return')) await handler();
    else await expect(handler()).rejects.toBe(error);
    expect(finished).toEqual([7]);
  }
});

test('observer refuses source changes rather than missing or guessing a callback boundary', () => {
  expect(() => observeDownload('no callback', './observer')).toThrow(
    'Expected one private download callback',
  );
  expect(() =>
    observeDownload('onClick={async (event) => { onClick={async (event) => {', './observer'),
  ).toThrow('Expected one private download callback');
});
