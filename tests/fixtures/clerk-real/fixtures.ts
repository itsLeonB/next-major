import { randomUUID } from 'node:crypto';
import { createClerkClient } from '@clerk/backend';
import { test as base } from '@playwright/test';
import { credentialError, developmentKeys } from './credentials';
import { cleanupError, cleanupUsers, signupUserId } from './users';
export { signInStudent, verificationCode } from '../clerk-login';

const address = () => `nextmajor-${randomUUID()}+clerk_test@example.com`;

type Accounts = {
  create: () => Promise<string>;
  signup: { email: string; track: () => Promise<void> };
  revokeSession: (id: string) => Promise<void>;
};

export const test = base.extend<{ accounts: Accounts; studentA: string; studentB: string }>({
  accounts: async ({ page }, use) => {
    const keys = developmentKeys();
    if (!keys) throw Error(credentialError);
    const { users, sessions, signUps } = createClerkClient(keys);
    const owned = new Set<string>();
    const email = address();
    let attempt: string | undefined;
    await use({
      async create() {
        const email = address();
        const user = await users.createUser({ emailAddress: [email] });
        owned.add(user.id);
        return email;
      },
      signup: {
        email,
        async track() {
          const id = await page.evaluate(() => window.Clerk.client?.signUp.id);
          if (!id || (await signUps.get(id)).emailAddress !== email) throw Error('Missing Clerk signup attempt');
          attempt = id;
        },
      },
      async revokeSession(id) {
        if (!owned.has((await sessions.getSession(id)).userId)) throw Error('Not a run-owned session');
        await sessions.revokeSession(id);
      },
    });
    // Resolve the recorded attempt even if the page closed after submitting the code.
    const signup = attempt && await signUps.get(attempt).catch(() => null);
    const signupId = signup && signupUserId(signup, email);
    if (signupId) owned.add(signupId);
    await cleanupUsers(owned, id => users.deleteUser(id));
    if (attempt && !signupId) throw Error(cleanupError);
  },
  studentA: async ({ accounts }, use) => use(await accounts.create()),
  studentB: async ({ accounts }, use) => use(await accounts.create()),
});
