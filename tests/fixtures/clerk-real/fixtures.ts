import { randomUUID } from 'node:crypto';
import { createClerkClient } from '@clerk/backend';
import { test as base } from '@playwright/test';
import { credentialError, developmentKeys } from './credentials';
import { cleanupError, clerkFailure, clerkOperation, runUsers, signupUserId } from './users';
import { publish } from './runtime';
export { signInStudent, verificationCode } from '../clerk-login';
export { sql } from './runtime';

const address = () => `nextmajor-${randomUUID()}+clerk_test@example.com`;

type Accounts = {
  create: () => Promise<string>;
  signup: { email: string; track: () => Promise<void> };
  revokeSession: (id: string) => Promise<void>;
};

export const test = base.extend<{ accounts: Accounts; studentA: string; studentB: string; managedPublication: typeof publish }>({
  managedPublication: async ({}, use) => {
    await publish('restore');
    try { await use(publish); }
    finally { await publish('restore'); }
  },
  accounts: async ({ page }, use) => {
    const keys = developmentKeys();
    if (!keys) throw Error(credentialError);
    const { users, sessions, signUps } = createClerkClient(keys);
    const accounts = runUsers(users);
    const email = address();
    let attempt: string | undefined;
    await use({
      async create() {
        const email = address();
        await accounts.create(email);
        return email;
      },
      signup: {
        email,
        async track() {
          const id = await page.evaluate(() => window.Clerk.client?.signUp.id);
          if (!id || (await clerkOperation('getSignup', signUps.get(id))).emailAddress !== email) throw Error('Missing Clerk signup attempt');
          attempt = id;
        },
      },
      async revokeSession(id) {
        if (!accounts.owned.has((await clerkOperation('getSession', sessions.getSession(id))).userId)) throw Error('Not a run-owned session');
        await clerkOperation('revokeSession', sessions.revokeSession(id));
      },
    });
    // Resolve the recorded attempt even if the page closed after submitting the code.
    let signupFailure: Error | undefined;
    const signup = attempt && await signUps.get(attempt).catch(error => {
      signupFailure = clerkFailure('getSignup', error);
      return null;
    });
    const signupId = signup && signupUserId(signup, email);
    if (signupId) accounts.owned.add(signupId);
    await accounts.cleanup().catch((error: Error) => {
      if (signupFailure) throw Error(`${error.message}: ${signupFailure.message}`);
      throw error;
    });
    if (attempt && !signupId) throw Error([cleanupError, signupFailure?.message].filter(Boolean).join(': '));
  },
  studentA: async ({ accounts }, use) => use(await accounts.create()),
  studentB: async ({ accounts }, use) => use(await accounts.create()),
});
