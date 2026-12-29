import '@tanstack/react-start/server-only';
import { drizzle } from 'drizzle-orm/d1';
import { and, eq, sql } from 'drizzle-orm';
import { studyProfiles, studentPreferences, awards } from './schema';
import {
  emptyProfile,
  defaultPreferences,
  type Profile,
  type Preferences,
} from '../features/goals/goals';

// The server handler supplies the verified owner, never an RPC owner field.
export async function readGoals(binding: D1Database, studentId: string) {
  const db = drizzle(binding);
  const [[profile], [preferences]] = await db.batch([
    db
      .select({
        name: studyProfiles.name,
        degree: studyProfiles.degree,
        field: studyProfiles.field,
        countries: studyProfiles.countries,
        version: studyProfiles.version,
      })
      .from(studyProfiles)
      .where(eq(studyProfiles.studentId, studentId)),
    db
      .select({
        reducedMotion: studentPreferences.reducedMotion,
        version: studentPreferences.version,
      })
      .from(studentPreferences)
      .where(eq(studentPreferences.studentId, studentId)),
  ]);
  return { profile: profile ?? emptyProfile, preferences: preferences ?? defaultPreferences };
}
export async function writeProfile(binding: D1Database, studentId: string, profile: Profile) {
  const db = drizzle(binding);
  const values = { ...profile, studentId, version: profile.version + 1 };
  const [updated, earned] = await db.batch([
    profile.version === 0
      ? db
          .insert(studyProfiles)
          .values(values)
          .onConflictDoNothing()
          .returning({ version: studyProfiles.version })
      : db
          .update(studyProfiles)
          .set(values)
          .where(
            and(eq(studyProfiles.studentId, studentId), eq(studyProfiles.version, profile.version)),
          )
          .returning({ version: studyProfiles.version }),
    db
      .insert(awards)
      .select(
        db
          .select({
            studentId: studyProfiles.studentId,
            key: sql<string>`'profile'`.as('key'),
            points: sql<number>`30`.as('points'),
            createdAt: sql<string>`${new Date().toISOString()}`.as('created_at'),
          })
          .from(studyProfiles)
          .where(
            and(
              eq(studyProfiles.studentId, studentId),
              eq(studyProfiles.version, profile.version + 1),
              sql`${studyProfiles.degree} <> '' AND ${studyProfiles.field} <> ''`,
            ),
          ),
      )
      .onConflictDoNothing({ target: [awards.studentId, awards.key] })
      .returning({ points: awards.points }),
  ]);
  return updated.length
    ? {
        status: 'saved' as const,
        gained: earned[0]?.points ?? 0,
        profile: { ...profile, version: profile.version + 1 },
      }
    : {
        status: 'conflict' as const,
        gained: 0,
        profile: (await readGoals(binding, studentId)).profile,
      };
}
export async function writePreferences(
  binding: D1Database,
  studentId: string,
  preferences: Preferences,
) {
  const db = drizzle(binding);
  // Keep the required legacy column without using saved languages in the interface.
  const values = {
    ...preferences,
    language: 'en' as const,
    studentId,
    version: preferences.version + 1,
  };
  const updated =
    preferences.version === 0
      ? await db
          .insert(studentPreferences)
          .values(values)
          .onConflictDoNothing()
          .returning({ version: studentPreferences.version })
      : await db
          .update(studentPreferences)
          .set(values)
          .where(
            and(
              eq(studentPreferences.studentId, studentId),
              eq(studentPreferences.version, preferences.version),
            ),
          )
          .returning({ version: studentPreferences.version });
  return updated.length
    ? {
        status: 'saved' as const,
        preferences: { ...preferences, version: preferences.version + 1 },
      }
    : {
        status: 'conflict' as const,
        preferences: (await readGoals(binding, studentId)).preferences,
      };
}
