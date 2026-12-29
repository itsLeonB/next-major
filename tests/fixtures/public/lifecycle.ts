import type { EventEmitter } from 'node:events';

export function runLifecycle(signals: Pick<EventEmitter, 'on' | 'off'> = process) {
  let signal: string | undefined;
  let child: { kill(): void; exited?: Promise<number> } | undefined;
  let stopFailure: unknown;
  let cleanup: Promise<void> | undefined;
  const stopInt = () => stop('SIGINT'),
    stopTerm = () => stop('SIGTERM');
  function stop(value: string) {
    signal = value;
    try {
      child?.kill();
    } catch (error) {
      stopFailure = error;
    }
  }
  signals.on('SIGINT', stopInt);
  signals.on('SIGTERM', stopTerm);
  return {
    get stopped() {
      return Boolean(signal);
    },
    check() {
      if (signal) throw new Error(`Fixture stopped by ${signal}`);
    },
    track(value: typeof child) {
      child = value;
      if (signal) child?.kill();
    },
    finish(steps: (() => unknown | Promise<unknown>)[], failure?: unknown) {
      return (cleanup ??= (async () => {
        const errors: unknown[] = failure === undefined ? [] : [failure];
        try {
          if (stopFailure !== undefined) errors.push(stopFailure);
          try {
            child?.kill();
            await child?.exited;
          } catch (error) {
            errors.push(error);
          }
          for (const step of steps) {
            try {
              await step();
            } catch (error) {
              errors.push(error);
            }
          }
          if (signal) errors.push(new Error(`Fixture stopped by ${signal}`));
        } finally {
          signals.off('SIGINT', stopInt);
          signals.off('SIGTERM', stopTerm);
        }
        if (errors.length) throw new AggregateError(errors, 'Fixture run or cleanup failed');
      })());
    },
  };
}
