import '@tanstack/react-start/server-only';
import { staticDetailPath } from './static-catalog';
import type { PublicOpportunity } from '../../db/catalog.server';

const details = import.meta.glob<{ card: PublicOpportunity }>('../../../assets/catalog/generated/v1/*/*.json', { import: 'default' });
export async function readStaticOpportunity(id: string) {
  const path = staticDetailPath(id);
  if (!path) return undefined;
  const load = details[path.replace('/assets/catalog/', '../../../assets/catalog/generated/')];
  if (!load) throw new Error('Opportunity unavailable');
  return (await load()).card;
}
