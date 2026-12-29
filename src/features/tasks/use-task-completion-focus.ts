import { useLayoutEffect, useRef, type RefObject } from 'react';
import type { Task } from './tasks.queries';

export function useTaskCompletionFocus(
  account: RefObject<string | null>,
  tasks: Task[] | undefined,
  failed: boolean,
) {
  const completionFocus = useRef<{
    sessionId: string;
    taskId: string;
    completed: boolean;
    element: HTMLElement;
  } | null>(null);
  const activeFilter = useRef<HTMLButtonElement>(null);
  const fallback = useRef<HTMLButtonElement>(null);
  // Invalidation can finish before React commits the filtered row removal.
  useLayoutEffect(() => {
    const operation = completionFocus.current;
    if (!operation) return;
    if (account.current !== operation.sessionId || failed) {
      completionFocus.current = null;
      return;
    }
    if (
      operation.element.isConnected &&
      !tasks?.some((task) => task.id === operation.taskId && task.completed === operation.completed)
    )
      return;
    completionFocus.current = null;
    if (!operation.element.isConnected && document.activeElement === document.body)
      (activeFilter.current ?? fallback.current)?.focus({ preventScroll: true });
  });
  const rememberCompletion = (operation: typeof completionFocus.current) => {
    completionFocus.current = operation;
  };
  return { rememberCompletion, activeFilter, fallback };
}
