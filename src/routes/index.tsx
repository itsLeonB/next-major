import { createFileRoute, Link } from '@tanstack/react-router';
import { buttonVariants } from '../components/ui/button';
export const Route = createFileRoute('/')({ component: Entry });
function Entry() {
  const { lang, motion } = Route.useSearch();
  return <section className="flex flex-col items-start gap-5"><img src="/assets/majo-v12/explore.webp" width="144" height="144" alt="" /><h1 className="text-[32px] font-bold">NextMajor</h1><Link to="/explore" search={{ lang, motion }} className={buttonVariants()}>{lang === 'en' ? 'Explore opportunities' : 'Jelajahi peluang'}</Link></section>;
}
