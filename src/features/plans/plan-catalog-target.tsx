import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '../../components/ui/button';
import type { Plan } from './plan-preparation';
import { changePlanTarget } from './plans.functions';
import { usePlanAccount } from './use-plan-account';

export function PlanCatalogTarget({ plan }: { plan: Plan }) {
  const { account, sessionId, refresh } = usePlanAccount();
  const admission = plan.kind === 'university';
  const choices = admission ? plan.admissions : plan.rounds;
  const initial = plan.round?.id ?? '';
  const [choice, setChoice] = useState(initial);
  const save = useMutation({
    mutationKey: ['private', sessionId, 'plan-target', plan.id],
    retry: false,
    networkMode: 'always',
    mutationFn: async (initiatingSessionId: string) => {
      if (!navigator.onLine || account.current !== initiatingSessionId)
        throw new Error('Save unavailable');
      await changePlanTarget({
        data: {
          initiatingSessionId,
          planId: plan.id,
          opportunityId: admission ? choice : plan.opportunityId,
          roundId: admission ? undefined : choice || undefined,
        },
      });
    },
    onSuccess: (_, id) => refresh(id),
  });
  return (
    <section
      aria-label="Catalog target"
      className="mb-5 grid gap-2 text-sm [overflow-wrap:anywhere]"
    >
      <p>{plan.source.provider}</p>
      {plan.source.summary && <p>{plan.source.summary}</p>}
      {plan.round && (
        <output className="block">
          Round: {plan.round.name}
          {plan.roundUnavailable && ' (unavailable)'}
        </output>
      )}
      {!plan.archived && !plan.unavailable && (choices.length > 0 || plan.round) && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (sessionId && choice !== initial && !save.isPending) save.mutate(sessionId);
          }}
        >
          <label className="grid min-w-0 flex-1 basis-48 gap-1 font-semibold">
            {admission ? 'Admission opportunity' : 'Application round (optional)'}
            <select
              className="min-h-11 min-w-0 rounded-lg border border-input bg-background px-2 text-base font-normal"
              value={choice}
              disabled={save.isPending}
              onChange={(event) => {
                setChoice(event.target.value);
                save.reset();
              }}
            >
              <option value="">{admission ? 'Keep university plan' : 'No specific round'}</option>
              {plan.roundUnavailable && plan.round && (
                <option value={initial} disabled>
                  {plan.round.name} (unavailable)
                </option>
              )}
              {choices.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" variant="outline" disabled={save.isPending || choice === initial}>
            {save.isPending ? 'Saving…' : admission ? 'Change to admission' : 'Save round'}
          </Button>
          {admission && choice && (
            <p className="basis-full">
              This replaces the university target and keeps your work. You cannot switch back.
            </p>
          )}
          {save.isError && (
            <p role="alert">
              Could not change the target. Check your connection and whether you already have a plan
              for this admission.
            </p>
          )}
        </form>
      )}
    </section>
  );
}
