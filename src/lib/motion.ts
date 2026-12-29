import { useSyncExternalStore } from 'react';
import { createIsomorphicFn } from '@tanstack/react-start';
import { getCookie } from '@tanstack/react-start/server';

export type Motion = 'on' | 'off';

// The server reads the same cookie, so the first paint already has the right setting.
const readMotion = createIsomorphicFn()
  .server((): Motion => (getCookie('motion') === 'off' ? 'off' : 'on'))
  .client((): Motion => (document.cookie.split('; ').includes('motion=off') ? 'off' : 'on'));

const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useMotion = () => useSyncExternalStore(subscribe, readMotion, readMotion);

export function setMotion(motion: Motion) {
  document.cookie = `motion=${motion}; Path=/; Max-Age=31536000; SameSite=Lax`;
  listeners.forEach((listener) => listener());
}
