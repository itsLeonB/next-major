import { useMutation } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Button } from '../../components/ui/button';
import { LoginDialog } from '../auth/login-dialog';
import type { CatalogTarget } from './preparation';
import { createComparedPlans } from './plans.functions';
import { usePlanAccount, usePendingFocus } from './use-plan-account';

declare module '@tanstack/react-router' {
  interface HistoryState {
    planSave?: { sessionId: string; gained: number; count: number };
  }
}
export function ComparisonSave({ targets }: { targets: CatalogTarget[] }) {
  const { sessionId, ready, account, refresh } = usePlanAccount();
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationKey: ['private', sessionId, 'comparison'],
    retry: false,
    networkMode: 'always',
    mutationFn: (initiatingSessionId: string) => {
      if (!navigator.onLine || account.current !== initiatingSessionId)
        throw new Error('Save unavailable');
      return createComparedPlans({ data: { initiatingSessionId, targets } });
    },
    onSuccess: async (result, initiatingSessionId) => {
      await refresh(initiatingSessionId);
      if (account.current === initiatingSessionId)
        await navigate({
          to: '/plans',
          state: {
            planSave: {
              sessionId: initiatingSessionId,
              gained: result.gained,
              count: result.plans.length,
            },
          },
        });
    },
  });
  const focus = usePendingFocus(mutation.isPending);
  const text = 'Save choices & continue';
  if (!sessionId) return <LoginDialog trigger={<Button disabled={!ready} />}>{text}</LoginDialog>;
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        disabled={!ready || mutation.isPending}
        onClick={(event) => {
          focus.current = event.currentTarget;
          mutation.mutate(sessionId);
        }}
      >
        {text}
      </Button>
      {mutation.isPending && (
        <span role="status" className="text-sm">
          {'Saving…'}
        </span>
      )}
      {mutation.isError && (
        <span role="alert" className="max-w-72 text-sm">
          {'Choices not saved. Try again; your selection is still here.'}
        </span>
      )}
    </div>
  );
}
