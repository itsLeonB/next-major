import { Alert } from '../../components/ui/alert';
import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '../../components/ui/button';
import { Icon } from '../../components/icon';
import { Field, FieldGroup, FieldSet, FieldLegend } from '../../components/ui/field';
import { cn } from '../../lib/utils';

import { setPreparationCheck, savePlanNotes, type getPlan } from './plans.functions';
import { CHECKS, type CheckKey } from './preparation';
import { CHECK_TEXT } from './preparation-copy';
import { usePlanAccount, usePendingFocus } from './use-plan-account';
import { RewardFeedback } from './reward-feedback';
import { PlanTarget, PlanSubmission } from './plan-lifecycle';
import { PlanDownload, EssayOutline } from './plan-download-controls';

export type Plan = Awaited<ReturnType<typeof getPlan>>;
export function PreparationBar({ completed, label }: { completed: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={completed}
      aria-valuemin={0}
      aria-valuemax={5}
      className="h-[7px] overflow-hidden rounded-[4px] bg-[#e7ddd2]"
    >
      <span
        className="motion-element block h-full rounded-[4px] bg-[#bd461b] transition-[width] duration-220 ease-nextmajor"
        style={{ width: `${completed * 20}%` }}
      />
    </div>
  );
}
export function PlanPreparation({
  plan,
  children,
  onDownloadFeedback,
}: {
  plan: Plan;
  children?: React.ReactNode;
  onDownloadFeedback: (message: string) => void;
}) {
  const { sessionId, account, refresh } = usePlanAccount();
  const [feedback, setFeedback] = useState<{
    message: string;
    gained: number;
    sequence: number;
  } | null>(null);
  const checks = useMutation({
    mutationKey: ['private', sessionId, 'check', plan.id],
    retry: false,
    networkMode: 'always',
    mutationFn: (input: { initiatingSessionId: string; key: CheckKey; checked: boolean }) => {
      if (!navigator.onLine || account.current !== input.initiatingSessionId)
        throw new Error('Save unavailable');
      return setPreparationCheck({ data: { ...input, planId: plan.id } });
    },
    onSuccess: (result, input) => {
      void refresh(input.initiatingSessionId);
      if (account.current !== input.initiatingSessionId) return;
      const message = result.gained
        ? input.key === 'eligibility'
          ? 'Your choice is clearer now'
          : 'Another step complete'
        : input.checked
          ? 'Task completed. Progress updated.'
          : 'Task reopened. Progress updated.';
      setFeedback((previous) => ({
        message,
        gained: result.gained,
        sequence: (previous?.sequence ?? 0) + 1,
      }));
    },
  });
  const focus = usePendingFocus(checks.isPending);
  return (
    <>
      {feedback && (
        <RewardFeedback
          key={feedback.sequence}
          message={feedback.message}
          gained={feedback.gained}
        />
      )}
      <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-6 [@media(width<=760px)]:grid-cols-1">
        <section className="min-w-0">
          <h3 className="mb-2 text-[16px] leading-[1.25] font-bold">{'One task at a time.'}</h3>
          <p className="mb-4 text-[14px] text-muted-foreground">
            {
              'This is a general checklist. Follow the program requirements; mark a document complete if it is not required.'
            }
          </p>
          {plan.source.url ? (
            <a
              href={plan.source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-[15px] rounded-[10px] border border-[#b9a18c] bg-[#f7efe5] p-[15px] text-[15px] font-semibold text-[#594638] no-underline hover:border-[#977c65] hover:bg-[#eee1d2]"
            >
              <span>
                {plan.isPrivate ? 'Open your source link' : 'Check official requirements'}
                <small className="mt-[5px] block text-[13px] font-normal text-muted-foreground">
                  {new URL(plan.source.url).hostname} · {'New tab'}
                </small>
              </span>
              <Icon name="external" />
            </a>
          ) : (
            <Alert
              role={undefined}
              className="rounded-[10px] border border-[#d8e0e4] bg-[#f0f4f6] px-4 py-[14px] text-[14px] text-[#435c6a]"
            >
              {'No source link yet. You can add one using Edit information.'}
            </Alert>
          )}
          <div className="mt-5 mb-2 flex flex-wrap justify-between gap-2 text-[14px]">
            <span>{'Your preparation'}</span>
            <strong>
              {plan.progress.completed}/5 {'complete'}
            </strong>
          </div>
          <PreparationBar completed={plan.progress.completed} label={'Preparation progress'} />
          <FieldSet className="mt-4 block gap-0 border-0 p-0" aria-busy={checks.isPending}>
            <FieldLegend className="sr-only">{'Preparation checklist'}</FieldLegend>
            <FieldGroup className="preparation-checks gap-[10px]">
              {CHECKS.map((key) => {
                const [title, description] = CHECK_TEXT[key];
                return (
                  <Field
                    key={key}
                    className="contents"
                    data-disabled={checks.isPending || !sessionId}
                  >
                    <label
                      className={cn(
                        'flex items-start gap-3 rounded-[10px] border border-[#e4dcd3] p-[15px] [@media(width<=540px)]:gap-[9px] [@media(width<=540px)]:px-[10px] [@media(width<=540px)]:py-[13px]',
                        plan.checks[key] && 'border-[#d9cbbd] bg-[#f6f0e8]',
                      )}
                    >
                      <input
                        name={key}
                        type="checkbox"
                        aria-label={title}
                        aria-describedby={`check-${key}-description`}
                        checked={plan.checks[key]}
                        disabled={checks.isPending || !sessionId}
                        className="mt-[2px] size-[19px] shrink-0 accent-[#5d5149]"
                        onChange={(event) => {
                          focus.current = event.currentTarget;
                          if (sessionId)
                            checks.mutate({
                              initiatingSessionId: sessionId,
                              key,
                              checked: event.currentTarget.checked,
                            });
                        }}
                      />
                      <span className="min-w-0 flex-1">
                        <strong className="block text-[14px] font-bold">{title}</strong>
                        <small
                          id={`check-${key}-description`}
                          className="mt-1 block text-[13px] leading-[1.55] text-muted-foreground"
                        >
                          {description}
                        </small>
                      </span>
                      <em className="text-[12px] whitespace-nowrap text-muted-foreground not-italic [@media(width<=540px)]:hidden">
                        {plan.awardedChecks[key]
                          ? 'Recorded'
                          : `+${key === 'eligibility' ? 25 : 10} XP`}
                      </em>
                    </label>
                  </Field>
                );
              })}
            </FieldGroup>
          </FieldSet>
          {checks.isPending && <p role="status">{'Saving preparation…'}</p>}
          {checks.isError && (
            <p role="alert">{'Preparation not saved. Try marking the task again.'}</p>
          )}
          <EssayOutline textLink />
          {children}
        </section>
        <aside className="min-w-0 self-start rounded-xl bg-[#f7f3ee] p-[18px]">
          <h3 className="mb-2 text-[16px] leading-[1.25] font-bold">{'Your pace, your plan.'}</h3>
          <PlanTarget key={'target-' + plan.id} plan={plan} />
          <PlanNotes key={plan.id} plan={plan} />
          <PlanDownload planId={plan.id} onFeedback={onDownloadFeedback} />
          <PlanSubmission key={'submission-' + plan.id} plan={plan} />
        </aside>
      </div>
    </>
  );
}
function PlanNotes({ plan }: { plan: Plan }) {
  const { sessionId, account, refresh } = usePlanAccount();
  const [draft, setDraft] = useState({
    text: plan.notes,
    base: plan.notes,
    version: plan.notesVersion,
  });
  const [conflict, setConflict] = useState<{ notes: string; version: number } | null>(null);
  const mutation = useMutation({
    mutationKey: ['private', sessionId, 'notes', plan.id],
    retry: false,
    networkMode: 'always',
    mutationFn: (input: { initiatingSessionId: string; notes: string; version: number }) => {
      if (!navigator.onLine || account.current !== input.initiatingSessionId)
        throw new Error('Save unavailable');
      return savePlanNotes({ data: { ...input, planId: plan.id } });
    },
    onSuccess: (result, input) => {
      if (result.status === 'saved') void refresh(input.initiatingSessionId);
      if (account.current !== input.initiatingSessionId) return;
      if (result.status === 'conflict') {
        setConflict(result);
        return;
      }
      setConflict(null);
      setDraft((current) => ({ ...current, base: result.notes, version: result.version }));
    },
  });
  useEffect(() => {
    if (mutation.isPending) return;
    setDraft((current) =>
      current.text === current.base && plan.notesVersion > current.version
        ? { text: plan.notes, base: plan.notes, version: plan.notesVersion }
        : current,
    );
  }, [plan.notes, plan.notesVersion, mutation.isPending]);
  const focus = usePendingFocus(mutation.isPending);
  const dirty = draft.text !== draft.base;
  const save = (version: number) => {
    if (sessionId) mutation.mutate({ initiatingSessionId: sessionId, notes: draft.text, version });
  };
  return (
    <form
      aria-label={'Notes to yourself'}
      onSubmit={(event) => {
        event.preventDefault();
        save(draft.version);
      }}
    >
      <FieldGroup className="block">
        <Field className="contents" data-invalid={Boolean(conflict)}>
          <label htmlFor="planNotes" className="mb-[7px] block text-[14px] font-semibold">
            {'Notes to yourself'}
          </label>
          <textarea
            id="planNotes"
            name="notes"
            maxLength={5000}
            value={draft.text}
            onChange={(event) => setDraft((current) => ({ ...current, text: event.target.value }))}
            aria-describedby="noteFeedback"
            aria-invalid={Boolean(conflict)}
            placeholder={
              'For example: check the minimum language score; request an academic reference; find a suitable program...'
            }
            className="min-h-[130px] w-full resize-y rounded-xl border border-[#a09184] bg-white px-3 py-[11px] text-[16px] leading-[1.55]"
          />
        </Field>
        <p id="noteFeedback" role="status" className="mt-[6px] text-[13px] text-muted-foreground">
          {mutation.isPending
            ? 'Saving notes…'
            : dirty
              ? 'You have unsaved changes.'
              : 'Notes saved to your account.'}
        </p>
        {mutation.isError && (
          <p role="alert" className="mt-2 text-[14px]">
            {'Notes not saved. Your draft is still here. Check your connection and try again.'}
          </p>
        )}
        {conflict && (
          <div role="alert" className="my-3 flex flex-col gap-3 text-[14px]">
            <p>
              {'The saved note changed. Review it before replacing it. Your draft is still above.'}
            </p>
            <pre className="max-h-48 overflow-auto font-sans whitespace-pre-wrap [overflow-wrap:anywhere]">
              {conflict.notes || 'No notes yet.'}
            </pre>
            <Button
              type="button"
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => {
                document.getElementById('planNotes')?.focus();
                setDraft({ text: conflict.notes, base: conflict.notes, version: conflict.version });
                setConflict(null);
                mutation.reset();
              }}
            >
              {'Replace my draft with the saved note'}
            </Button>
            <Button
              type="button"
              disabled={mutation.isPending}
              onClick={() => {
                focus.current = document.getElementById('planNotes');
                save(conflict.version);
              }}
            >
              {'Save my draft instead'}
            </Button>
          </div>
        )}
        {!conflict && (
          <Button
            className="mt-3"
            type="submit"
            disabled={mutation.isPending || !dirty}
            onClick={() => {
              focus.current = document.getElementById('planNotes');
            }}
          >
            {'Save notes'}
          </Button>
        )}
      </FieldGroup>
    </form>
  );
}
