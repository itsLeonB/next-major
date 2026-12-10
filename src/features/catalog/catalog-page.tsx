import { useEffect, useState } from 'react';
import { useSuspenseQuery, useQueryErrorResetBoundary } from '@tanstack/react-query';
import { Link, useRouter } from '@tanstack/react-router';
import { Route } from '../../routes/__root';
import { opportunityQuery } from './catalog.queries';
import { Button, buttonVariants } from '../../components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { Skeleton } from '../../components/ui/skeleton';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogClose } from '../../components/ui/dialog';
import { Icon } from '../../components/icon';
import { Input } from '../../components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '../../components/ui/toggle-group';

export function CatalogPage() {
  const { lang } = Route.useSearch();
  const { data: opportunity } = useSuspenseQuery(opportunityQuery(lang));
  const t = (id: string, en: string) => lang === 'en' ? en : id;
  const unavailable = t('Belum tersedia di pratinjau lokal ini.', 'Not available in this local preview.');
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const visible = type !== 'university' && [opportunity.name, opportunity.provider, opportunity.country, opportunity.summary].join(' ').toLocaleLowerCase(lang).includes(query.trim().toLocaleLowerCase(lang));
  const count = visible ? 1 : 0;
  return <div>
    <section className="catalog-header relative isolate mb-6 grid min-h-[180px] grid-cols-[minmax(0,1fr)_154px] items-center gap-5 overflow-hidden rounded-[22px] border border-[#fffaf5] bg-[rgba(255,239,225,.78)] bg-[linear-gradient(112deg,rgba(255,255,255,.7),rgba(255,255,255,.08)_72%)] px-7 py-[22px] [@media(760px<width<=1120px)]:grid-cols-[minmax(0,1fr)_134px] [@media(760px<width<=1120px)]:px-[22px] [@media(540px<width<=760px)]:grid-cols-[minmax(0,1fr)_120px] [@media(540px<width<=760px)]:gap-3 [@media(540px<width<=760px)]:p-5 shadow-[0_10px_28px_#5f412b13,inset_0_1px_0_#fff] [@media(width<=540px)]:mb-[22px] [@media(width<=540px)]:min-h-0 [@media(360px<width<=540px)]:grid-cols-[minmax(0,1fr)_82px] [@media(width<=540px)]:gap-[10px] [@media(360px<width<=540px)]:p-[18px] [@media(width<=360px)]:p-4 [@media(width<=360px)]:grid-cols-[minmax(0,1fr)_70px]">
      <img src="/assets/journey-hero-v14.webp" alt="" width="1800" height="600" className="pointer-events-none absolute inset-0 -z-10 size-full object-cover object-[85%_52%] opacity-[.48] mask-[linear-gradient(to_right,transparent_35%,black_86%)] [@media(width<=540px)]:object-[82%_50%] [@media(width<=540px)]:opacity-30 [@media(width<=540px)]:mask-[linear-gradient(to_bottom,black,transparent_88%)]" />
      <div className="[@media(width<=540px)]:contents"><h1 className="text-[clamp(1.5rem,2.5vw,2rem)] leading-[1.25] font-bold tracking-[-.035em] [@media(width<=540px)]:col-start-1 [@media(width<=540px)]:row-start-1 [@media(width<=540px)]:self-end [@media(width<=360px)]:text-[22px]">{t('Jelajahi peluang','Explore opportunities')}</h1><p className="mt-[7px] max-w-[650px] text-[16px] text-[#625247] [@media(width<=540px)]:col-start-1 [@media(width<=540px)]:row-start-2 [@media(width<=540px)]:mt-0 [@media(width<=540px)]:text-[15px]">{t('Cari yang sesuai tujuanmu. Bandingkan, lalu simpan pilihanmu.','Find what fits your goals. Compare, then save your choices.')}</p>
        <div className="mt-4 flex flex-wrap items-center gap-x-[22px] gap-y-3 [@media(width<=540px)]:col-span-full [@media(width<=540px)]:mt-[5px]">
          <div className="flex flex-wrap gap-x-[18px] gap-y-[6px] text-[14px] text-[#625247] [@media(width<=760px)]:text-[13px] [@media(width<=540px)]:gap-x-[14px] [@media(width<=540px)]:gap-y-[5px]"><span><strong className="text-[16px] font-[750] text-[#4c392d]">1</strong> {t('beasiswa','scholarship')}</span><span><strong className="text-[16px] font-[750] text-[#4c392d]">0</strong> {t('kampus','universities')}</span><span><strong className="text-[16px] font-[750] text-[#4c392d]">1</strong> {t('tujuan','destination')}</span></div>
          <Button variant="outline" aria-disabled="true" title={unavailable} className="border-[#baaa9e] bg-[#fffdfa] bg-none px-4 py-[10px] [@media(width<=540px)]:w-full"><Icon name="globe"/>{t('Negara tujuan','Destinations')}</Button>
        </div>
      </div>
      <span className="motion-element grid min-w-0 place-items-center origin-[50%_85%] motion-safe:animate-explore [@media(width<=540px)]:col-start-2 [@media(width<=540px)]:row-span-2 [@media(width<=540px)]:row-start-1"><img src="/assets/majo-v12/explore.webp" alt="" width="144" height="144" className="size-36 object-contain [@media(760px<width<=1120px)]:size-[130px] [@media(540px<width<=760px)]:size-[118px] [@media(360px<width<=540px)]:h-[94px] [@media(360px<width<=540px)]:w-[82px] [@media(width<=360px)]:h-[86px] [@media(width<=360px)]:w-[70px]" /></span>
    </section>
    <section className="mb-[18px] grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2" aria-label={t('Pencarian dan filter','Search and filters')}>
      <div><label htmlFor="search" className="mb-[7px] block text-[14px] font-[650]">{t('Cari peluang','Search opportunities')}</label><div className="flex h-12 min-w-0 items-center gap-[10px] rounded-xl border border-[#a09184] bg-card bg-[linear-gradient(110deg,#ffffffb3,#ffffff00)] px-3 shadow-control [&>svg]:text-muted-foreground focus-within:outline-3 focus-within:outline-ring focus-within:outline-offset-2"><Icon name="search"/><Input id="search" type="search" autoComplete="off" value={query} onChange={event => setQuery(event.target.value)} placeholder={t('Nama beasiswa, kampus, atau negara','Scholarship, university, or destination')} /></div></div>
      <Button variant="outline" aria-disabled="true" title={unavailable} className="h-12 py-[10px] [@media(width<=540px)]:gap-[6px] [@media(width<=540px)]:[&_svg]:size-[18px]"><Icon name="filter"/>{t('Filter','Filters')}</Button>
    </section>
    <div className="my-[18px] flex items-center justify-between gap-3 [@media(width<=540px)]:flex-col [@media(width<=540px)]:items-stretch [@media(width<=540px)]:gap-[10px]">
      <ToggleGroup aria-label={t('Jenis peluang','Opportunity type')} value={[type]} onValueChange={values => { if (values[0]) setType(values[0]); }}>
        <ToggleGroupItem value="all">{t('Semua','All')}</ToggleGroupItem><ToggleGroupItem value="scholarship">{t('Beasiswa','Scholarship')}</ToggleGroupItem><ToggleGroupItem value="university">{t('Kampus','University')}</ToggleGroupItem>
      </ToggleGroup>
      <span role="status" className="text-[13px] text-muted-foreground">{lang === 'en' ? count + (count === 1 ? ' opportunity' : ' opportunities') : count + ' peluang'}</span>
    </div>
    <section className="catalog-grid grid grid-cols-3 gap-4 max-[1100px]:grid-cols-2 max-[760px]:grid-cols-1" aria-label={t('Peluang studi','Study opportunities')}>
      {visible ? <Dialog>
        <Card role="article" aria-labelledby="opportunity-name" className="motion-element motion-safe:animate-reveal">
          <CardHeader>
            <div className="flex items-center justify-between gap-3 px-5 pt-5">
              <div className="flex h-12 w-[116px] items-center rounded-lg bg-white p-[7px]"><img src={opportunity.logoPath} alt={opportunity.logoLabel} width="126" height="64" className="max-h-full w-full object-contain" /></div>
              <Button variant="save" size="icon" className="[&_svg]:size-[19px]" aria-disabled="true" title={unavailable} aria-label={t('Simpan ','Save ') + opportunity.name}><Icon name="bookmark"/></Button>
            </div>
            <div className="mx-5 mt-[15px] mb-[5px] flex items-start gap-[6px] text-[13px] text-muted-foreground [&_.icon]:size-[15px]"><Icon name="sparkles"/><span>{t('BEASISWA','SCHOLARSHIP')} · {opportunity.country}</span></div>
            <CardTitle id="opportunity-name"><DialogTrigger render={<Button variant="title" />}>{opportunity.name}</DialogTrigger></CardTitle>
            <CardDescription>{opportunity.provider}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="my-3 flex gap-[6px]"><Badge>{opportunity.fundingTag}</Badge></div>
            <p className="mb-4 flex items-start gap-2 text-[14px] text-study [&_.icon]:size-[17px] [&_.icon]:mt-[2px] [&_.icon]:text-[#596e78]"><Icon name="school"/><span>{opportunity.levels.map(level => lang === 'en' ? ({ S1: 'Bachelor’s', S2: 'Master’s', S3: 'PhD' }[level]) : level).join(' / ')}</span></p>
            <p className="mb-4 text-[14px] text-muted-foreground">{opportunity.cardSummary}</p>
          </CardContent>
          <CardFooter>
            <label className="flex min-h-11 items-center gap-2 text-[14px]" title={unavailable}><input type="checkbox" aria-disabled="true" tabIndex={-1} checked={false} onChange={() => {}} onClick={event => event.preventDefault()} aria-label={t('Bandingkan ','Compare ') + opportunity.name} className="size-[18px] accent-primary"/>{t('Bandingkan','Compare')}</label>
            <DialogTrigger render={<Button variant="outline" />}>{t('Lihat detail','View details')}</DialogTrigger>
          </CardFooter>
        </Card>
        <DialogContent showCloseButton={false}>
          <DialogHeader><DialogTitle>{opportunity.name}</DialogTitle><DialogDescription>{opportunity.summary}</DialogDescription></DialogHeader>
          <p>{opportunity.funding}</p>
          <ul className="list-disc pl-5">{opportunity.requirements.map(requirement => <li key={requirement}>{requirement}</li>)}</ul>
          <a className={buttonVariants({ variant: 'outline' })} href={opportunity.url} target="_blank" rel="noopener noreferrer"><Icon name="external"/>{t('Situs resmi','Official website')}</a>
          <DialogClose render={<Button variant="outline" />}>{t('Tutup','Close')}</DialogClose>
        </DialogContent>
      </Dialog> : <div className="col-span-full py-6 text-center"><img src="/assets/majo-v12/explore.webp" alt="" width="144" height="144" className="mx-auto" /><h2 className="text-xl font-bold">{t('Belum ada pilihan di filter ini.','No options match these filters.')}</h2><Button variant="outline" onClick={() => { setType('all'); setQuery(''); }}>{t('Reset filter','Reset filters')}</Button></div>}
    </section>
  </div>;
}
export function CatalogLoading() {
  const { lang } = Route.useSearch();
  return <section aria-busy="true" aria-label={lang === 'en' ? 'Loading opportunities' : 'Memuat peluang'}><p>{lang === 'en' ? 'Loading opportunities…' : 'Memuat peluang…'}</p><Skeleton className="h-[394px] w-full max-w-[371px]" /></section>;
}
export function CatalogError() {
  const { lang } = Route.useSearch();
  const router = useRouter();
  const boundary = useQueryErrorResetBoundary();
  useEffect(() => boundary.reset(), [boundary]);
  return <section role="alert" className="flex flex-col items-start gap-4"><h1 className="text-2xl font-bold">{lang === 'en' ? 'Could not load opportunities.' : 'Peluang tidak dapat dimuat.'}</h1><p>{lang === 'en' ? 'Check your connection and try again.' : 'Periksa koneksi lalu coba lagi.'}</p><Button variant="outline" onClick={() => void router.invalidate()}>{lang === 'en' ? 'Try again' : 'Coba lagi'}</Button></section>;
}
