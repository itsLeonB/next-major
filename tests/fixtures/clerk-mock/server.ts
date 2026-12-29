import { createMiddleware } from '@tanstack/react-start';
import { deleteCookie, getCookie } from '@tanstack/react-start/server';
import { cookieName, principal, students } from './principal';

export async function auth(options: { acceptsToken: string; treatPendingAsSignedOut: boolean }) {
  if (options.acceptsToken !== 'session_token' || !options.treatPendingAsSignedOut)
    throw new Error('Unsupported mock auth options');
  if (!import.meta.env.SSR) throw Error('Mock server auth is server-only');
  const { env } = await import('cloudflare:workers');
  const session = principal(getCookie(cookieName));
  if (
    session.sessionId &&
    (await env.DB.prepare('SELECT 1 FROM mock_revoked WHERE id = ?')
      .bind(session.sessionId)
      .first())
  ) {
    deleteCookie(cookieName, { path: '/' });
    return principal(undefined);
  }
  return session;
}
export function clerkClient() {
  return {
    users: {
      async getUser(id: string) {
        if (!students.some(({ userId }) => userId === id)) throw new Error('Unknown mock user');
        return {
          primaryEmailAddressId: 'synthetic-primary',
          emailAddresses: [{ id: 'synthetic-primary', verification: { status: 'verified' } }],
        };
      },
    },
  };
}
export function clerkMiddleware() {
  return createMiddleware().server(({ next }) => next());
}
