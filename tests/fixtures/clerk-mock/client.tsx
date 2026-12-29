import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createIsomorphicFn } from '@tanstack/react-start';
import { getCookie } from '@tanstack/react-start/server';
import { cookieName, principal, students } from './principal';

const current = createIsomorphicFn()
  .server(() => principal(getCookie(cookieName)))
  .client(() =>
    principal(
      document.cookie
        .split('; ')
        .find((value) => value.startsWith(cookieName + '='))
        ?.slice(cookieName.length + 1),
    ),
  );
declare global {
  interface Window {
    __nextmajorFixture?: { sessionId: string | null };
  }
}
const Context = createContext({ ...principal(undefined), signOut: async () => {} });
export function ClerkProvider({ children }: { children: ReactNode }) {
  const [identity, setIdentity] = useState(current);
  useEffect(() => {
    const channel = new BroadcastChannel('nextmajor-fixture');
    channel.onmessage = (event) => setIdentity(event.data);
    return () => channel.close();
  }, []);
  useEffect(() => {
    window.__nextmajorFixture = { sessionId: identity.sessionId };
    return () => {
      delete window.__nextmajorFixture;
    };
  }, [identity]);
  async function signOut() {
    document.cookie = cookieName + '=; Path=/; SameSite=Strict; Max-Age=0';
    setIdentity(current());
    notify();
  }
  return <Context value={{ ...identity, signOut }}>{children}</Context>;
}
export const useClerk = () => useContext(Context);
export const useAuth = () => ({ ...useClerk(), isLoaded: true });

export function useSignIn() {
  const handle = useRef<string | undefined>(undefined);
  return {
    signIn: {
      create({ identifier }: { identifier: string }) {
        handle.current = students.find(({ email }) => email === identifier)?.handle;
        return { error: !handle.current };
      },
      emailCode: {
        sendCode: () => ({}),
        verifyCode: ({ code }: { code: string }) => ({ error: code !== '424242' }),
      },
      status: 'complete',
      finalize() {
        if (!handle.current) throw Error('Unknown mock Student');
        document.cookie =
          cookieName + '=' + handle.current + crypto.randomUUID() + '; Path=/; SameSite=Strict';
        notify();
        return {};
      },
    },
  };
}
function notify() {
  const channel = new BroadcastChannel('nextmajor-fixture');
  channel.postMessage(current());
  channel.close();
}
export function useSignUp() {
  return { signUp: undefined };
}
