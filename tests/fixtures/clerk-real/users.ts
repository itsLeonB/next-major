import { randomUUID } from 'node:crypto';
import { isClerkAPIResponseError } from '@clerk/backend/errors';

export const cleanupError = 'Real-auth user cleanup failed';

type Operation = 'createUser' | 'getUserList' | 'deleteUser' | 'getSignup';

export function clerkFailure(operation: Operation, error: unknown) {
  const status =
    error && typeof error === 'object' && isClerkAPIResponseError(error) ? error.status : undefined;
  const safeStatus =
    typeof status === 'number' && Number.isInteger(status) && status >= 100 && status <= 599
      ? status
      : 'unknown';
  // Provider codes are not copied: only fixed categories can enter reports.
  return Error(`Clerk fixture ${operation} status=${safeStatus} category=other`);
}

export async function clerkOperation<T>(operation: Operation, request: Promise<T>): Promise<T> {
  try {
    return await request;
  } catch (error) {
    throw clerkFailure(operation, error);
  }
}

export function runUsers(users: {
  createUser(input: { emailAddress: string[]; externalId: string }): Promise<{ id: string }>;
  getUserList(filter: {
    externalId: string[];
  }): Promise<{ data: { id: string; externalId: string | null }[] }>;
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
      const user = await clerkOperation(
        'createUser',
        users.createUser({ emailAddress: [email], externalId }),
      );
      owned.add(user.id);
      pending.delete(externalId);
    },
    async cleanup() {
      const failures: string[] = [];
      for (const marker of pending) {
        const result = await users.getUserList({ externalId: [marker] }).catch((error) => {
          failures.push(clerkFailure('getUserList', error).message);
          return null;
        });
        const user = result?.data.find((candidate) => candidate.externalId === marker);
        if (user) {
          owned.add(user.id);
          pending.delete(marker);
        }
      }
      await cleanupUsers(owned, (id) => users.deleteUser(id)).catch((error: Error) => {
        failures.push(error.message);
      });
      if (pending.size || failures.length) throw Error([cleanupError, ...failures].join(': '));
    },
  };
}

export function signupUserId(
  signup: { status: string; emailAddress: string | null; createdUserId: string | null },
  email: string,
) {
  if (
    signup.status === 'complete' &&
    signup.emailAddress === email &&
    signup.createdUserId?.startsWith('user_')
  ) {
    return signup.createdUserId;
  }
}

export async function cleanupUsers(ids: Set<string>, remove: (id: string) => Promise<unknown>) {
  const results = await Promise.allSettled([...ids].map((id) => remove(id)));
  const failures = results
    .filter((result) => result.status === 'rejected')
    .map((result) => clerkFailure('deleteUser', result.reason).message);
  if (failures.length) throw Error([cleanupError, ...failures].join(': '));
}
