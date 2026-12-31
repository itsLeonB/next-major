import { SelectPicker } from '../../components/select-picker';
import { Alert } from '../../components/ui/alert';
import { useId, useRef, useState, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Field, FieldGroup, FieldLabel, FieldSet, FieldLegend } from '../../components/ui/field';
import { Dialog, DialogTrigger, DialogClose } from '../../components/ui/dialog';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Icon } from '../../components/icon';
import { CatalogModal } from '../catalog/catalog-dialogs';
import { degreeText } from '../catalog/catalog-display';
import { usePlanAccount, usePendingFocus } from '../plans/use-plan-account';
import type { Plan } from '../plans/plan-preparation';
import { createPrivateInput, editPrivateInput, countryChoices } from './private-opportunity';
import { addPrivateOpportunity, updatePrivateOpportunity } from './private-opportunities.functions';

declare module '@tanstack/react-router' {
  interface HistoryState {
    privateOpportunitySaved?: string;
  }
}

export function PrivateOpportunityDialog({
  plan,
  children,
  textTrigger = false,
  triggerClassName,
  onSaved,
}: {
  plan?: Plan;
  children?: ReactNode;
  textTrigger?: boolean;
  triggerClassName?: string;
  onSaved?: () => void;
}) {
  const { sessionId } = usePlanAccount();
  // Keep the saved editor mounted until Base UI can return focus to the non-inert Plan.
  const [open, setOpen] = useState<boolean | 'closing'>(false);
  const [saved, setSaved] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  if (!sessionId) return null;
  return (
    <>
      <Dialog
        open={open === true}
        onOpenChange={setOpen}
        onOpenChangeComplete={(visible) => {
          if (!visible) setOpen(false);
        }}
      >
        <DialogTrigger
          render={
            <Button
              ref={trigger}
              variant={textTrigger ? 'ghost' : 'outline'}
              className={
                triggerClassName ?? (textTrigger ? 'min-h-11 py-2 font-[650] text-[#9a3717]' : '')
              }
            />
          }
        >
          {children ?? (plan ? 'Edit information' : 'Add your own opportunity')}
        </DialogTrigger>
        {open && (
          <PrivateForm
            key={sessionId}
            sessionId={sessionId}
            plan={plan}
            finalFocus={trigger}
            close={() => {
              setSaved(true);
              setOpen(plan ? 'closing' : false);
              onSaved?.();
            }}
          />
        )}
      </Dialog>
      {saved && <output className="block">{'Your personal opportunity is saved.'}</output>}
    </>
  );
}
const fieldClass =
  'block gap-0 mb-[18px] min-w-0 [&>label]:mb-[7px] [&>label]:block [&>label]:text-[14px] [&>label]:font-[650] [&>small]:mt-[6px] [&>small]:block [&>small]:text-[13px] [&>small]:leading-[1.55] [&>small]:text-muted-foreground';
const controlClass =
  'min-h-[46px] w-full min-w-0 rounded-xl border border-[#a09184] bg-white px-3 py-[11px] text-[16px] leading-[1.55] hover:border-[#807064]';
function PrivateForm({
  sessionId,
  plan,
  finalFocus,
  close,
}: {
  sessionId: string;
  plan?: Plan;
  finalFocus: React.RefObject<HTMLButtonElement | null>;
  close: () => void;
}) {
  const navigate = useNavigate();
  const { account, refresh } = usePlanAccount();
  const id = useId();
  const [opportunityId] = useState(() => plan?.opportunityId ?? 'manual-' + crypto.randomUUID());
  const [draft, setDraft] = useState({
    name: plan?.source.name ?? '',
    type: plan?.source.type ?? 'scholarship',
    provider: plan?.source.provider ?? '',
    country: plan?.source.country ?? 'international',
    degree: plan?.source.levels.length === 3 ? '' : (plan?.source.levels.join(',') ?? ''),
    url: plan?.source.url ?? '',
    notes: plan?.notes ?? '',
    targetDate: plan?.targetDate ?? '',
  });
  const [editTarget, setEditTarget] = useState(plan);
  const [base, setBase] = useState({
    version: plan?.privateVersion ?? 0,
    notesVersion: plan?.notesVersion ?? 0,
    targetDate: plan?.targetDate ?? '',
  });
  const [error, setError] = useState<string | null>(null);
  const [invalid, setInvalid] = useState<string | null>(null);
  const [conflict, setConflict] = useState<Plan | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const mutation = useMutation({
    mutationKey: ['private', sessionId, 'opportunity', opportunityId],
    retry: false,
    networkMode: 'always',
    mutationFn: async () => {
      if (!navigator.onLine || account.current !== sessionId) throw new Error('Save unavailable');
      const details = {
        name: draft.name,
        type: draft.type,
        provider: draft.provider,
        country: draft.country,
        levels: draft.degree ? draft.degree.split(',') : [],
        url: draft.url,
        summary: editTarget?.source.summary ?? '',
      };
      const common = {
        initiatingSessionId: sessionId,
        opportunityId,
        details,
        notes: draft.notes,
        targetDate: draft.targetDate,
      };
      if (editTarget)
        return updatePrivateOpportunity({
          data: editPrivateInput.parse({
            ...common,
            planId: editTarget.id,
            version: base.version,
            notesVersion: base.notesVersion,
            expectedTargetDate: base.targetDate,
          }),
        });
      return addPrivateOpportunity({ data: createPrivateInput.parse(common) });
    },
    onSuccess: (result) => {
      if (result.status === 'saved') void refresh(sessionId);
      if (account.current !== sessionId) return;
      if (result.status === 'conflict') {
        setConflict(result.plan);
        setError(
          'Saved information, notes or target changed. Your draft is still here. Review the saved version before replacing it.',
        );
        requestAnimationFrame(() => errorRef.current?.focus());
        return;
      }
      close();
      if (!plan)
        void navigate({
          to: '/plans/$planId',
          params: { planId: result.plan.id },
          state: (previous) => ({ ...previous, privateOpportunitySaved: sessionId }),
        });
    },
    onError: () => {
      if (account.current !== sessionId) return;
      setError(
        'Not saved. Your draft is still here. Check your connection or the 200-opportunity limit and try again.',
      );
      requestAnimationFrame(() => errorRef.current?.focus());
    },
  });
  const focus = usePendingFocus(mutation.isPending);
  const change = (key: keyof typeof draft, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setInvalid(null);
    setError(null);
  };
  const input = (
    key: 'name' | 'provider' | 'url' | 'targetDate',
    label: string,
    max?: number,
    type = 'text',
  ) => (
    <Field
      data-disabled={mutation.isPending}
      className={fieldClass}
      data-invalid={invalid === key || undefined}
    >
      <FieldLabel className="block leading-[1.55]" htmlFor={`${id}-${key}`}>
        {label}
        {key === 'name' && <span className="text-[#9a3717]"> *</span>}
      </FieldLabel>
      <div className="rounded-xl border border-[#a09184] bg-white px-3 hover:border-[#807064] focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-[#246aa0]">
        <Input
          className="h-auto py-[11px] leading-[1.55] [&[type=date]]:py-3"
          placeholder={
            key === 'name'
              ? 'e.g. My community scholarship'
              : key === 'url'
                ? 'https://'
                : undefined
          }
          id={`${id}-${key}`}
          name={key}
          value={draft[key]}
          onChange={(event) => change(key, event.target.value)}
          maxLength={max}
          required={key === 'name'}
          type={type}
          min={type === 'date' ? '1900-01-01' : undefined}
          max={type === 'date' ? '2200-12-31' : undefined}
          aria-invalid={invalid === key}
          aria-describedby={error ? `${id}-error` : undefined}
          autoCapitalize={key === 'url' ? 'none' : undefined}
          spellCheck={key === 'url' ? false : undefined}
        />
      </div>
      {key === 'url' && <small>{'Use the announcement or provider website.'}</small>}
      {key === 'targetDate' && (
        <small>
          {'Your target appears in Calendar. This is not a verified official deadline.'}
        </small>
      )}
    </Field>
  );
  return (
    <CatalogModal
      finalFocus={finalFocus}
      title={plan ? 'Edit your opportunity' : 'Add your own opportunity'}
      description={'A name and type are enough. Add other details when you know them.'}
      footer={
        <>
          <DialogClose render={<Button variant="outline" className="[@media(width>540px)]:px-4" />}>
            {'Cancel'}
          </DialogClose>
          <Button
            type="submit"
            form={`${id}-form`}
            disabled={mutation.isPending || Boolean(conflict)}
            onClick={(event) => {
              focus(event.currentTarget);
            }}
          >
            {'Save plan'}
          </Button>
        </>
      }
    >
      <Alert
        role={undefined}
        className="mb-5 flex items-start gap-[10px] rounded-[10px] border border-[#ddcec0] bg-[#f4eee7] px-[15px] py-[13px] text-[14px] text-[#5d5149] [&>.icon]:mt-[2px] [&>.icon]:size-[19px] [&>.icon]:shrink-0"
      >
        <Icon name="user" />
        <p>
          {'Added by you. This opportunity stays in My plans and is not published to the catalog.'}
        </p>
      </Alert>
      <form
        ref={formRef}
        id={`${id}-form`}
        noValidate
        aria-label={'Private opportunity'}
        onSubmit={(event) => {
          event.preventDefault();
          if (mutation.isPending || conflict) return;
          const result = createPrivateInput.safeParse({
            initiatingSessionId: sessionId,
            opportunityId,
            details: {
              name: draft.name,
              type: draft.type,
              provider: draft.provider,
              country: draft.country,
              levels: draft.degree ? draft.degree.split(',') : [],
              url: draft.url,
              summary: plan?.source.summary ?? '',
            },
            notes: draft.notes,
            targetDate: draft.targetDate,
          });
          if (!result.success) {
            const field = String(result.error.issues[0].path.at(-1));
            setInvalid(field);
            setError(
              'Check the marked field. Use a name, a valid date, and an HTTP/HTTPS link without spaces or credentials.',
            );
            formRef.current
              ?.querySelector<HTMLElement>(
                `[data-field="${field}"], [name="${field}"]:not([type="hidden"])`,
              )
              ?.focus();
            return;
          }
          setError(null);
          mutation.mutate();
        }}
      >
        {error && (
          <Alert
            id={`${id}-error`}
            ref={errorRef}
            tabIndex={-1}
            role="alert"
            className="mb-4 rounded-[9px] border border-[#e7c0ae] bg-[#fff0e9] px-[14px] py-3 text-[14px] text-[#98381e]"
          >
            {error}
          </Alert>
        )}
        {conflict && (
          <div className="mb-4 flex flex-col gap-3 text-[14px]">
            <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
              {conflict.source.name} · {conflict.source.provider}
              <br />
              {conflict.source.url}
              <br />
              {conflict.targetDate}
              <br />
              {conflict.notes}
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setEditTarget(conflict);
                setBase({
                  version: conflict.privateVersion,
                  notesVersion: conflict.notesVersion,
                  targetDate: conflict.targetDate,
                });
                setConflict(null);
                setError(null);
                formRef.current?.querySelector<HTMLElement>('[name="name"]')?.focus();
              }}
            >
              {'Reviewed; keep my draft'}
            </Button>
          </div>
        )}
        <FieldSet
          disabled={mutation.isPending}
          aria-busy={mutation.isPending}
          className="block gap-0 border-0 p-0"
        >
          <FieldLegend className="sr-only">{'Opportunity information'}</FieldLegend>
          <FieldGroup className="block">
            {input('name', 'Scholarship or university name', 180)}
            <div className="grid grid-cols-2 gap-4 [@media(width<=540px)]:grid-cols-1 [@media(width<=540px)]:gap-0">
              <Field data-disabled={mutation.isPending} className={fieldClass}>
                <FieldLabel className="block leading-[1.55]" htmlFor={`${id}-type`}>
                  {'Opportunity type'}
                  <span className="text-[#9a3717]"> *</span>
                </FieldLabel>
                <SelectPicker
                  id={`${id}-type`}
                  name="type"
                  disabled={mutation.isPending}
                  value={draft.type}
                  onChange={(value) => change('type', value)}
                  options={[
                    { id: 'scholarship', name: 'Scholarship' },
                    { id: 'university', name: 'University' },
                  ]}
                />
              </Field>
              {input('provider', 'Provider · optional', 200)}
            </div>
            <div className="grid grid-cols-2 gap-4 [@media(width<=540px)]:grid-cols-1 [@media(width<=540px)]:gap-0">
              <Field data-disabled={mutation.isPending} className={fieldClass}>
                <FieldLabel className="block leading-[1.55]" htmlFor={`${id}-country`}>
                  {'Destination · optional'}
                </FieldLabel>
                <SelectPicker
                  id={`${id}-country`}
                  name="country"
                  disabled={mutation.isPending}
                  value={draft.country}
                  onChange={(value) => change('country', value)}
                  options={[
                    { id: 'international', name: 'Undecided / multiple destinations' },
                    ...countryChoices
                      .filter((country) => country.id !== 'international')
                      .sort((a, b) => a.en.localeCompare(b.en, 'en-GB'))
                      .map((country) => ({ id: country.id, name: country.en })),
                  ]}
                />
              </Field>
              <Field data-disabled={mutation.isPending} className={fieldClass}>
                <FieldLabel className="block leading-[1.55]" htmlFor={`${id}-degree`}>
                  {'Degree level · optional'}
                </FieldLabel>
                <SelectPicker
                  id={`${id}-degree`}
                  name="degree"
                  disabled={mutation.isPending}
                  value={draft.degree}
                  onChange={(value) => change('degree', value)}
                  options={[
                    { id: '', name: 'All / undecided' },
                    ...(draft.degree.includes(',')
                      ? [
                          {
                            id: draft.degree,
                            name: degreeText({ levels: plan?.source.levels ?? [] }),
                          },
                        ]
                      : []),
                    ...(['S1', 'S2', 'S3'] as const).map((level) => ({
                      id: level,
                      name: degreeText({ levels: [level] }),
                    })),
                  ]}
                />
              </Field>
            </div>
            {input('url', 'Source link · optional', 2000, 'url')}
            {input('targetDate', 'Personal preparation target · optional', undefined, 'date')}
            <Field data-disabled={mutation.isPending} className={fieldClass}>
              <FieldLabel className="block leading-[1.55]" htmlFor={`${id}-notes`}>
                {'Notes · optional'}
              </FieldLabel>
              <textarea
                id={`${id}-notes`}
                name="notes"
                className={controlClass + ' min-h-24 resize-y'}
                rows={3}
                maxLength={5000}
                value={draft.notes}
                onChange={(event) => change('notes', event.target.value)}
              />
            </Field>
          </FieldGroup>
        </FieldSet>
        {mutation.isPending && <output className="block">{'Saving opportunity…'}</output>}
      </form>
    </CatalogModal>
  );
}
