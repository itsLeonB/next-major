import { createContext, useContext, useState, type ReactNode } from 'react';
import { createIsomorphicFn } from '@tanstack/react-start';
import { getCookie } from '@tanstack/react-start/server';
import { cookieName, principal } from './principal';

const current = createIsomorphicFn()
  .server(() => principal(getCookie(cookieName)))
  .client(() => principal(document.cookie.split('; ').find(value => value.startsWith(cookieName + '='))?.slice(cookieName.length + 1)));
const Context = createContext({ ...principal(undefined), isLoaded: true, signOut: async () => {} });
export function ClerkProvider({ children }: { children: ReactNode }) {
  const [identity, setIdentity] = useState(current);
  async function signOut() {
    // Test-only, readable cookie: contains no Clerk token and works on loopback HTTP only.
    document.cookie = `${cookieName}=; Path=/; Max-Age=0; SameSite=Strict`;
    setIdentity(principal(undefined));
  }
  return <Context value={{ ...identity, isLoaded: true, signOut }}>{children}</Context>;
}
export const useAuth = () => useContext(Context);
export const useClerk = useAuth;
const forbidden = () => { throw new Error('Real auth journeys must use the real Clerk project'); };
export function useSignIn(): never { return forbidden(); }
export function useSignUp(): never { return forbidden(); }
