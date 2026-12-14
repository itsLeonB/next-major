import '@tanstack/react-start/server-only';
import { env } from 'cloudflare:workers';
import { requireSession } from '../auth/session.server';
import { readGoals, writeProfile, writePreferences } from '../../db/goals.store.server';
import type { Profile, Preferences } from './goals';
import { readCatalog } from '../../db/catalog.server';
import type { Language, CatalogSearch } from '../catalog/source';

export async function studentGoals(initiatingSessionId: string) {
  const { userId } = await requireSession(initiatingSessionId);
  return readGoals(env.DB, userId);
}
export async function preferredCatalog(initiatingSessionId: string, language: Language, filters: CatalogSearch) {
  const { userId } = await requireSession(initiatingSessionId);
  const { profile } = await readGoals(env.DB, userId);
  return readCatalog(language, filters, profile);
}
export async function updateProfile(initiatingSessionId: string, profile: Profile) {
  const { userId } = await requireSession(initiatingSessionId);
  return writeProfile(env.DB, userId, profile);
}
export async function updatePreferences(initiatingSessionId: string, preferences: Preferences) {
  const { userId } = await requireSession(initiatingSessionId);
  return writePreferences(env.DB, userId, preferences);
}
