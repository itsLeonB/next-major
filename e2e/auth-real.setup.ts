import { clerkSetup } from '@clerk/testing/playwright';
import { requireNoRetryTransport } from './fixtures/clerk-real/no-retry-policy';

export default async function globalSetup() {
  requireNoRetryTransport();
  await setupRealAuth();
}

export async function setupRealAuth() {
  const publishableKey = process.env.VITE_CLERK_PUBLISHABLE_KEY;
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!publishableKey?.startsWith('pk_test_') || !secretKey?.startsWith('sk_test_')) {
    throw new Error('Real-auth requires development Clerk configuration; no tests ran');
  }
  const warn = console.warn, error = console.error;
  try {
    // Installed SDK retries warn before sleeping; stop instead of issuing another request.
    console.warn = () => { throw new Error('Clerk setup/service failure'); };
    console.error = () => {};
    await clerkSetup({ dotenv: false, publishableKey, secretKey });
  } catch {
    throw new Error('Clerk setup/service failure; real-auth execution stopped');
  } finally {
    console.warn = warn;
    console.error = error;
  }
}
