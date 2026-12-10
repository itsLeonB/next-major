import type { MouseEvent } from 'react';
import type { PublicOpportunity } from './catalog.server';
import type { Language } from './source';
import { Button } from '../../components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { Icon } from '../../components/icon';
import { Logo, degreeText, RankingBadges } from './catalog-display';

export function CatalogCard({ opportunity: p, language, compared, onCompare, onDetail }: { opportunity: PublicOpportunity; language: Language; compared: boolean; onCompare: () => void; onDetail: (event: MouseEvent<HTMLButtonElement>) => void }) {
  const t = (id: string, en: string) => language === 'en' ? en : id;
  const university = p.type === 'university';
  const provider = !university && p.provider.trim().toLowerCase() !== p.name.trim().toLowerCase();
  return <Card role="article" aria-labelledby={'name-' + p.id} data-opportunity={p.id} className="motion-element min-w-0 [&_.institution-logo]:max-w-[calc(100%-52px)] backdrop-blur-[10px] backdrop-saturate-[104%] [@media(width<=760px)]:[backdrop-filter:blur(6px)] motion-safe:animate-reveal">
    <CardHeader>
      <div className="flex items-center justify-between gap-3 px-5 pt-5"><Logo opportunity={p}/><Button variant="save" size="icon" className="[&_svg]:size-[19px]" aria-disabled="true" title={t('Masuk untuk menyimpan rencana.','Sign in to save a Plan.')} aria-label={t('Simpan ','Save ') + p.name}><Icon name="bookmark"/></Button></div>
      <div className="mx-5 mt-[15px] mb-[5px] flex items-start gap-[6px] text-[13px] text-muted-foreground [&_.icon]:size-[15px]"><Icon name={university ? 'school' : 'sparkles'}/><span>{university ? t('KAMPUS','UNIVERSITY') : t('BEASISWA','SCHOLARSHIP')} · {p.country}</span></div>
      <CardTitle id={'name-' + p.id}><Button variant="title" onClick={onDetail}>{p.name}</Button></CardTitle>
      {provider && <CardDescription>{p.provider}</CardDescription>}
    </CardHeader>
    <CardContent>
      <div className="my-3 flex flex-wrap items-center gap-[6px]">{university ? <RankingBadges opportunity={p}/> : <Badge>{p.fundingTag}</Badge>}</div>
      <div className="mb-4 grid gap-2 text-[14px] text-study [&_p]:flex [&_p]:items-start [&_p]:gap-2 [&_.icon]:mt-[2px] [&_.icon]:size-[17px] [&_.icon]:text-[#596e78]"><p><Icon name="school"/><span>{degreeText(p, language)}{p.studyType ? ' · ' + p.studyType : ''}</span></p>{university && <p><Icon name="location"/><span>{[p.city, p.country].filter(Boolean).join(', ')}</span></p>}</div>
      {!university && <p className="mb-4 text-[14px] text-muted-foreground">{p.cardSummary}</p>}
    </CardContent>
    <CardFooter className="border-[rgba(197,181,168,.42)]">
      <label className="flex min-h-11 items-center gap-2 text-[14px]"><input type="checkbox" checked={compared} onChange={onCompare} aria-label={t('Bandingkan ','Compare ') + p.name} className="size-[18px] accent-primary"/>{t('Bandingkan','Compare')}</label>
      <Button variant="outline" onClick={onDetail}>{t('Lihat detail','View details')}</Button>
    </CardFooter>
  </Card>;
}
