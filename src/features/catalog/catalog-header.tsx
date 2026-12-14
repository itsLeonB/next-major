import { Button } from '../../components/ui/button';
import { Icon } from '../../components/icon';
import { PageHeader } from '../../components/page-header';
import type { Language } from './source';

export function CatalogHeader({ language, scholarships, universities, destinations, onDestinations }: { language: Language; scholarships: number; universities: number; destinations: number; onDestinations: () => void }) {
  const t = (id: string, en: string) => language === 'en' ? en : id;
  return <PageHeader title={t('Jelajahi peluang','Explore opportunities')} description={t('Cari yang sesuai tujuanmu. Bandingkan, lalu simpan pilihanmu.','Find what fits your goals. Compare, then save your choices.')} pose="explore" context={[[scholarships,t('beasiswa','scholarships')],[universities,t('kampus','universities')],[destinations,t('tujuan','destinations')]]} actions={<Button variant="outline" onClick={onDestinations} className="border-[#baaa9e] bg-[#fffdfa] bg-none px-4 py-[10px] [@media(width<=540px)]:w-full"><Icon name="globe"/>{t('Negara tujuan','Destinations')}</Button>}/>;
}
