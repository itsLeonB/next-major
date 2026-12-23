# Test signed-in features with Clerk

Use [the development login setup](../../README.md#configure-development-login) and a Clerk Test mode instance that accepts [test addresses][6]. Never use production keys. Test codes do not verify email delivery.

## Run the signed-in tests

Run `bun run test:auth-real` for signup, login, sign-out, session expiry, account changes and signed-in features. Use `bun run test:features` for feature and task-focus tests alone. Both commands use the normal Clerk SDK and temporary local D1.

Import `test` and `signInStudent` from `tests/fixtures/clerk-real/fixtures.ts`. Request `studentA` or `studentB` for separate disposable accounts. Pass the address to the visible email-code form. The signup test tracks the Clerk signup attempt before verification. Teardown checks the completed signup against its exact address. For API creation, it tracks returned IDs and checks a unique external ID if the response fails. A cleanup error fails the run. Check the development dashboard after an interrupted run. Never delete users by a shared email prefix.

## Keep credentials private

The real-only config registers main-process `tests/auth-real.setup.ts` as global setup. Its helper uses [Clerk Playwright setup][7] once, with `dotenv: false`. Setup writes `CLERK_FAPI` and `CLERK_TESTING_TOKEN` to the process environment; [Playwright workers inherit them][8]. A setup-project worker cannot pass its changed environment to another worker. The public config does not load keys or register this setup.

Playwright retries are off. Clerk may retry requests internally. Missing keys and Clerk setup errors fail the run before any test body starts.

Call `setupClerkTestingToken` before navigation, navigate to a public Clerk page, await `clerk.loaded`, then use the form. Tokens bypass bot checks, not authentication. [SDK email sign-in][9] skips first factor; storage-state reuse also retains real authentication. Neither tests signup.

Keep development keys outside source: Vite needs its publishable key at build time; Playwright needs runner keys; the Worker needs its server secret binding. Installed testing 2.3.16 defaults `dotenv: true`, loading `.env.local`/`.env` even with explicit keys. The setup helper uses authorized process inputs and `dotenv: false`, not alternate credential paths. Cloudflare [local-secret rules][10] distinguish `.dev.vars` from `.env`; treat preview output as sensitive. Keep auth traces off and private artifacts unpublished.

## Run without credentials

Use `bun run test:public` for the public app and the unconfigured login dialog. The runner clears provider inputs and builds in a temporary directory without local secret files. Browser and API guards restrict request origins. The Worker blocks outbound requests. Native browser redirects can bypass route checks.

Each browser suite uses a private Unix socket for database setup, not an app endpoint. Public tests check Catalog publication against the same isolated D1 database as the Worker. Run `python3 tests/fixtures/check-managed-publication.py` to verify teardown after exceptions, timeouts and failed restores.

[6]: https://clerk.com/docs/guides/development/testing/test-emails-and-phones
[7]: https://clerk.com/docs/guides/development/testing/playwright/overview
[8]: https://playwright.dev/docs/test-global-setup-teardown#global-setup-option
[9]: https://clerk.com/docs/guides/development/testing/playwright/test-helpers
[10]: https://developers.cloudflare.com/workers/configuration/secrets/#local-development-with-secrets
