import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { createIsomorphicFn } from '@tanstack/react-start';
import { getCookie } from '@tanstack/react-start/server';
import { cookieName, principal } from './principal';

const current = createIsomorphicFn()
  .server(() => principal(getCookie(cookieName)))
  .client(() => principal(document.cookie.split('; ').find(value => value.startsWith(cookieName + '='))?.slice(cookieName.length + 1)));
type Identity = ReturnType<typeof principal>;
export type FixtureController = { loaded: boolean; sessionId: string | null; activate(handle: string | null, loaded?: boolean): void };
declare global { interface Window { __nextmajorFixture?: FixtureController } }
const Context = createContext({ ...principal(undefined), isLoaded: true, signOut: async () => {} });
export function ClerkProvider({ children }: { children: ReactNode }) {
  const [identity, setIdentity] = useState<Identity>(current);
  const [isLoaded, setLoaded] = useState(true);
  useEffect(() => {
    const channel = new BroadcastChannel('nextmajor-fixture');
    const refresh = () => { setIdentity(current()); setLoaded(true); };
    channel.onmessage = refresh;
    window.__nextmajorFixture = {
      loaded: isLoaded, sessionId: identity.sessionId,
      activate(handle, loaded = true) {
        document.cookie = `${cookieName}=${handle ?? ''}; Path=/; SameSite=Strict${handle === null ? '; Max-Age=0' : ''}`;
        setIdentity(current()); setLoaded(loaded); channel.postMessage('identity-changed');
      },
    };
    return () => { delete window.__nextmajorFixture; channel.close(); };
  }, [identity, isLoaded]);
  async function signOut() { window.__nextmajorFixture!.activate(null); }
  return <Context value={{ ...identity, isLoaded, signOut }}>{children}</Context>;
}
export const useAuth = () => useContext(Context);
export const useClerk = useAuth;
const forbidden = () => { throw new Error('Real auth journeys must use the real Clerk project'); };
const attempt = { create: forbidden, finalize: forbidden, status: null, emailCode: { sendCode: forbidden, verifyCode: forbidden }, verifications: { sendEmailCode: forbidden, verifyEmailCode: forbidden } };
// Public tests can render the form; no mock can complete an auth request.
export function useSignIn() { return { signIn: attempt }; }
export function useSignUp() { return { signUp: attempt }; }
