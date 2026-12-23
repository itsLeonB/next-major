import { Alert } from '../../components/ui/alert';
import { useId, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Route } from '../../routes/__root';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Field, FieldGroup, FieldLabel, FieldSet, FieldLegend } from '../../components/ui/field';
import { DialogClose } from '../../components/ui/dialog';
import { Icon } from '../../components/icon';
import { CatalogModal } from '../catalog/catalog-dialogs';
import { plansQuery } from '../plans/plans.queries';
import { usePendingFocus } from '../plans/use-plan-account';
import { eventFields, type EventFields } from './personal-events';
import type { PersonalEvent } from './personal-events.queries';
import { addPersonalEvent, savePersonalEvent, deletePersonalEvent } from './personal-events.functions';
import { cn } from '../../lib/utils';

const control = 'h-auto min-h-[46px] w-full min-w-0 rounded-xl border border-[#a09184] bg-white px-3 py-[11px] text-base leading-[1.55] hover:border-[#807064]';
type Props = { sessionId: string; account: React.RefObject<string | null>; finalFocus: React.RefObject<HTMLElement | null> };
export function EventEditor({ sessionId, account, eventId, event, date, finalFocus, onSaved }: Props & { eventId: string; event?: PersonalEvent; date: string; onSaved: (date: string) => void }) {
  const { lang } = Route.useSearch(), t = (id: string, en: string) => lang === 'en' ? en : id;
  const client = useQueryClient(), plans = useQuery(plansQuery(sessionId));
  const [fields, setFields] = useState<EventFields>(event ? { title: event.title, date: event.date, endDate: event.endDate === event.date ? '' : event.endDate, allDay: event.allDay, time: event.time, endTime: event.endTime, planId: event.planId, location: event.location, notes: event.notes, url: event.url } : { title: '', date, endDate: '', allDay: true, time: '', endTime: '', planId: null, location: '', notes: '', url: '' });
  const [pending, setPending] = useState(false), [error, setError] = useState(''), [invalid, setInvalid] = useState<string[]>([]);
  const pendingFocus = usePendingFocus(pending), formId = useId();
  const patch = (value: Partial<EventFields>) => { setFields(previous => ({ ...previous, ...value })); setInvalid(previous => previous.filter(key => !(key in value))); };
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || account.current !== sessionId) return;
    const parsed = eventFields.safeParse(fields);
    if (!parsed.success) {
      setInvalid(parsed.error.issues.map(issue => String(issue.path[0])));
      const key = String(parsed.error.issues[0]?.path[0]);
      setError(key === 'title' ? t('Tulis nama acara terlebih dahulu.', 'Enter an event title.') : key === 'date' ? t('Pilih tanggal mulai yang valid.', 'Choose a valid start date.') : key === 'endDate' ? t('Tanggal selesai harus sama atau setelah tanggal mulai.', 'The end date must be on or after the start date.') : key === 'url' ? t('Gunakan tautan http:// atau https:// yang valid.', 'Use a valid http:// or https:// link.') : t('Periksa waktu dan panjang isian.', 'Check the times and field lengths.'));
      const element = event.currentTarget.elements.namedItem(key); if (element instanceof HTMLElement) element.focus();
      return;
    }
    if (!navigator.onLine) { setError(t('Belum tersimpan. Periksa koneksi lalu coba lagi. Drafmu tetap di sini.', 'Not saved. Check your connection and try again. Your draft is still here.')); return; }
    setPending(true); setError(''); setInvalid([]);
    try {
      const data = { initiatingSessionId: sessionId, eventId, fields: parsed.data };
      const result = savedEvent ? await savePersonalEvent({ data: { ...data, version: savedEvent.version } }) : await addPersonalEvent({ data });
      await client.invalidateQueries({ queryKey: ['private', sessionId] });
      if (account.current !== sessionId) return;
      if (result.status !== 'saved') { setError(t('Acara telah berubah. Drafmu tetap di sini. Buka kembali acara untuk melihat versi terbaru.', 'Event changed. Your draft is still here. Reopen the event to see the latest version.')); return; }
      onSaved(result.event.date);
    } catch { if (account.current === sessionId) setError(t('Acara belum bisa disimpan. Periksa koneksi, rencana tertaut, atau batas 500 acara. Drafmu tetap di sini.', 'Not saved. Check your connection, linked plan, or the 500-event limit. Your draft is still here.')); }
    finally { if (account.current === sessionId) setPending(false); }
  }
  const savedEvent = event;
  const input = (name: 'title' | 'date' | 'endDate' | 'time' | 'endTime' | 'location' | 'url', label: string, options: { type?: string; maxLength?: number; required?: boolean; placeholder?: string } = {}) => <Field data-disabled={pending} data-invalid={invalid.includes(name) || undefined} className="block"><FieldLabel htmlFor={formId + '-' + name} className="mb-[7px] block text-[14px] leading-[1.55] font-[650]">{label}{options.required && <span className="text-destructive"> *</span>}</FieldLabel><Input id={formId + '-' + name} name={name} aria-invalid={invalid.includes(name) || undefined} aria-describedby={invalid.includes(name) ? formId + '-error' : undefined} {...options} {...(options.type === 'date' ? { min: '1900-01-01', max: '2200-12-31' } : {})} value={fields[name]} onChange={event => patch({ [name]: event.target.value })} className={cn(control, options.type === 'date' && '[&::-webkit-datetime-edit-fields-wrapper]:[padding-block:revert]')}/>{name === 'endDate' && <small className="mt-[6px] block text-[13px] leading-[1.55] text-muted-foreground">{t('Kosongkan untuk acara satu hari.', 'Leave empty for a one-day event.')}</small>}</Field>;
  return <CatalogModal language={lang} finalFocus={finalFocus} title={event ? t('Ubah acara pribadi', 'Edit personal event') : t('Tambah acara pribadi', 'Add a personal event')} description={t('Beri ruang untuk hal penting dalam perjalananmu.', 'Make room for what matters in your journey.')} footer={<><DialogClose render={<Button variant="outline"/>}>{t('Batal','Cancel')}</DialogClose><Button type="submit" form={formId} disabled={pending} onClick={event => { pendingFocus.current = event.currentTarget; }}>{pending ? t('Menyimpan…','Saving…') : t('Simpan acara','Save event')}</Button></>}>
    <Alert role={undefined} className="mb-5 flex items-start gap-[10px] rounded-[10px] border border-[#ddcec0] bg-[#f4eee7] px-[15px] py-[13px] text-[14px] leading-[1.55] text-[#5d5149] [&>.icon]:shrink-0 [&>.icon]:mt-[2px] [&>.icon]:size-[19px]"><Icon name="calendar"/><p>{fields.allDay ? t('Acara pribadi · sepanjang hari. Acara ini tidak dianggap sebagai jadwal resmi beasiswa.', 'Personal event · all day. This is not treated as an official scholarship schedule.') : t('Acara pribadi · waktu lokal. Acara ini tidak dianggap sebagai jadwal resmi beasiswa.','Personal event · local time. This is not treated as an official scholarship schedule.')}</p></Alert>
    <form id={formId} noValidate onSubmit={event => void submit(event)} aria-busy={pending}>
      {error && <p id={formId + '-error'} role="alert" className="mb-[18px] text-[14px] text-destructive">{error}</p>}
      <FieldSet disabled={pending} className="m-0 block min-w-0 gap-0 border-0 p-0"><FieldLegend className="sr-only">{t('Detail acara','Event details')}</FieldLegend><FieldGroup className="gap-[18px]">
        {input('title',t('Nama acara','Event title'),{ required: true, maxLength: 180, placeholder: t('Contoh: pameran pendidikan','e.g. University open day') })}
        <div className="grid grid-cols-2 gap-4 [@media(width<=540px)]:grid-cols-1 [@media(width<=540px)]:gap-[18px]">{input('date',t('Tanggal mulai','Start date'),{ type: 'date', required: true })}{input('endDate',t('Tanggal selesai · opsional','End date · optional'),{ type: 'date' })}</div>
        {!fields.allDay && <div className="grid grid-cols-2 gap-[18px] [@media(width<=540px)]:grid-cols-1">{input('time',t('Waktu mulai','Start time'),{ type: 'time', required: true })}{input('endTime',t('Waktu selesai · opsional','End time · optional'),{ type: 'time' })}</div>}
        <Field data-disabled={pending} className="gap-[7px]"><FieldLabel htmlFor={formId + '-plan'} className="block text-[14px] leading-[1.55] font-[650]">{t('Hubungkan ke rencana · opsional','Link to a plan · optional')}</FieldLabel><select id={formId + '-plan'} name="planId" value={fields.planId ?? ''} onChange={event => patch({ planId: event.target.value || null })} className={cn(control, 'appearance-none')}><option value="">{t('Tidak terhubung ke rencana','Not linked to a plan')}</option>{plans.data?.filter(plan => !plan.archived || plan.id === fields.planId).map(plan => <option key={plan.id} value={plan.id}>{plan.source.name}</option>)}</select>{plans.isError && <p role="alert">{t('Pilihan rencana tidak dapat dimuat.','Could not load plan choices.')} <Button type="button" variant="ghost" onClick={() => void plans.refetch()}>{t('Coba lagi','Try again')}</Button></p>}</Field>
        {input('location',t('Lokasi · opsional','Location · optional'),{ maxLength: 200, placeholder: t('Online atau nama tempat','Online or a venue name') })}
        {input('url',t('Tautan acara · opsional','Event link · optional'),{ type: 'url', maxLength: 2000, placeholder: 'https://' })}
        <Field data-disabled={pending} data-invalid={invalid.includes('notes') || undefined} className="gap-[7px]"><FieldLabel htmlFor={formId + '-notes'} className="block text-[14px] leading-[1.55] font-[650]">{t('Catatan · opsional','Notes · optional')}</FieldLabel><textarea id={formId + '-notes'} name="notes" rows={3} maxLength={2000} value={fields.notes} aria-invalid={invalid.includes('notes') || undefined} onChange={event => patch({ notes: event.target.value })} className={cn(control,'min-h-24 resize-y')}/></Field>
<Field className="contents" data-disabled={pending}>        <label className="flex min-h-11 items-center gap-[10px] text-[14px]"><input name="allDay" type="checkbox" checked={fields.allDay} onChange={event => patch({ allDay: event.target.checked })} className="size-[19px] accent-[#5d5149]"/>{t('Sehari penuh','All day')}</label></Field>
      </FieldGroup></FieldSet>
    </form>
  </CatalogModal>;
}
export function EventDelete({ sessionId, account, event, finalFocus, onSaved }: Props & { event: PersonalEvent; onSaved: () => void }) {
  const { lang } = Route.useSearch(), t = (id: string, en: string) => lang === 'en' ? en : id;
  const client = useQueryClient(), cancel = useRef<HTMLButtonElement>(null);
  const [pending,setPending] = useState(false), [error,setError] = useState('');
  const pendingFocus = usePendingFocus(pending);
  async function remove() {
    if (pending || account.current !== sessionId) return;
    setPending(true); setError('');
    try {
      if (!navigator.onLine) throw new Error('Offline');
      const result = await deletePersonalEvent({ data: { initiatingSessionId: sessionId, eventId: event.id, version: event.version } });
      await client.invalidateQueries({ queryKey: ['private',sessionId] });
      if (account.current !== sessionId) return;
      if (result.status !== 'saved') { setError(t('Acara telah berubah. Buka kembali sebelum menghapus.','Event changed. Reopen it before removing.')); return; }
      onSaved();
    } catch { if (account.current === sessionId) setError(t('Belum dihapus. Periksa koneksi lalu coba lagi.','Not removed. Check your connection and try again.')); }
    finally { if (account.current === sessionId) setPending(false); }
  }
  return <CatalogModal language={lang} finalFocus={finalFocus} initialFocus={cancel} title={t('Hapus acara ini?','Delete this event?')} description={event.title} footer={<><DialogClose render={<Button ref={cancel} variant="outline"/>}>{t('Batal','Cancel')}</DialogClose><Button disabled={pending} onClick={event => { pendingFocus.current = event.currentTarget; void remove(); }}>{pending ? t('Menghapus…','Removing…') : t('Hapus','Delete')}</Button></>}><p>{t('Hanya item pribadi ini yang dihapus. Rencana dan progres lainnya tetap tersimpan.','Only this personal item will be removed. Your other plans and progress stay saved.')}</p>{error && <p role="alert" className="text-destructive">{error}</p>}</CatalogModal>;
}
