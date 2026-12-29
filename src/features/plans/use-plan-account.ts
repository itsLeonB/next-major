import { useLayoutEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useStudent } from '../auth/auth-provider';

export function usePlanAccount() {
  const student = useStudent();
  const account = useRef(student.sessionId);
  useLayoutEffect(() => {
    account.current = student.sessionId;
    return () => {
      account.current = null;
    };
  }, [student.sessionId]);
  const client = useQueryClient();
  const refresh = (initiatingSessionId: string) => {
    // Invalidate only existing session queries; a closed editor must not block confirmed saves.
    return client.invalidateQueries({ queryKey: ['private', initiatingSessionId] });
  };
  return { ...student, account, refresh };
}
export function usePendingFocus(pending: boolean) {
  const target = useRef<HTMLElement | null>(null);
  const wasPending = useRef(false);
  useLayoutEffect(() => {
    if (
      wasPending.current &&
      !pending &&
      document.activeElement === document.body &&
      target.current?.isConnected
    )
      target.current.focus({ preventScroll: true });
    wasPending.current = pending;
  }, [pending]);
  return (element: HTMLElement | null) => {
    target.current = element;
  };
}
