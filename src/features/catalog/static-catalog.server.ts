import '@tanstack/react-start/server-only';
import { staticDetailPath, verifiedCard } from './static-catalog';

const details = import.meta.glob<Parameters<typeof verifiedCard>[1]>(
  '../../../assets/catalog/generated/v2/*/*.json',
  { import: 'default' },
);
export async function readStaticOpportunity(id: string) {
  const path = staticDetailPath(id);
  if (!path) return undefined;
  const load = details[path.replace('/assets/catalog/', '../../../assets/catalog/generated/')];
  if (!load) throw new Error('Opportunity unavailable');
  return verifiedCard(id, await load());
}
