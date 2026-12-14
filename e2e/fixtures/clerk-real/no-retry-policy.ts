// Installed 2.3.16 exposes no public zero-retry option for the FAPI route helper.
export function requireNoRetryTransport(): void {
  throw new Error('Real-auth BLOCKED: a supported zero-retry Clerk testing transport is required; no execution authorized');
}
