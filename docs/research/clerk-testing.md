# How should NextMajor test Clerk-dependent features?

Use real Clerk for signup, login and sign-out. Mock Clerk for other feature tests, not NextMajor’s authorization or storage.

## Evidence and scope

Clerk’s [testing guide][1] says integration tests should “avoid making actual network calls, including to Clerk”; its example mocks `useAuth` and `ClerkProvider`. It contrasts these with E2E tests that contact Clerk. This is first-party Next.js/Jest guidance, not a TanStack Start/Bun test utility.

Clerk’s [server tests][2] mock `clerkClient.authenticateRequest` before imports and supply `toAuth()` results. This is historical Next.js SDK test code, not a supported Start mock helper. Installed Start 1.7.29 [`auth()` source][3] reads request context populated by `clerkMiddleware`; a browser hook mock cannot authenticate a real Worker RPC.

The eight `*-auth.spec.ts` suites now use SDK substitutes for feature checks. Their historical filenames do not mean they test real authentication. The separate real-auth configuration owns provider contracts.

| Layer | Clerk | Keep real |
| --- | --- | --- |
| `auth-real` | Development instance | UI auth forms, token verification, Worker integration |
| `features-mocked` | Client and server SDK substitutes | UI, RPC, session policy, services, local D1 |
| `public` | No identity required | Existing public behavior |
| Bun integration | Module mocks | Session policy, schemas, services/stores as applicable |

## Check the SDK boundary

Run this command in a separate worktree with the installed packages and Chromium:

```sh
bun --no-env-file run test:clerk-mock-proof
```

The proof replaces only Clerk’s exact SDK imports in a separate test build:

| Check | Local result |
| --- | --- |
| UI → Worker RPC → fresh D1 | A saves a Catalog Plan and notes, reloads, and reads the confirmed notes |
| Real NextMajor policy | B’s own session gets 404 for A’s read/write; replay gets 403; anonymous and unknown handles get 401 |
| HTTP privacy | Success and error responses use private/no-store; decoded errors contain no result or A content |
| Request and React state | A/B contexts stay separate; SSR and browser use the same cookie principal; fixture sign-out removes private UI and makes the next read return 401 |
| Input protection | Native Seroval transport, strict validators and CSRF rejection remain active |
| Network guards | Browser HTTP/WebSocket and API-origin guards; no API redirects/retries; Worker outbound-service denial has a synthetic positive control without external HTTP |
| Normal build | Client and Worker graphs resolve real Clerk and exclude fixture modules; the same protected RPC rejects the fixture cookie with 401 |
| Negative controls | The graph check rejects a mock-module path; the output guard rejects `.output`; running with `--red` fails at private Plans access |

The runner uses a fresh, explicit Miniflare D1 path and removes it after each run. A loopback Bun server serves built static files and passes every non-asset request to the actual Worker. It does not replace RPC handlers, policies, services or stores.

Both Vite configs disable env-file loading. A Node preload also blocks `.env*` and `.dev.vars*` reads because Cloudflare’s build plugin otherwise copies local secrets. The package command clears inherited provider inputs. The mock compile sentinel is not a Clerk key. Traces, videos, screenshots and identity exports stay off; teardown removes Playwright’s temporary failure context.

Outputs stay under `.clerk-mock-proof/`. The build guard removes Wrangler’s generated default deployment pointer and omits the mock build’s deployment config. Normal `build`, `vite.config.ts`, `wrangler.jsonc` and production auth code never import these substitutes. Never deploy proof output.

The normal runtime check uses an absent publishable key. It proves key-absent rejection, not configured JWT verification. Real Clerk contracts still own token verification, signup, login and real sign-out. The SDK fixtures cannot prove email delivery, real pending or unverified profiles, session rotation or provider availability. Feature suites retain their own UI and data assertions; fixture checks cannot replace failed feature oracles.

## SDK seam and remaining coverage

The test-only Vite/Worker build uses exact SDK import aliases, not a runtime auth switch. [Vite aliases][4] now have local client and SSR/Worker graph checks. A [compile-time definition][13] supplies a noncredential sentinel for existing publishable-key gates; without it, `StudentProvider` and `readSession` skip auth. Never supply this sentinel to a normal build.

The client replaces `@clerk/tanstack-react-start` at `auth-provider.tsx`. The actual `StudentProvider`, `SessionBoundary`, query cancellation and keyed remounts remain active. The fixture changes loading and session state in the same document and broadcasts changes to sibling tabs. A second A session uses the same owner with a different session ID. Idle auth hooks render forms, but attempted auth operations fail instead of simulating login.

The server replaces only the `/server` SDK imports used by `src/start.ts` and `session.server.ts`. It supplies request-scoped identity and verified fixture profiles. NextMajor still checks primary-email verification, initiating-session binding, 401/403 handling, CSRF, schemas and ownership before accessing D1. Protected server functions and store results never change. [Start documents][5] both endpoint auth and explicit CSRF middleware when `src/start.ts` exists.

The browser fixture installs an opaque context cookie mapped to a registered principal in the isolated Worker. SSR and browser state use that mapping; an RPC’s `initiatingSessionId` never selects its owner. This cookie is neither a Clerk token nor an identity accepted by the normal Worker. There is no process-global current Student.

[Bun module mocks][11] affect only their process, not a separate Worker. Late mocks can retain import side effects, and `mock.restore()` does not undo module overrides. Keep mocked unit checks in separate processes. A component harness alone cannot prove browser-to-RPC-to-D1 behavior.

All substitutes live under `tests/fixtures/clerk-mock/`, with separate build output and a loopback-only server. Normal `vite.config.ts` must not import them or select them through environment values. No fake identity headers, runtime toggles or public test-login routes. Deployment must build from the normal config, never reuse test artifacts. The local exclusion checks above do not make the mock build safe to deploy.

## Real-auth project only

Retain `tests/fixtures/clerk-login.ts`: `nextmajor-a+clerk_test@example.com`, `nextmajor-b+clerk_test@example.com`, code `424242`. [Clerk test-email docs][6] confirm no emails in Test mode and require sending the code before verification. Addresses do not create accounts. Keep visible email-code flows and session finalization; do not silently convert failed login into signup. Instance requirements, MFA and session tasks still apply.

Keep four real-auth contracts:

- UI signup with a fresh disposable test-owned address
- UI login with an existing account
- UI sign-out followed by rejected private access
- Same-document A-to-B switch with a private read/write and foreign-record rejection

Check signed-in UI plus server access, not dialog closure. Signup creates one fresh test-owned development account when real execution is authorized. Account deletion needs separate approval.

The real-only config registers main-process `tests/auth-real.setup.ts` as global setup. Its helper uses [Clerk Playwright setup][7] once, with `dotenv: false`. Setup writes `CLERK_FAPI` and `CLERK_TESTING_TOKEN` to the process environment; [Playwright workers inherit them][8]. A setup-project worker cannot pass its changed environment to another worker. Separate public/mocked configurations never import this setup or load keys.

Real execution currently fails closed before SDK, build, database or server commands. Installed testing 2.3.16 retries inside its browser `route.fetch` helper and exposes no public zero-retry setting. The [execution gate](../../tests/fixtures/clerk-real/no-retry-policy.ts) must remain until a supported transport meets the stop-on-failure rule. Missing access or setup failure must not become skipped tests or an auth pass.

Call `setupClerkTestingToken` before navigation, navigate to a public Clerk page, await `clerk.loaded`, then use the form. Tokens bypass bot checks, not authentication. [SDK email sign-in][9] skips first factor; storage-state reuse also retains real authentication. Neither is mocking nor a signup test.

Keep development keys outside source: Vite needs its publishable key at build time; Playwright needs runner keys; the Worker needs its server secret binding. Installed testing 2.3.16 defaults `dotenv: true`, loading `.env.local`/`.env` even with explicit keys. The setup helper uses authorized process inputs and `dotenv: false`, not alternate credential paths. Cloudflare [local-secret rules][10] distinguish `.dev.vars` from `.env`; treat preview output as sensitive. Keep auth traces off and private artifacts unpublished.

## Keep execution and coverage separate

`test:e2e` runs public and mocked feature projects. `test:public` and `test:features` select one project. Each command creates separate scratch D1 bindings. Browser-context and page route guards check exact origins. Standalone/context API clients and `route.fetch` reject unowned targets and disable redirects/retries. Worker outbound-service denial blocks external fetches. These guards are not a network sandbox: native browser redirects do not always pass through route handlers. Private Unix-socket controls select only the fixed public or feature database for resets and real Catalog publication. They cannot select a developer database path. Publication fixtures restore after exceptions and timeouts; restore failure blocks further app and fixture traffic.

Public checks use the normal SDK build with an absent key, preserving the fallback login dialog. Feature checks use the configured SDK substitutes. Neither project calls Clerk. The mock build adds start/finish counters around the real download-click callback. Stale-download tests wait for its outer `finally` before navigation; they do not replace native reads or callback logic. Normal builds contain no observer. Real-only contracts use normal SDK resolution and never reuse mock output.

Report these projects separately. Preserve A/B filtering, schema tampering, CSRF, no-store, stale callbacks, UI/focus/motion, exact files and reload persistence. Native Seroval errors can use HTTP 200; status alone does not prove RPC success. A failed feature assertion remains failed even when fixture checks pass.

Use [fixed browser dates][12] only where the feature scenario requires them; do not alter real Clerk clocks or timers. Browser dates do not replace server-side validation. Mocked runs cannot establish real auth, provider error handling or production readiness.

Sources checked 2026-12-14 against installed Clerk Start 1.7.29/testing 2.3.16 and declared Bun 1.4.4, Node 24, Playwright 1.65.2, Start 1.170.1, React 19. Current web docs can differ; Bun guidance above uses the version tag.

[1]: https://clerk.com/blog/testing-clerk-nextjs
[2]: https://github.com/clerk/javascript/blob/434a96ebefc550b726b417788b7bae9e41791408/packages/nextjs/src/server/authMiddleware.test.ts
[3]: https://github.com/clerk/javascript/blob/%40clerk%2Ftanstack-react-start%401.7.29/packages/tanstack-react-start/src/server/auth.ts
[4]: https://vite.dev/config/shared-options.html#resolve-alias
[5]: https://tanstack.com/start/latest/docs/framework/react/guide/server-functions
[6]: https://clerk.com/docs/guides/development/testing/test-emails-and-phones
[7]: https://clerk.com/docs/guides/development/testing/playwright/overview
[8]: https://playwright.dev/docs/test-global-setup-teardown#global-setup-option
[9]: https://clerk.com/docs/guides/development/testing/playwright/test-helpers
[10]: https://developers.cloudflare.com/workers/configuration/secrets/#local-development-with-secrets
[11]: https://github.com/oven-sh/bun/blob/bun-v1.4.4/docs/test/mocks.mdx
[12]: https://playwright.dev/docs/clock
[13]: https://vite.dev/config/shared-options.html#define
