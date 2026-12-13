# Which Clerk values belong in test fixtures?

Keep test addresses and the verification code in a shared fixture. Keep development keys outside source. These rules apply to NextMajor’s visible email-code flow, not a helper that skips its form.

## Test addresses and codes

Two fixed addresses need no real inbox:

```typescript
export const studentA = 'nextmajor-a+clerk_test@example.com';
export const studentB = 'nextmajor-b+clerk_test@example.com';
export const verificationCode = '424242';
```

`CLERK_TEST_STUDENT_*` are NextMajor settings, not Clerk SDK requirements. They need not be environment variables.

Clerk’s [test-email documentation](https://clerk.com/docs/guides/development/testing/test-emails-and-phones) states:

- “Any email with the `+clerk_test` subaddress is a test email address.” Its examples use `example.com`.
- In Test mode, Clerk sends no email to those addresses, including invitations and security notifications.
- Verify with `424242`. Calling `sendCode()` remains required.
- Development instances enable Test mode by default. Confirm the current instance’s setting before testing.

Use disposable data. Anyone who can access a Test mode instance can use its known code. Clerk [discourages production Test mode](https://clerk.com/docs/guides/development/testing/test-against-production#why-you-shouldnt-enable-test-mode-in-production). Keep this email-code acceptance run on development keys and a development instance.

## Account creation and sign-in are separate checks

A test email does not create an account. New A/B addresses must first use NextMajor’s **Create account** form. Verify each with `424242`, sign out, then reuse it for sign-in. Do not turn a failed sign-in silently into sign-up.

The [current email-code guide](https://clerk.com/docs/guides/development/custom-flows/authentication/email-sms-otp.md?sdk=tanstack-react-start) describes these APIs:

| Flow | Sequence |
| --- | --- |
| Sign-up | `signUp.create()`, `verifications.sendEmailCode()`, `verifications.verifyEmailCode()`, `finalize()` |
| Sign-in | `signIn.create()`, `emailCode.sendCode()`, `emailCode.verifyCode()`, `finalize()` |

`finalize()` activates the completed session, as documented for [SignInFuture](https://clerk.com/docs/tanstack-react-start/reference/objects/sign-in-future#finalize) and [SignUpFuture](https://clerk.com/docs/tanstack-react-start/reference/objects/sign-up-future#finalize).

The instance must allow email-code sign-up and sign-in without passwords, social login, extra required fields, multi-factor authentication or session tasks. Test addresses do not remove those requirements.

## Playwright helper order

Testing Tokens bypass bot detection, not authentication. Clerk’s [Playwright overview](https://clerk.com/docs/guides/development/testing/playwright/overview) requires setup before token use:

1. Await `clerkSetup({ publishableKey, secretKey })` before tests need a Testing Token.
2. Call `setupClerkTestingToken({ page })` before navigation and Clerk requests in each browser context.
3. Navigate to an unprotected page that loads Clerk, then await `clerk.loaded({ page })`.
4. Enter the email and code through NextMajor’s UI. Confirm signed-in UI and a private server read, not only dialog closure.
5. Keep A/B contexts separate for ownership tests. Retain same-document sign-out/sign-in for account-switch tests.

The [helper reference](https://clerk.com/docs/guides/development/testing/playwright/test-helpers) says `clerk.signIn({ emailAddress })` “skips first-factor verification, such as an email code.” It does not test NextMajor’s form. `clerk.loaded()` checks readiness without signing in.

Installed `@clerk/testing` 2.3.16 exposes `dotenv?: boolean`, defaulting to `true`. Its `clerkSetup()` loads `.env.local` and `.env` even with explicit key arguments. Changing that option is not permission to bypass file-access controls.

## Supply keys to each process

A key available to the test runner does not prove that the Worker received it:

| Consumer | Input |
| --- | --- |
| Vite build | `VITE_CLERK_PUBLISHABLE_KEY`; rebuild when it changes because Vite replaces it at build time |
| Playwright | Development publishable and secret keys before test modules load; module-level skip flags cannot be repaired in `beforeAll` |
| Local Worker preview | `CLERK_SECRET_KEY` as a server binding, never a `VITE_` variable or committed Wrangler value |

Sources: [Vite environment handling](https://vite.dev/guide/env-and-mode), [Bun automatic environment loading](https://bun.sh/docs/runtime/environment-variables), [Node environment handling](https://nodejs.org/api/environment_variables.html), and [Cloudflare Vite secrets](https://developers.cloudflare.com/workers/vite-plugin/reference/secrets/).

Cloudflare says to [choose `.dev.vars` or `.env`, not both](https://developers.cloudflare.com/workers/configuration/secrets/#local-development-with-secrets). A selected `.dev.vars` prevents Wrangler’s `.env` loading. The Vite plugin copies relevant preview secrets into build output, so treat `.output` as sensitive.

NextMajor enables `nodejs_compat` with a recent compatibility date. Cloudflare documents [how bindings populate `process.env`](https://developers.cloudflare.com/workers/configuration/environment-variables/#environment-variables-and-nodejs-compatibility). Verify actual Worker key delivery without printing values.

## Preserve server and data boundaries

The [Clerk Start quickstart](https://clerk.com/docs/tanstack-react-start/getting-started/quickstart.md?manual=1) requires `clerkMiddleware()` and `ClerkProvider`; middleware alone does not protect records. Keep server auth behind server functions. Start [loaders run on both server and client](https://tanstack.com/start/latest/docs/framework/react/guide/environment-variables), so do not call server-only `auth()` directly from a client loader.

Protect the test data and output:

- Isolate or back up local D1 persistence first. Existing auth suites delete entire private tables, not only A/B rows.
- Use development users only. Reuse A/B; track extra users and [clean up only test-owned users](https://clerk.com/docs/guides/development/testing/test-against-production#clean-up-test-users).
- Keep auth traces off. Never publish keys, cookies, Testing Tokens, session storage, full request URLs or unreviewed private screenshots.
- Keep production, DNS, remote D1 and paid settings separate from local testing.

Checked against official docs and installed `@clerk/testing` 2.3.16 and `@clerk/tanstack-react-start` 1.7.29 on 2026-12-13. Instance settings, account existence and runtime key delivery require separate checks.
