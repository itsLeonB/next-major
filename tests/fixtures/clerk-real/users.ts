export const cleanupError = 'Real-auth user cleanup failed';

export function signupUserId(signup: { status: string; emailAddress: string | null; createdUserId: string | null }, email: string) {
  if (signup.status === 'complete' && signup.emailAddress === email && signup.createdUserId?.startsWith('user_')) {
    return signup.createdUserId;
  }
}

export async function cleanupUsers(ids: Set<string>, remove: (id: string) => Promise<unknown>) {
  const results = await Promise.allSettled([...ids].map(id => remove(id)));
  if (results.some(result => result.status === 'rejected')) throw Error(cleanupError);
}
