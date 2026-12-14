import { createRootRouteWithContext, HeadContent, Outlet, Scripts } from '@tanstack/react-router';
import type { QueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Shell } from '../components/shell';
import { StudentProvider } from '../features/auth/auth-provider';
import stylesheet from '../app.css?url';

const preferences = z.object({ lang: z.enum(['id', 'en']).catch('en'), motion: z.enum(['on', 'off']).catch('on') });
export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  validateSearch: (search) => preferences.parse(search),
  head: () => ({ meta: [{ charSet: 'utf-8' }, { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' }, { title: 'Explore · NextMajor' }], links: [{ rel: 'stylesheet', href: stylesheet }, { rel: 'icon', href: '/assets/brand-favicon.svg' }] }),
  component: Root,
});
function Root() {
  const { lang, motion } = Route.useSearch();
  return <html lang={lang}><head><HeadContent /></head><body data-motion={motion}><StudentProvider><Shell><Outlet /></Shell></StudentProvider><Scripts /></body></html>;
}
