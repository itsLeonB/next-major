import { randomUUID } from 'node:crypto';

export const cleanupError = 'Real-auth user cleanup failed';

export function runUsers(users: {
  createUser(input: { emailAddress: string[]; externalId: string }): Promise<{ id: string }>;
  getUserList(filter: { externalId: string[] }): Promise<{ data: { id: string; externalId: string | null }[] }>;
  deleteUser(id: string): Promise<unknown>;
}) {
  const owned = new Set<string>();
  const pending = new Set<string>();
  return {
    owned,
    async create(email: string) {
      // Clerk can commit before the response reaches the fixture.
      const externalId = randomUUID();
      pending.add(externalId);
      const user = await users.createUser({ emailAddress: [email], externalId });
      owned.add(user.id);
      pending.delete(externalId);
    },
    async cleanup() {
      for (const marker of pending) {
        const result = await users.getUserList({ externalId: [marker] }).catch(() => null);
        const user = result?.data.find(candidate => candidate.externalId === marker);
        if (user) {
          owned.add(user.id);
          pending.delete(marker);
        }
      }
      await cleanupUsers(owned, id => users.deleteUser(id));
      if (pending.size) throw Error(cleanupError);
    },
  };
}

export function signupUserId(signup: { status: string; emailAddress: string | null; createdUserId: string | null }, email: string) {
  if (signup.status === 'complete' && signup.emailAddress === email && signup.createdUserId?.startsWith('user_')) {
    return signup.createdUserId;
  }
}

export async function cleanupUsers(ids: Set<string>, remove: (id: string) => Promise<unknown>) {
  const results = await Promise.allSettled([...ids].map(id => remove(id)));
  if (results.some(result => result.status === 'rejected')) throw Error(cleanupError);
}
