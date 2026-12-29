import { createContext, useContext, useLayoutEffect, type ReactNode } from 'react';
import { ClerkProvider, useAuth } from '@clerk/tanstack-react-start';
import { useQueryClient } from '@tanstack/react-query';

const SessionContext = createContext<{
  userId: string | null;
  sessionId: string | null;
  ready: boolean;
}>({ userId: null, sessionId: null, ready: true });
export const useStudent = () => useContext(SessionContext);
export const authConfigured = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);
function SessionBoundary({ children }: { children: ReactNode }) {
  const { userId = null, sessionId = null, isLoaded } = useAuth();
  const client = useQueryClient();
  useLayoutEffect(() => {
    const oldAccount = {
      queryKey: ['private'],
      predicate: (query: { queryKey: readonly unknown[] }) => query.queryKey[1] !== sessionId,
    };
    void client.cancelQueries(oldAccount);
    client.removeQueries(oldAccount);
    client.getMutationCache().clear();
  }, [client, sessionId]);
  return (
    <SessionContext value={{ userId, sessionId, ready: isLoaded }}>
      <SessionChildren key={sessionId ?? 'signed-out'}>{children}</SessionChildren>
    </SessionContext>
  );
}
function SessionChildren({ children }: { children: ReactNode }) {
  return children;
}
export function StudentProvider({ children }: { children: ReactNode }) {
  if (!authConfigured) return children;
  return (
    <ClerkProvider>
      <SessionBoundary>{children}</SessionBoundary>
    </ClerkProvider>
  );
}
