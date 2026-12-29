export const credentialError =
  'Real-auth requires development VITE_CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY';

export function developmentKeys() {
  const { VITE_CLERK_PUBLISHABLE_KEY: publishableKey, CLERK_SECRET_KEY: secretKey } = process.env;
  if (publishableKey?.startsWith('pk_test_') && secretKey?.startsWith('sk_test_'))
    return { publishableKey, secretKey };
}
