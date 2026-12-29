import '@tanstack/react-start/server-only';
import { auth, clerkClient } from '@clerk/tanstack-react-start/server';
import { setResponseHeader, setResponseStatus } from '@tanstack/react-start/server';

export async function readSession() {
  setResponseHeader('Cache-Control', 'private, no-store');
  if (!import.meta.env.VITE_CLERK_PUBLISHABLE_KEY) return null;
  const session = await auth({ acceptsToken: 'session_token', treatPendingAsSignedOut: true });
  if (!session.userId || !session.sessionId) return null;
  const user = await clerkClient().users.getUser(session.userId);
  const primary = user.emailAddresses.find((email) => email.id === user.primaryEmailAddressId);
  if (primary?.verification?.status !== 'verified') return null;
  return { userId: session.userId, sessionId: session.sessionId };
}
export async function requireSession(initiatingSessionId: string) {
  const session = await readSession();
  if (!session) {
    setResponseStatus(401);
    throw new Error('Sign in required');
  }
  // This ID only binds the request; it never grants ownership.
  if (session.sessionId !== initiatingSessionId) {
    setResponseStatus(403);
    throw new Error('Account changed');
  }
  return session;
}
