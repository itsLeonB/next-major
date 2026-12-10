import { useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { LoginDialog } from '../auth/login-dialog';
import { useStudent } from '../auth/auth-provider';
import { Button } from '../../components/ui/button';
import { Icon } from '../../components/icon';
import { Route } from '../../routes/__root';
import { createPlan } from './plans.functions';
import { plansQuery } from './plans.queries';

export function SavePlanButton({ opportunityId, name }: { opportunityId: string; name: string }) {
  const search = Route.useSearch();
  const { lang } = search;
  const { sessionId, ready } = useStudent();
  const account = useRef(sessionId);
  account.current = sessionId;
  const client = useQueryClient();
  const navigate = useNavigate();
  const savedPlans = useQuery({ ...plansQuery(sessionId ?? ''), enabled: Boolean(sessionId && ready) });
  const mutation = useMutation({
    mutationKey: ['private', sessionId, 'save-plan', opportunityId], retry: false, networkMode: 'always',
    mutationFn: async (initiatingSessionId: string) => {
      if (!navigator.onLine || account.current !== initiatingSessionId) throw new Error('Save unavailable');
      return createPlan({ data: { opportunityId, initiatingSessionId } });
    },
    onSuccess: (_plan, initiatingSessionId) => {
      if (account.current === initiatingSessionId) void client.invalidateQueries({ queryKey: ['private', initiatingSessionId, 'plans'] });
    },
  });
  const saved = savedPlans.data?.find(plan => plan.opportunityId === opportunityId) ?? (mutation.isSuccess && mutation.variables === sessionId ? mutation.data : undefined);
  const t = (id: string, en: string) => lang === 'en' ? en : id;
  const trigger = <Button variant="save" size="icon" className="[&_svg]:size-[19px]" disabled={!ready} aria-label={t('Simpan ', 'Save ') + name} />;
  if (!sessionId) return <LoginDialog trigger={trigger}><Icon name="bookmark"/></LoginDialog>;
  return <div className="relative flex flex-col items-end">
    <Button variant="save" size="icon" className="[&_svg]:size-[19px]" aria-label={(saved ? t('Buka rencana ', 'Open plan ') : t('Simpan ', 'Save ')) + name} disabled={mutation.isPending} onClick={() => saved ? void navigate({ to: '/plans/$planId', params: { planId: saved.id }, search }) : mutation.mutate(sessionId)}><Icon name={saved ? 'check' : 'bookmark'}/></Button>
    {mutation.isPending && <span role="status">{t('Menyimpan…', 'Saving…')}</span>}
    {mutation.isError && <span role="alert" className="max-w-48 text-sm">{t('Belum tersimpan. Periksa koneksi, lalu coba lagi.', 'Not saved. Check your connection and try again.')}</span>}
    {mutation.isSuccess && mutation.variables === sessionId && <span role="status" className="text-sm">{t('Tersimpan. ', 'Saved. ')}<Link to="/plans" search={search} className="underline">{t('Buka rencana', 'Open plans')}</Link></span>}
  </div>;
}
