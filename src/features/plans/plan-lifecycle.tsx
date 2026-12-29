import { Alert } from '../../components/ui/alert';
import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Field, FieldGroup } from '../../components/ui/field';
import { Dialog, DialogClose, DialogTrigger } from '../../components/ui/dialog';
import { Icon } from '../../components/icon';
import { cn } from '../../lib/utils';

import { Mascot } from '../goals/mascot-view';
import { CatalogModal } from '../catalog/catalog-dialogs';
import { savePlanLifecycle } from './lifecycle.functions';
import { canSubmit, displayPlanDate, localDay, type LifecycleChange } from './lifecycle';
import { usePlanAccount, usePendingFocus } from './use-plan-account';
import { RewardFeedback } from './reward-feedback';
import type { Plan } from './plan-preparation';

function useLifecycle(plan: Plan, confirmed?: () => void, owner?: React.RefObject<string | null>) {
  const { sessionId, account, refresh } = usePlanAccount();
  const [feedback, setFeedback] = useState<{
    message: string;
    gained: number;
    sequence: number;
  } | null>(null);
  const mutation = useMutation({
    mutationKey: ['private', sessionId, 'lifecycle', plan.id],
    retry: false,
    networkMode: 'always',
    mutationFn: ({
      initiatingSessionId,
      change,
    }: {
      initiatingSessionId: string;
      change: LifecycleChange;
    }) => {
      if (!navigator.onLine || account.current !== initiatingSessionId)
        throw new Error('Save unavailable');
      return savePlanLifecycle({ data: { initiatingSessionId, planId: plan.id, ...change } });
    },
    onSuccess: async (result, input) => {
      await refresh(input.initiatingSessionId);
      // Refresh can remove the archive control before the owning Plan or list gets confirmation.
      if ((owner ?? account).current !== input.initiatingSessionId) return;
      const messages = {
        target: 'Target updated',
        submit: 'One big step recorded',
        undo: 'Status returned to preparation. XP history is not repeated.',
        archive:
          input.change.action === 'archive' && input.change.archived
            ? 'Plan archived. All notes are kept.'
            : 'Plan restored with its progress.',
      };
      setFeedback((previous) => ({
        message: messages[input.change.action],
        gained: result.gained,
        sequence: (previous?.sequence ?? 0) + 1,
      }));
      confirmed?.();
    },
  });
  const focus = usePendingFocus(mutation.isPending);
  return {
    ...mutation,
    focus,
    feedback,
    save: (change: LifecycleChange) => {
      if (sessionId) mutation.mutate({ initiatingSessionId: sessionId, change });
    },
  };
}
const fieldClass =
  '[&::-webkit-datetime-edit-fields-wrapper]:[padding-block:revert] h-auto rounded-xl border border-[#a09184] bg-white px-3 py-[11px] text-[16px] leading-[1.55] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#bd461b]';
function LifecycleFeedback({ mutation }: { mutation: ReturnType<typeof useLifecycle> }) {
  return (
    <>
      {mutation.isPending && (
        <p role="status" className="mt-2 text-[13px]">
          {'Saving…'}
        </p>
      )}
      {mutation.isError && (
        <p role="alert" className="mt-2 text-[14px]">
          {'Changes not saved. Your input is still here. Check your connection and try again.'}
        </p>
      )}
      {mutation.feedback && (
        <RewardFeedback
          key={mutation.feedback.sequence}
          message={mutation.feedback.message}
          gained={mutation.feedback.gained}
        />
      )}
    </>
  );
}
export function PlanTarget({ plan }: { plan: Plan }) {
  const [draft, setDraft] = useState({ value: plan.targetDate, base: plan.targetDate });
  const mutation = useLifecycle(plan);
  useEffect(() => {
    if (!mutation.isPending)
      setDraft((current) =>
        current.value === current.base
          ? { value: plan.targetDate, base: plan.targetDate }
          : current.value === plan.targetDate
            ? { ...current, base: plan.targetDate }
            : current,
      );
  }, [plan.targetDate, mutation.isPending]);
  const overdue =
    draft.value &&
    draft.value < localDay(Intl.DateTimeFormat().resolvedOptions().timeZone) &&
    plan.state !== 'submitted';
  return (
    <FieldGroup className="mb-[18px] block" role="group" aria-label={'Personal preparation target'}>
      <Field
        className="contents"
        data-invalid={mutation.isError}
        data-disabled={plan.state === 'submitted' || plan.archived || mutation.isPending}
      >
        <label htmlFor="targetDate" className="mb-[7px] block text-[14px] font-[650]">
          {'Personal preparation target'}
        </label>
        <Input
          id="targetDate"
          type="date"
          min="1900-01-01"
          max="2200-12-31"
          className={fieldClass}
          value={draft.value}
          disabled={plan.state === 'submitted' || plan.archived || mutation.isPending}
          aria-describedby="targetFeedback"
          aria-invalid={mutation.isError}
          onChange={(event) => {
            const value = event.currentTarget.value;
            mutation.focus.current = event.currentTarget;
            setDraft((current) => ({ ...current, value }));
            mutation.save({ action: 'target', targetDate: value });
          }}
        />
        <small
          id="targetFeedback"
          className={cn(
            'mt-[6px] block text-[13px] text-muted-foreground',
            overdue && 'text-[#b84b23]',
          )}
        >
          {overdue
            ? 'This target has passed. You can reschedule it.'
            : 'This is not an official deadline. Check the provider’s dates before setting a target.'}
        </small>
      </Field>
      <LifecycleFeedback mutation={mutation} />
      {mutation.isError && (
        <Button
          variant="outline"
          className="mt-2"
          disabled={mutation.isPending}
          onClick={() => {
            mutation.focus.current = document.getElementById('targetDate');
            mutation.save({ action: 'target', targetDate: draft.value });
          }}
        >
          {'Try again'}
        </Button>
      )}
    </FieldGroup>
  );
}
export function SubmissionBanner({ plan }: { plan: Plan }) {
  if (plan.state !== 'submitted') return null;
  return (
    <Alert
      role="status"
      className="mb-5 flex items-center gap-[13px] rounded-xl border border-[#d9cbbd] bg-[#f4eee7] p-4 text-[#5d5149]"
    >
      <Icon name="flag" />
      <div>
        <strong>
          {'Submission recorded on '}
          {displayPlanDate(plan.submittedAt)}
        </strong>
        <p className="mt-[3px] text-[14px] text-muted-foreground">
          {'Check your email and the official portal. Majo is looking forward to your good news.'}
        </p>
      </div>
    </Alert>
  );
}
export function PlanSubmission({ plan }: { plan: Plan }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(() =>
    localDay(Intl.DateTimeFormat().resolvedOptions().timeZone),
  );
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const [invalid, setInvalid] = useState<'date' | 'confirmation' | ''>('');
  const trigger = useRef<HTMLButtonElement>(null);
  const mutation = useLifecycle(plan, () => {
    setOpen(false);
    setConfirmed(false);
  });
  const submitted = plan.state === 'submitted';
  const today = localDay(Intl.DateTimeFormat().resolvedOptions().timeZone);
  return (
    <>
      <section
        aria-label={'Application submission'}
        className="mt-[18px] rounded-[10px] border border-[#d9cbbd] bg-[#f4eee7] p-4 text-[#5d5149]"
      >
        <strong className="mb-[6px] block text-[15px]">
          {submitted ? 'After submission' : 'Already submitted your application?'}
        </strong>
        <p className="mb-3 text-[14px] text-muted-foreground">
          {submitted
            ? 'Check the official portal for document receipt, selection dates, and interview preparation.'
            : 'Submit through the official portal, then record your submission here.'}
        </p>
        {submitted ? (
          <Button
            ref={trigger}
            variant="link"
            className="text-[12px]"
            disabled={mutation.isPending || plan.archived}
            onClick={(event) => {
              mutation.focus.current = event.currentTarget;
              mutation.save({ action: 'undo' });
            }}
          >
            {'Correct submission status'}
          </Button>
        ) : (
          <Button
            ref={trigger}
            className="w-full rounded-[10px]"
            disabled={plan.archived || mutation.isPending}
            onClick={() => {
              setOpen(true);
              setError('');
              setInvalid('');
            }}
          >
            <Icon name="flag" />
            {'Record submission'}
          </Button>
        )}
      </section>
      {!open && <LifecycleFeedback mutation={mutation} />}
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!mutation.isPending) setOpen(value);
        }}
      >
        <CatalogModal
          className="inset-0 m-auto h-fit translate-x-0 translate-y-0"
          finalFocus={trigger}
          title={'Record your big step.'}
          description={plan.source.name}
          footer={
            <>
              <DialogClose render={<Button variant="outline" disabled={mutation.isPending} />}>
                {'Back to plan'}
              </DialogClose>
              <Button
                type="submit"
                form="submitForm"
                disabled={mutation.isPending}
                onClick={(event) => {
                  mutation.focus.current = event.currentTarget;
                }}
              >
                {'Save submission'}
              </Button>
            </>
          }
        >
          <Alert
            role={undefined}
            className="mb-5 flex items-center gap-4 rounded-[11px] bg-[#fff2e7] px-4 py-[14px] [@media(width<=540px)]:gap-[10px] [@media(width<=540px)]:p-3"
          >
            <span
              role="img"
              aria-label="Majo"
              className="w-[76px] shrink-0 [@media(width<=540px)]:w-[60px]"
            >
              <Mascot pose="celebrate" />
            </span>
            <p className="text-[14px] text-[#72513a]">
              <strong className="mb-1 block text-foreground">{'One big step!'}</strong>
              {
                'Record an application you have submitted through the official portal. This record does not submit an application for you.'
              }
            </p>
          </Alert>
          <form
            id="submitForm"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
              if (!canSubmit(date, timeZone)) {
                setInvalid('date');
                setError('Choose a valid submission date, today or earlier.');
                document.getElementById('submittedDate')?.focus();
                return;
              }
              if (!confirmed) {
                setInvalid('confirmation');
                setError('Confirm that you have submitted through the official portal.');
                document.getElementById('submissionConfirmation')?.focus();
                return;
              }
              setInvalid('');
              setError('');
              mutation.save({ action: 'submit', submittedAt: date, timeZone, confirmed: true });
            }}
          >
            <FieldGroup className="block">
              <Field
                className="mb-[18px] block"
                data-disabled={mutation.isPending}
                data-invalid={invalid === 'date'}
              >
                <label htmlFor="submittedDate" className="mb-[7px] block text-[14px] font-[650]">
                  {'Date you submitted the application'}
                </label>
                <Input
                  id="submittedDate"
                  type="date"
                  required
                  min="1900-01-01"
                  max={today}
                  value={date}
                  disabled={mutation.isPending}
                  className={fieldClass}
                  aria-invalid={invalid === 'date'}
                  aria-describedby="submitError"
                  onChange={(event) => {
                    setDate(event.currentTarget.value);
                    if (invalid === 'date') {
                      setInvalid('');
                      setError('');
                    }
                  }}
                />
              </Field>
              {plan.progress.completed < 5 && (
                <Alert
                  role={undefined}
                  className="mb-[17px] flex items-start gap-[10px] rounded-[10px] border border-[#eddbc2] bg-[#fff2e5] px-4 py-[14px] text-[14px] text-[#755135] [&>.icon]:mt-[2px] [&>.icon]:size-[19px]"
                >
                  <Icon name="info" />
                  <p>{`${5 - plan.progress.completed} tasks are not marked complete. You can still record a submission you have actually made.`}</p>
                </Alert>
              )}
              <Field
                className="contents"
                data-disabled={mutation.isPending}
                data-invalid={invalid === 'confirmation'}
              >
                {' '}
                <label className="mb-[10px] flex items-start gap-3 rounded-[10px] border border-[#e4dcd3] p-[15px] [@media(width<=540px)]:gap-[9px] [@media(width<=540px)]:px-[10px] [@media(width<=540px)]:py-[13px]">
                  <input
                    id="submissionConfirmation"
                    type="checkbox"
                    required
                    checked={confirmed}
                    disabled={mutation.isPending}
                    aria-invalid={invalid === 'confirmation'}
                    aria-describedby="submitError"
                    onChange={(event) => {
                      setConfirmed(event.currentTarget.checked);
                      if (invalid === 'confirmation') {
                        setInvalid('');
                        setError('');
                      }
                    }}
                    className="mt-[2px] size-[19px] shrink-0 accent-[#5d5149]"
                  />
                  <span>
                    <strong className="block text-[14px]">
                      {'I have submitted my application through the official portal.'}
                    </strong>
                    <small className="mt-1 block text-[13px] text-muted-foreground">
                      {
                        'This is a personal record, not proof of receipt or a guarantee of selection.'
                      }
                    </small>
                  </span>
                </label>
              </Field>
              <p id="submitError" role={error ? 'alert' : undefined}>
                {error}
              </p>
              <LifecycleFeedback mutation={mutation} />
            </FieldGroup>
          </form>
        </CatalogModal>
      </Dialog>
    </>
  );
}
export function PlanArchive({
  plan,
  onArchived,
  owner,
}: {
  plan: Plan;
  onArchived: () => void;
  owner: React.RefObject<string | null>;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const mutation = useLifecycle(
    plan,
    () => {
      setOpen(false);
      onArchived();
    },
    owner,
  );
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!mutation.isPending) setOpen(value);
      }}
    >
      <DialogTrigger
        render={
          <Button ref={trigger} variant="ghost" className="mr-auto" disabled={plan.archived} />
        }
      >
        <Icon name="archive" />
        {'Archive'}
      </DialogTrigger>
      <CatalogModal
        className="inset-0 m-auto h-fit translate-x-0 translate-y-0"
        finalFocus={trigger}
        title={'Save this for later?'}
        description={plan.source.name}
        footer={
          <>
            <DialogClose render={<Button variant="outline" disabled={mutation.isPending} />}>
              {'Keep in my plans'}
            </DialogClose>
            <Button
              disabled={mutation.isPending}
              onClick={(event) => {
                mutation.focus.current = event.currentTarget;
                mutation.save({ action: 'archive', archived: true });
              }}
            >
              {'Archive plan'}
            </Button>
          </>
        }
      >
        <Alert
          role={undefined}
          className="flex items-start gap-[10px] rounded-[10px] border border-[#d8e0e4] bg-[#f0f4f6] px-4 py-[14px] text-[14px] text-[#435c6a] [&>.icon]:mt-[2px] [&>.icon]:size-[19px]"
        >
          <Icon name="archive" />
          <p>
            {
              'The plan will move to Archive. Its checklist, notes, and XP will remain saved. You can restore it anytime.'
            }
          </p>
        </Alert>
        <LifecycleFeedback mutation={mutation} />
      </CatalogModal>
    </Dialog>
  );
}
export function RestorePlan({
  plan,
  onRestored,
  owner,
}: {
  plan: Plan;
  onRestored: () => void;
  owner?: React.RefObject<string | null>;
}) {
  const mutation = useLifecycle(plan, onRestored, owner);
  return (
    <div>
      <Button
        variant="outline"
        disabled={mutation.isPending}
        onClick={(event) => {
          mutation.focus.current = event.currentTarget;
          mutation.save({ action: 'archive', archived: false });
        }}
      >
        {'Restore'}
      </Button>
      <LifecycleFeedback mutation={mutation} />
    </div>
  );
}
