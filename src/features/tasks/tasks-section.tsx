import { Badge } from '../../components/ui/badge';
import { Empty } from '../../components/ui/empty';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Route } from '../../routes/__root';
import { animateListMove } from '../../lib/list-motion';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Field, FieldGroup, FieldLabel, FieldSet, FieldLegend } from '../../components/ui/field';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../components/ui/card';
import { Dialog, DialogClose } from '../../components/ui/dialog';
import { ToggleGroup, ToggleGroupItem } from '../../components/ui/toggle-group';
import { Icon } from '../../components/icon';
import { CatalogModal } from '../catalog/catalog-dialogs';
import { plansQuery } from '../plans/plans.queries';
import { usePlanAccount, usePendingFocus } from '../plans/use-plan-account';
import { tasksQuery, type Task } from './tasks.queries';
import { useTaskCompletionFocus } from './use-task-completion-focus';
import { filterTasks, taskFields, type TaskFields, type TaskFilter } from './tasks';
import { addTask, saveTask, setTaskCompleted, deleteTask } from './tasks.functions';
import { cn } from '../../lib/utils';

export function TasksSection({ sessionId, planId }: { sessionId: string; planId?: string }) {
  const { lang, motion } = Route.useSearch();
  const t = (id: string, en: string) => lang === 'en' ? en : id;
  const query = useQuery(tasksQuery(sessionId));
  const plans = useQuery(plansQuery(sessionId));
  const { account } = usePlanAccount();
  const client = useQueryClient();
  const [filter, setFilter] = useState<TaskFilter>('open');
  const [editor, setEditor] = useState<{ taskId: string; task?: Task } | null>(null);
  const currentEditor = useRef(editor);
  currentEditor.current = editor;
  const [removing, setRemoving] = useState<Task | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const focusReturn = useRef<HTMLElement | null>(null);
  const pendingFocus = usePendingFocus(pending !== null);
  const root = useRef<HTMLDivElement>(null);
  const { completionFocus, fallback, activeFilter } = useTaskCompletionFocus(account, query.data, query.isError);
  const previous = useRef<Map<string, { x: number; y: number }> | null>(null);
  const headingId = useId();
  const all = (query.data ?? []).filter(task => !planId || task.planId === planId);
  const list = filterTasks(query.data ?? [], filter, planId);
  const rowKey = list.map(task => `${task.id}:${task.completed}:${task.dueDate}:${task.title}`).join('|');
  useLayoutEffect(() => {
    const current = new Map<string, { x: number; y: number }>();
    const animations: Animation[] = [];
    for (const row of root.current?.querySelectorAll<HTMLElement>('[data-task]') ?? []) {
      const rect = row.getBoundingClientRect();
      const position = { x: rect.x + scrollX, y: rect.y + scrollY };
      const old = previous.current?.get(row.dataset.task!);
      current.set(row.dataset.task!, position);
      if (motion === 'off' || matchMedia('(prefers-reduced-motion:reduce)').matches || !row.animate || rect.bottom < 0 || rect.top > innerHeight + 120) continue;
      if (!old && previous.current !== null) animations.push(row.animate([{ opacity: .65, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.75,.25,1)' }));
      else if (old) {
        const movement = animateListMove(row, old, position);
        if (movement) animations.push(movement);
      }
    }
    if (!current.size && previous.current?.size && motion !== 'off' && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
      const empty = root.current?.querySelector<HTMLElement>('[data-task-empty]');
      if (empty?.animate) animations.push(empty.animate([{ opacity: .65, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.75,.25,1)' }));
    }
    previous.current = current;
    return () => animations.forEach(animation => animation.cancel());
  }, [rowKey, motion]);
  const remember = (element: HTMLElement) => { focusReturn.current = element; setError(''); setMessage(''); };
  async function toggle(task: Task, element: HTMLElement) {
    if (pending || account.current !== sessionId) return;
    pendingFocus.current = element;
    setPending(task.id); setError(''); setMessage(t('Menyimpan tugas…', 'Saving task…'));
    try {
      await setTaskCompleted({ data: { initiatingSessionId: sessionId, taskId: task.id, completed: !task.completed } });
      if (account.current === sessionId) completionFocus.current = { sessionId, taskId: task.id, completed: !task.completed, element };
      await client.invalidateQueries({ queryKey: tasksQuery(sessionId).queryKey });
      if (account.current !== sessionId) return;
      setMessage(task.completed ? t('Tugas dibuka kembali.', 'Task reopened.') : t('Tugas selesai.', 'Task complete.'));
    } catch {
      if (account.current === sessionId) { completionFocus.current = null; setMessage(''); setError(t('Belum tersimpan. Periksa koneksi lalu coba lagi.', 'Not saved. Check your connection and try again.')); }
    } finally { if (account.current === sessionId) setPending(null); }
  }
  const Wrapper = planId ? 'section' : Card;
  return <Wrapper role="region" aria-labelledby={headingId} className={cn('mt-[26px] scroll-mt-6 overflow-visible p-[22px] [@media(width<=540px)]:p-[18px]', planId && 'mt-6 border-t border-border px-0 pt-5 pb-0 [@media(width<=540px)]:px-0 [@media(width<=540px)]:pt-5 [@media(width<=540px)]:pb-0')}>
    <CardHeader className={cn('mb-[18px] flex-row items-start justify-between gap-3 [@media(width<=540px)]:flex-wrap', planId && 'flex-wrap gap-[10px]')}>
      <div><CardTitle id={headingId} className={cn('flex items-center gap-[10px] px-0 text-[20px] leading-[1.25]', planId && 'text-[18px] leading-[1.25]')}>{t('Tugas pribadiku', 'My personal tasks')} <Badge className="leading-[1.55] bg-transparent inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-[#f7e4d3] px-[6px] text-[13px] font-[650] text-[#963716]">{all.length}</Badge></CardTitle><CardDescription className="mt-[5px] px-0 text-[14px]">{t('Tugas bertanggal ikut muncul di Kalender.', 'Dated tasks also appear in Calendar.')}</CardDescription></div>
      <Button ref={fallback} className="max-[760px]:px-4" onClick={event => { remember(event.currentTarget); setEditor({ taskId: crypto.randomUUID() }); }}><Icon name="plus"/>{t('Tambah tugas', 'Add task')}</Button>
    </CardHeader>
    <CardContent className="px-0">
      {!planId && <div className="flex flex-wrap items-center gap-3 border-b border-[#e4dcd3] pb-[14px] [@media(width<=540px)]:gap-[7px]"><ToggleGroup value={[filter]} onValueChange={values => { if (values[0]) setFilter(values[0] as TaskFilter); }} aria-label={t('Status tugas', 'Task status')} className="task-segments [@media(width<=540px)]:w-full">
        {(['open', 'done', 'all'] as const).map(value => <ToggleGroupItem key={value} value={value} ref={value === filter ? activeFilter : undefined}>{value === 'open' ? t('Belum selesai', 'To do') : value === 'done' ? t('Selesai', 'Completed') : t('Semua', 'All')}</ToggleGroupItem>)}
      </ToggleGroup><span className="ml-auto text-[13px] text-muted-foreground [@media(width<=540px)]:ml-0 [@media(width<=540px)]:w-full">{all.filter(task => task.completed).length}/{all.length} {t('selesai', 'completed')}</span></div>}
      <p role="status" aria-live="polite" aria-atomic="true" className={cn('text-[13px]', !message && 'sr-only')}>{message}</p>
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {query.isPending ? <p role="status">{t('Memuat tugas…', 'Loading tasks…')}</p> : query.isError && !query.data ? <div role="alert"><p>{t('Tugas tidak dapat dimuat.', 'Could not load tasks.')}</p><Button variant="outline" onClick={() => void query.refetch()}>{t('Coba lagi', 'Try again')}</Button></div> : <>
        {query.isError && <p role="alert">{t('Pembaruan belum dimuat. Data terakhir tetap ditampilkan.', 'Could not refresh. Showing the last confirmed data.')}</p>}
        <div ref={root}>{list.length ? list.map(task => <div data-task={task.id} key={task.id} className="flex items-center justify-between gap-3 border-b border-[#e4dcd3] py-[15px] [@media(width<=540px)]:flex-wrap [@media(width<=540px)]:items-start [@media(width<=540px)]:gap-1">
          <label className="flex min-h-11 min-w-0 flex-1 items-start gap-[11px] py-1 [@media(width<=540px)]:basis-full"><input type="checkbox" checked={task.completed} disabled={pending !== null} onChange={event => void toggle(task, event.currentTarget)} aria-label={t('Selesaikan tugas: ', 'Complete task: ') + task.title} className="mt-[3px] size-[19px] shrink-0 accent-[#5d5149]"/><span className="min-w-0"><strong className={cn('block text-[15px] leading-[1.5] [overflow-wrap:anywhere]', task.completed && 'text-muted-foreground line-through')}>{task.title}</strong><small className={cn('mt-1 block text-[13px] text-muted-foreground [overflow-wrap:anywhere]', !task.completed && task.dueDate && task.dueDate < localToday() && 'text-[#ad3528]')}>{task.completed ? t('Selesai', 'Completed') : task.dueDate ? new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(task.dueDate + 'T12:00:00')) : t('Tanpa tanggal', 'No date')}{task.planId ? ' · ' + (plans.data?.find(plan => plan.id === task.planId)?.source.name ?? '') : ''}</small></span></label>
          <div className="flex shrink-0 items-center gap-[10px] [@media(width<=540px)]:ml-[30px]"><Button variant="ghost" className="h-auto min-h-11 min-w-11 justify-start rounded-none border-0 px-0 text-[14px] font-[650] text-[#9b3515] hover:bg-transparent hover:text-[#882c1e]" aria-label={t('Ubah tugas: ', 'Edit task: ') + task.title} disabled={pending !== null} onClick={event => { remember(event.currentTarget); setEditor({ taskId: task.id, task }); }}>{t('Ubah', 'Edit')}</Button><Button variant="outline" size="icon" className="size-11 border-0 text-[#5d5149] hover:bg-[#fff0e9] hover:text-[#a43624] [&_.icon]:size-[18px]" aria-label={t('Hapus tugas: ', 'Delete task: ') + task.title} disabled={pending !== null} onClick={event => { remember(event.currentTarget); setRemoving(task); }}><Icon name="close"/></Button></div>
        </div>) : <Empty data-task-empty className="flex items-start gap-[13px] py-6"><span className="grid size-[38px] shrink-0 place-items-center rounded-full bg-[#eee2d5] text-[#5d5149]"><Icon name="check"/></span><div><strong className="text-[15px]">{filter === 'done' && !planId ? t('Belum ada tugas selesai.', 'No completed tasks yet.') : t('Satu tugas kecil untuk langkah berikutnya.', 'One small task for your next step.')}</strong><p className="mt-[5px] text-[14px] text-muted-foreground">{t('Contoh: pesan tes bahasa, minta rekomendasi, atau riset biaya hidup.', 'Try booking a language test, asking for a reference, or researching living costs.')}</p></div></Empty>}</div>
      </>}
    </CardContent>
    <CardFooter className="mt-4 border-0 bg-transparent p-0 text-[13px] text-muted-foreground">{t('Tugas pribadi melengkapi checklist persiapan dan tidak mengubah XP.', 'Personal tasks complement your preparation checklist and do not change XP.')}</CardFooter>
    <Dialog open={editor !== null} onOpenChange={open => { if (!open) setEditor(null); }}>{editor && <TaskEditor key={editor.taskId} sessionId={sessionId} account={account} taskId={editor.taskId} task={editor.task} planId={planId} finalFocus={focusReturn} onSaved={task => { if (currentEditor.current !== editor) return; setEditor(null); setFilter(task.completed ? 'done' : 'open'); setMessage(t('Tugas disimpan.', 'Task saved.')); }}/>}</Dialog>
    <Dialog open={removing !== null} onOpenChange={open => { if (!open) setRemoving(null); }}>{removing && <TaskDelete sessionId={sessionId} account={account} task={removing} finalFocus={focusReturn} onSaved={() => { setRemoving(current => { if (current?.id !== removing.id) return current; focusReturn.current = fallback.current; return null; }); setMessage(t('Tugas dihapus.', 'Task removed.')); }}/>}</Dialog>
  </Wrapper>;
}
function localToday() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
const controlClass = 'h-auto min-h-[46px] w-full min-w-0 rounded-xl border border-[#a09184] bg-white px-3 py-[11px] text-base leading-[1.55] hover:border-[#807064]';
export function TaskEditor({ sessionId, account, taskId, task, planId, finalFocus, onSaved }: { sessionId: string; account: React.RefObject<string | null>; taskId: string; task?: Task; planId?: string; finalFocus: React.RefObject<HTMLElement | null>; onSaved: (task: Task) => void }) {
  const { lang } = Route.useSearch();
  const t = (id: string, en: string) => lang === 'en' ? en : id;
  const client = useQueryClient();
  const plans = useQuery(plansQuery(sessionId));
  const [fields, setFields] = useState<TaskFields>(task ? { title: task.title, notes: task.notes, dueDate: task.dueDate, planId: task.planId, completed: task.completed } : { title: '', notes: '', dueDate: '', planId: planId ?? null, completed: false });
  const [pending, setPending] = useState(false);
  const pendingFocus = usePendingFocus(pending);
  const [error, setError] = useState('');
  const [invalidFields, setInvalidFields] = useState<string[]>([]);
  const formId = useId();
  const patch = (value: Partial<TaskFields>) => setFields(previous => ({ ...previous, ...value }));
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || account.current !== sessionId) return;
    const parsed = taskFields.safeParse(fields);
    if (!parsed.success) {
      setInvalidFields(parsed.error.issues.map(issue => String(issue.path[0])));
      setError(t('Periksa nama tugas, tanggal, dan panjang catatan.', 'Check the task title, date and note length.'));
      const control = event.currentTarget.elements.namedItem(String(parsed.error.issues[0]?.path[0]));
      if (control instanceof HTMLElement) control.focus();
      return;
    }
    setPending(true); setError(''); setInvalidFields([]);
    try {
      const data = { initiatingSessionId: sessionId, taskId, fields: parsed.data };
      const result = task ? await saveTask({ data: { ...data, version: task.version } }) : await addTask({ data });
      await client.invalidateQueries({ queryKey: tasksQuery(sessionId).queryKey });
      if (account.current !== sessionId) return;
      if (result.status !== 'saved') {
        setError(t('Tugas telah berubah. Drafmu tetap di sini. Buka kembali tugas untuk melihat versi terbaru.', 'Task changed. Your draft is still here. Reopen the task to see the latest version.'));
        return;
      }
      onSaved(result.task);
    } catch {
      if (account.current === sessionId) setError(t('Belum tersimpan. Periksa koneksi dan rencana tertaut lalu coba lagi. Drafmu tetap di sini.', 'Not saved. Check your connection and linked plan, then try again. Your draft is still here.'));
    } finally { if (account.current === sessionId) setPending(false); }
  }
  return <CatalogModal className="inset-0 m-auto h-fit translate-x-0 translate-y-0" language={lang} finalFocus={finalFocus} title={task ? t('Ubah tugas', 'Edit task') : t('Tambah tugas pribadi', 'Add a personal task')} description={t('Tidak harus terkait dengan beasiswa tertentu.', 'It does not have to belong to a particular scholarship.')} footer={<><DialogClose render={<Button variant="outline" className="[@media(width>540px)]:px-4"/>}>{t('Batal', 'Cancel')}</DialogClose><Button type="submit" form={formId} disabled={pending} onClick={event => { pendingFocus.current = event.currentTarget; }}>{pending ? t('Menyimpan…', 'Saving…') : t('Simpan tugas', 'Save task')}</Button></>}>
    <form id={formId} noValidate onSubmit={event => void submit(event)} aria-busy={pending}>
      {error && <p id={formId + '-error'} role="alert" className="mb-[18px] text-[14px] text-destructive">{error}</p>}
      <FieldSet disabled={pending} className="m-0 block min-w-0 gap-0 border-0 p-0"><FieldLegend className="sr-only">{t('Detail tugas','Task details')}</FieldLegend><FieldGroup className="gap-[18px]">
        <Field data-disabled={pending} data-invalid={invalidFields.includes('title') || undefined} className="block"><FieldLabel htmlFor={formId + '-title'} className="mb-[7px] block text-[14px] leading-[1.55] font-[650]">{t('Nama tugas', 'Task title')} <span className="text-destructive">*</span></FieldLabel><Input id={formId + '-title'} name="title" aria-invalid={invalidFields.includes('title') || undefined} aria-describedby={invalidFields.includes('title') ? formId + '-error' : undefined} required maxLength={180} value={fields.title} onChange={event => patch({ title: event.target.value })} placeholder={t('Contoh: pesan tes IELTS', 'e.g. Book my IELTS test')} className={controlClass}/></Field>
        <Field data-disabled={pending} data-invalid={invalidFields.includes('dueDate') || undefined} className="block"><FieldLabel htmlFor={formId + '-date'} className="mb-[7px] block text-[14px] leading-[1.55] font-[650]">{t('Tanggal target · opsional', 'Due date · optional')}</FieldLabel><Input id={formId + '-date'} name="dueDate" aria-invalid={invalidFields.includes('dueDate') || undefined} type="date" min="1900-01-01" max="2200-12-31" value={fields.dueDate} onChange={event => patch({ dueDate: event.target.value })} aria-describedby={formId + '-date-help'} className={cn(controlClass, '[&::-webkit-datetime-edit-fields-wrapper]:[padding-block:revert]')}/><small id={formId + '-date-help'} className="mt-[6px] block text-[13px] leading-[1.55] text-muted-foreground">{t('Tugas yang belum selesai akan muncul di Kalender pada tanggal ini.', 'Incomplete tasks appear in Calendar on this date.')}</small></Field>
        <Field data-disabled={pending} data-invalid={invalidFields.includes('planId') || undefined} className="block"><FieldLabel htmlFor={formId + '-plan'} className="mb-[7px] block text-[14px] leading-[1.55] font-[650]">{t('Hubungkan ke rencana · opsional', 'Link to a plan · optional')}</FieldLabel><select id={formId + '-plan'} name="planId" aria-invalid={invalidFields.includes('planId') || undefined} value={fields.planId ?? ''} onChange={event => patch({ planId: event.target.value || null })} className={cn(controlClass, 'appearance-none')}><option value="">{t('Tidak terhubung ke rencana', 'Not linked to a plan')}</option>{plans.data?.filter(plan => !plan.archived || plan.id === fields.planId).map(plan => <option key={plan.id} value={plan.id}>{plan.source.name}</option>)}</select>{plans.isError && <p role="alert">{t('Pilihan rencana tidak dapat dimuat.', 'Could not load plan choices.')} <Button variant="ghost" onClick={() => void plans.refetch()}>{t('Coba lagi', 'Try again')}</Button></p>}</Field>
        <Field data-disabled={pending} data-invalid={invalidFields.includes('notes') || undefined} className="block"><FieldLabel htmlFor={formId + '-notes'} className="mb-[7px] block text-[14px] leading-[1.55] font-[650]">{t('Catatan · opsional', 'Notes · optional')}</FieldLabel><textarea id={formId + '-notes'} name="notes" aria-invalid={invalidFields.includes('notes') || undefined} aria-describedby={invalidFields.includes('notes') ? formId + '-error' : undefined} maxLength={2000} rows={3} value={fields.notes} onChange={event => patch({ notes: event.target.value })} className={cn(controlClass, 'min-h-24 resize-y align-baseline')}/></Field>
        {task && <Field className="contents" data-disabled={pending}><label className="flex min-h-11 items-center gap-[10px] text-[14px]"><input type="checkbox" checked={fields.completed} onChange={event => patch({ completed: event.target.checked })} className="size-[19px] accent-[#4f6f43]"/>{t('Tugas ini sudah selesai', 'This task is complete')}</label></Field>}
      </FieldGroup></FieldSet>
    </form>
  </CatalogModal>;
}
function TaskDelete({ sessionId, account, task, finalFocus, onSaved }: { sessionId: string; account: React.RefObject<string | null>; task: Task; finalFocus: React.RefObject<HTMLElement | null>; onSaved: () => void }) {
  const { lang } = Route.useSearch();
  const t = (id: string, en: string) => lang === 'en' ? en : id;
  const client = useQueryClient();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const cancel = useRef<HTMLButtonElement>(null);
  const pendingFocus = usePendingFocus(pending);
  async function remove() {
    if (pending || account.current !== sessionId) return;
    setPending(true); setError('');
    try {
      const result = await deleteTask({ data: { initiatingSessionId: sessionId, taskId: task.id, version: task.version } });
      await client.invalidateQueries({ queryKey: tasksQuery(sessionId).queryKey });
      if (account.current !== sessionId) return;
      if (result.status !== 'saved') {
        setError(t('Tugas telah berubah. Buka kembali sebelum menghapus.', 'Task changed. Reopen it before removing.'));
        return;
      }
      if (account.current === sessionId) onSaved();
    } catch { if (account.current === sessionId) setError(t('Belum dihapus. Periksa koneksi lalu coba lagi.', 'Not removed. Check your connection and try again.')); }
    finally { if (account.current === sessionId) setPending(false); }
  }
  return <CatalogModal language={lang} finalFocus={finalFocus} initialFocus={cancel} title={t('Hapus tugas ini?', 'Delete this task?')} description={task.title} footer={<><DialogClose render={<Button ref={cancel} variant="outline"/>}>{t('Batal', 'Cancel')}</DialogClose><Button className="border-[#a43624] bg-[#a43624] text-white hover:bg-[#882c1e]" disabled={pending} onClick={event => { pendingFocus.current = event.currentTarget; void remove(); }}>{pending ? t('Menghapus…', 'Removing…') : t('Hapus', 'Delete')}</Button></>}><p>{t('Hanya item pribadi ini yang dihapus. Rencana dan progres lainnya tetap tersimpan.', 'Only this personal item will be removed. Your other plans and progress stay saved.')}</p>{error && <p role="alert" className="text-destructive">{error}</p>}</CatalogModal>;
}
