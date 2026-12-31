import { saveCatalogPlans as save, selectPlans as list } from '../../../src/db/plans.store.server';
import type { CatalogLookup } from '../../../src/features/plans/catalog-target';
import index from '../../../assets/catalog/generated/v2/discovery.json';

export const lookup: CatalogLookup = async (id) => {
  const entry = index.entries.find((item) => item.id === id);
  if (entry) return (await Bun.file('public' + entry.detailPath).json()).card;
};

export const selectPlans = (db: D1Database, owner: string, id?: string, read = lookup) =>
  list(db, owner, id, read);
export const saveCatalogPlans = (
  db: D1Database,
  owner: string,
  ids: string[],
  comparison = false,
  read = lookup,
) => save(db, owner, ids, comparison, read);
