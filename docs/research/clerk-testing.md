# How should NextMajor test Clerk-dependent features?

Use real Clerk for signup, login and sign-out. Mock Clerk for other feature tests, not NextMajor’s authorization or storage. No mock pattern has been implemented or accepted yet.

## Evidence and scope

Clerk’s [testing guide][1] says integration tests should “avoid making actual network calls, including to Clerk”; its example mocks `useAuth` and `ClerkProvider`. It contrasts these with E2E tests that contact Clerk. This is first-party Next.js/Jest guidance, not a TanStack Start/Bun test utility.

Clerk’s [server tests][2] mock `clerkClient.authenticateRequest` before imports and supply `toAuth()` results. This is historical Next.js SDK test code, not a supported Start mock helper. Installed Start 1.7.29 [`auth()` source][3] reads request context populated by `clerkMiddleware`; a browser hook mock cannot authenticate a real Worker RPC.

Baseline supplied for this review: 400 browser cases, including 121 Clerk-dependent cases and 279 public cases. Static inspection confirms 36 spec files, eight `*-auth.spec.ts` suites, each with `beforeAll(clerkSetup)`, and 84 expanded Bun unit cases. Browser totals were not independently rediscovered. Ownership tests are feature tests, not 121 separate authentication contracts.

| Layer | Clerk | Keep real |
| --- | --- | --- |
| `auth-real` | Development instance | UI auth forms, token verification, Worker integration |
| `features-mocked` | Client and server SDK substitutes | UI, RPC, session policy, services, local D1 |
| `public` | No identity required | Existing public behavior |
| Bun integration | Module mocks | Session policy, schemas, services/stores as applicable |

## Recommended seam: replace only the external provider

For browser coverage, propose a separate test-only Vite/Worker build with exact SDK import aliases, not a runtime auth switch. [Vite aliases][4] replace imports; application across Start’s client/SSR/Worker builds remains unverified. Its [compile-time definition][13] must also supply a noncredential sentinel for existing publishable-key gates, or `StudentProvider` and `readSession` skip auth entirely. Never supply this sentinel to a normal build.

Client: substitute `@clerk/tanstack-react-start` at `auth-provider.tsx`, keeping the actual `StudentProvider`, `SessionBoundary`, `useStudent`, query cancellation and keyed remounts. Supply reactive `isLoaded`, `userId` and `sessionId`; cover loading, signed-out, A, sign-out, B and a second A session. Supply only the other hook exports that `login-dialog.tsx` imports; feature tests must not claim these substitutes test login.

Server: substitute the `/server` SDK imports used by `src/start.ts` and `session.server.ts`, including only Clerk’s middleware. Supply request-scoped `auth()` results and `clerkClient().users.getUser()` profiles, including missing/unverified primary email and failures. Keep actual `readSession`, `requireSession`, 401/403 handling, verified-email policy and initiating-session binding. Keep CSRF/no-store middleware, strict RPC validators, owner filtering and D1 writes. Never stub protected server functions or store results and call that end-to-end coverage. [Start documents][5] both endpoint auth and explicit CSRF middleware when `src/start.ts` exists.

Proposed identity transport: the browser fixture installs an opaque context cookie mapped to a fixture principal in the isolated test Worker. The client state must match that principal; an RPC’s `initiatingSessionId` never selects its owner. This is a test harness proposal, not a Clerk API or a token accepted by the normal Worker. No process-global current Student: A/B contexts and delayed requests must remain independent.

One architecture decision remains: approve this isolated test-build/identity-handle design before implementation. Prove request isolation and alias coverage first. Bun-only module mocks are smaller but cannot affect another Worker process. A component harness plus separate server tests is smaller than a full build harness, but loses the required browser-to-RPC-to-D1 checks.

Keep all substitutes under proposed `e2e/fixtures/clerk-mock/`, with a separate test build config/output and loopback-only server. Normal `vite.config.ts` must not import them or select them through environment values. No fake identity headers, runtime toggles or public test-login routes. Deployment must build from the normal config, never reuse test artifacts. Add a normal-build import-graph check excluding mock modules and a contract check that fixture cookies cannot authenticate the normal Worker. Until these gates pass, the mock build is unsafe to deploy.

## Real-auth project only

Retain `e2e/fixtures/clerk-login.ts`: `nextmajor-a+clerk_test@example.com`, `nextmajor-b+clerk_test@example.com`, code `424242`. [Clerk test-email docs][6] confirm no emails in Test mode and require sending the code before verification. Addresses do not create accounts. Keep visible email-code flows and session finalization; do not silently convert failed login into signup. Instance requirements, MFA and session tasks still apply.

Minimum contracts: true UI signup with a fresh disposable test-owned address; existing-account UI login; UI sign-out followed by rejected private access; same-document A-to-B switch with one private read/write and foreign-record rejection. Check signed-in UI plus server access, not dialog closure. Propose test-owned user cleanup in teardown; provision nothing during this research.

[Clerk Playwright setup][7] obtains a Testing Token once. Put it in proposed `e2e/auth-real.setup.ts`, dependency of `auth-real` only, with retries disabled; remove eight repeated hooks. [Playwright dependencies][8] skip dependent tests after setup failure. Only the real-auth invocation receives keys; mocked/public jobs must neither load credentials nor depend on setup.

Call `setupClerkTestingToken` before navigation, navigate to a public Clerk page, await `clerk.loaded`, then use the form. Tokens bypass bot checks, not authentication. [SDK email sign-in][9] skips first factor; storage-state reuse also retains real authentication. Neither is mocking nor a signup test.

Keep development keys outside source: Vite needs its publishable key at build time; Playwright needs runner keys; the Worker needs its server secret binding. Installed testing 2.3.16 defaults `dotenv: true`, loading `.env.local`/`.env` even with explicit keys. Future setup should use authorized process inputs and `dotenv: false`, not alternate credential paths. Cloudflare [local-secret rules][10] distinguish `.dev.vars` from `.env`; treat preview output as sensitive. Keep auth traces off and private artifacts unpublished.

## Migration checklist

1. Split `playwright.config.ts` into independent public/mocked execution and a real-auth config with setup dependency. Report all three separately: feature pass never means real auth pass.
2. Prove the isolated SDK aliases and context handles above. Deny external network at both browser and Worker egress, fail on attempted Clerk contact, and block service workers. Browser routing alone cannot observe server fetches.
3. Move non-auth assertions from all eight suites to mocked features. Preserve A/B filtering, schema tampering, CSRF rejection, no-store on success/errors, stale callbacks before-send/after-response, UI/focus/motion and reload persistence. Keep native Seroval request/error fixtures; HTTP 200 alone does not prove RPC success.
4. Add focused `session.server.ts` integration tests using Bun `mock.module` before imports. Keep verified-primary-email and session-binding policy real; assert SDK options, missing/pending identity and SDK failures. [Bun 1.4.4 docs][11] warn that late mocks retain import side effects and `mock.restore()` does not undo module overrides. Use separate processes for mocked/unmocked groups, explicit fixture resets, and narrowly scoped preload, not a global project mock.
5. Give each run/worker disposable D1 persistence, following `unit/plans-d1.test.ts`; never share the current auth suites’ whole-table deletes with developer data. Use [fixed browser dates][12] only in mocked features, with matching server-date fixtures where needed. Leave real Clerk browser/Worker clocks and timers untouched. Run the four real contracts only after the existing auth-setup blocker is resolved.

Sources checked 2026-12-13 against installed Clerk Start 1.7.29/testing 2.3.16 and declared Bun 1.4.4, Node 24, Playwright 1.65.2, Start 1.170.1, React 19. Current web docs can differ; Bun guidance above uses the version tag. No runtime, auth, database or build checks ran. Last supplied auth run reached zero bodies after a hook failure; exact SDK API status remains unknown.

[1]: https://clerk.com/blog/testing-clerk-nextjs
[2]: https://github.com/clerk/javascript/blob/434a96ebefc550b726b417788b7bae9e41791408/packages/nextjs/src/server/authMiddleware.test.ts
[3]: https://github.com/clerk/javascript/blob/%40clerk%2Ftanstack-react-start%401.7.29/packages/tanstack-react-start/src/server/auth.ts
[4]: https://vite.dev/config/shared-options.html#resolve-alias
[5]: https://tanstack.com/start/latest/docs/framework/react/guide/server-functions
[6]: https://clerk.com/docs/guides/development/testing/test-emails-and-phones
[7]: https://clerk.com/docs/guides/development/testing/playwright/overview
[8]: https://playwright.dev/docs/test-projects#dependencies
[9]: https://clerk.com/docs/guides/development/testing/playwright/test-helpers
[10]: https://developers.cloudflare.com/workers/configuration/secrets/#local-development-with-secrets
[11]: https://github.com/oven-sh/bun/blob/bun-v1.4.4/docs/test/mocks.mdx
[12]: https://playwright.dev/docs/clock
[13]: https://vite.dev/config/shared-options.html#define
