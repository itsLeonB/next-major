import { SelectPicker } from '../../components/select-picker';
import { useId, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '../../components/ui/button';
import type { Plan } from './plan-preparation';
import { changePlanTarget } from './plans.functions';
import { usePlanAccount } from './use-plan-account';

export function PlanCatalogTarget({ plan }: { plan: Plan }) {
  const id = useId();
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
          <div className="grid min-w-0 flex-1 basis-48 gap-1">
            <label htmlFor={id} className="font-semibold">
              {admission ? 'Admission opportunity' : 'Application round (optional)'}
            </label>
            <SelectPicker
              id={id}
              value={choice}
              disabled={save.isPending}
              onChange={(value) => {
                setChoice(value);
                save.reset();
              }}
              options={[
                { id: '', name: admission ? 'Keep university plan' : 'No specific round' },
                ...(plan.roundUnavailable && plan.round
                  ? [{ id: initial, name: plan.round.name + ' (unavailable)', disabled: true }]
                  : []),
                ...choices.map((item) => ({ id: item.id, name: item.name })),
              ]}
            />
          </div>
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
