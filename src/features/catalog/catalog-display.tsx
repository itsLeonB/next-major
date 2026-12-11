import { Badge } from '../../components/ui/badge';
import type { PublicOpportunity } from '../../db/catalog.server';
import type { Language } from './source';
import { cn } from '../../lib/utils';

export function degreeText(opportunity: Pick<PublicOpportunity, 'levels'>, language: Language) {
  return opportunity.levels.length ? opportunity.levels.map(level => language === 'en' ? ({ S1: 'Bachelor’s', S2: 'Master’s', S3: 'PhD' }[level]) : level).join(' / ') : language === 'en' ? 'Check study levels with the university' : 'Cek jenjang di situs kampus';
}
export function Logo({ opportunity }: { opportunity: Pick<PublicOpportunity, 'logoPath' | 'logoLabel' | 'logoDark'> }) {
  return <div className={cn('institution-logo flex h-12 w-[116px] shrink-0 items-center rounded-lg bg-white p-[7px]', opportunity.logoDark && 'rounded-[7px] bg-[#233c59] px-[9px]' )}><img src={opportunity.logoPath} alt={opportunity.logoLabel} width="126" height="64" loading="lazy" referrerPolicy="no-referrer" className="h-auto max-h-full w-auto max-w-full object-contain object-left" /></div>;
}
export function rankings(opportunity: PublicOpportunity) {
  return [
    { key: 'qs', label: 'QS World University Rankings', year: opportunity.qsYear, rank: opportunity.qsRank, url: opportunity.qsSource },
    { key: 'the', label: 'Times Higher Education World University Rankings', year: opportunity.theYear, rank: opportunity.theRank, url: opportunity.theSource },
  ].filter(item => item.rank);
}
export function RankingBadges({ opportunity }: { opportunity: PublicOpportunity }) {
  return rankings(opportunity).map(item => <Badge key={item.key} className={cn('leading-[1.55] inline-flex max-w-full rounded-[6px] border px-2 py-[5px] text-[13px] font-semibold', item.key === 'qs' ? 'border-[#eed49d] bg-[#fff5df] text-[#815517]' : 'border-[#d7d9ef] bg-[#f2f1fb] text-[#40366f]')}>{item.key.toUpperCase()} {item.year} · {item.rank}</Badge>);
}
