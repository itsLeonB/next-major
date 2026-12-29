import type { FullConfig } from '@playwright/test';
import { clerkSetup } from '@clerk/testing/playwright';
import { credentialError, developmentKeys } from './fixtures/clerk-real/credentials';

export default async function setupRealAuth(config?: FullConfig) {
  if (config?.projects.some((project) => project.retries !== 0))
    throw Error('Playwright retries must be disabled');
  const keys = developmentKeys();
  if (!keys) throw new Error(credentialError);
  delete process.env.CLERK_TESTING_TOKEN;
  delete process.env.CLERK_API_URL;
  try {
    await clerkSetup({ dotenv: false, ...keys });
  } catch {
    throw new Error('Clerk testing token setup failed');
  }
}
