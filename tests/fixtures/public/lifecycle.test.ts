import { test, expect } from 'bun:test';
import { EventEmitter } from 'node:events';
import { runLifecycle } from './lifecycle';

test('signals stop the active child, prevent another command and clean every resource once', async () => {
  const signals = new EventEmitter(),
    lifecycle = runLifecycle(signals);
  let stopped = 0,
    next = 0;
  lifecycle.track({
    kill() {
      stopped++;
    },
  });
  signals.emit('SIGTERM');
  expect(stopped).toBe(1);
  expect(lifecycle.stopped).toBe(true);
  expect(() => {
    lifecycle.check();
    next++;
  }).toThrow('SIGTERM');
  expect(next).toBe(0);
  const cleaned: number[] = [];
  const cleanup = lifecycle.finish([
    () => {
      cleaned.push(1);
      throw new Error('close failed');
    },
    () => {
      cleaned.push(2);
    },
    async () => {
      cleaned.push(3);
    },
  ]);
  expect(lifecycle.finish([])).toBe(cleanup);
  await expect(cleanup).rejects.toBeInstanceOf(AggregateError);
  expect(cleaned).toEqual([1, 2, 3]);
  expect(signals.listenerCount('SIGTERM')).toBe(0);
  expect(signals.listenerCount('SIGINT')).toBe(0);
});

test('cleanup retains the original failure and still attempts later disposal', async () => {
  const signals = new EventEmitter(),
    lifecycle = runLifecycle(signals),
    original = new Error('body failed');
  let disposed = false;
  try {
    await lifecycle.finish(
      [
        () => {
          throw new Error('close failed');
        },
        () => {
          disposed = true;
        },
      ],
      original,
    );
    throw new Error('Expected cleanup failure');
  } catch (error) {
    expect(error).toBeInstanceOf(AggregateError);
    expect((error as AggregateError).errors[0]).toBe(original);
    expect((error as AggregateError).errors).toHaveLength(2);
  }
  expect(disposed).toBe(true);
});
