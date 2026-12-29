import { type ReactNode } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { LoginDialog } from '../auth/login-dialog';
import { usePlanAccount, usePendingFocus } from './use-plan-account';
import { Button } from '../../components/ui/button';
import { Icon } from '../../components/icon';
import { createPlan } from './plans.functions';
import { isOpenPlan, plansQuery } from './plans.queries';
import type { CatalogTarget } from './preparation';

export function SavePlanButton({
  opportunityId,
  kind,
  name,
  children,
}: CatalogTarget & { name: string; children?: ReactNode }) {
  const { sessionId, ready, account, refresh } = usePlanAccount();
  const navigate = useNavigate();
  const savedPlans = useQuery({
    ...plansQuery(sessionId ?? ''),
    enabled: Boolean(sessionId && ready),
  });
  const mutation = useMutation({
    mutationKey: ['private', sessionId, 'save-plan', opportunityId, kind],
    retry: false,
    networkMode: 'always',
    mutationFn: async (initiatingSessionId: string) => {
      if (!navigator.onLine || account.current !== initiatingSessionId)
        throw new Error('Save unavailable');
      return createPlan({ data: { opportunityId, kind, initiatingSessionId } });
    },
    onSuccess: (_plan, initiatingSessionId) => {
      void refresh(initiatingSessionId);
    },
  });
  const focus = usePendingFocus(mutation.isPending);
  const confirmed =
    savedPlans.data?.find((plan) => plan.opportunityId === opportunityId) ??
    (mutation.isSuccess && mutation.variables === sessionId ? mutation.data : undefined);
  const saved = confirmed && isOpenPlan(confirmed, opportunityId, kind) ? confirmed : undefined;
  const appearance = children
    ? { variant: 'default' as const }
    : { variant: 'save' as const, size: 'icon' as const, className: '[&_svg]:size-[19px]' };
  const trigger = (
    <Button {...appearance} disabled={!ready} aria-label={children ? undefined : 'Save ' + name} />
  );
  if (!sessionId)
    return (
      <LoginDialog trigger={trigger}>
        <Icon name="bookmark" />
        {children}
      </LoginDialog>
    );
  return (
    <div className="relative flex flex-col items-end">
      <Button
        {...appearance}
        aria-label={children ? undefined : (saved ? 'Open plan ' : 'Save ') + name}
        disabled={mutation.isPending}
        onClick={(event) => {
          focus.current = event.currentTarget;
          if (saved) void navigate({ to: '/plans/$planId', params: { planId: saved.id } });
          else mutation.mutate(sessionId);
        }}
      >
        <Icon name={saved ? 'check' : 'bookmark'} />
        {children && (saved ? 'Open plan' : children)}
      </Button>
      {mutation.isPending && <span role="status">{'Saving…'}</span>}
      {mutation.isError && (
        <span role="alert" className="max-w-48 text-sm">
          {'Not saved. Check your connection and try again.'}
        </span>
      )}
      {mutation.isSuccess && mutation.variables === sessionId && (
        <span role="status" className="text-sm">
          {'Saved. '}
          <Link to="/plans" className="underline">
            {'Open plans'}
          </Link>
        </span>
      )}
    </div>
  );
}
