import { createMiddleware } from '@tanstack/react-start';
import { getCookie } from '@tanstack/react-start/server';
import { cookieName, principal } from './principal';

export async function auth(options: { acceptsToken: string; treatPendingAsSignedOut: boolean }) {
  if (options.acceptsToken !== 'session_token' || !options.treatPendingAsSignedOut) throw new Error('Unsupported proof auth options');
  return principal(getCookie(cookieName));
}
export function clerkClient() {
  return { users: { async getUser(id: string) {
    if (!['user_proofA', 'user_proofB'].includes(id)) throw new Error('Unknown proof user');
    return { primaryEmailAddressId: 'synthetic-primary', emailAddresses: [{ id: 'synthetic-primary', verification: { status: 'verified' } }] };
  } } };
}
export function clerkMiddleware() {
  return createMiddleware().server(({ next }) => next());
}
