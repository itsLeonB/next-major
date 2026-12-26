# Run the app with development login

## Prepare local data

- Run from the checkout root; initialize local D1 before starting the app:

```sh
bun install --frozen-lockfile
bun run db:setup
bun run dev
```

## Configure Clerk login

- Use an existing Clerk development instance with development keys only; leave production settings unchanged.
- In the [Clerk Dashboard](https://dashboard.clerk.com/~/user-authentication/user-and-authentication), require email addresses, sign-up email-code verification, and email-code sign-in.
- Disable passwords, email links, phone login, and social providers; require no extra sign-up fields.
- Set `VITE_CLERK_PUBLISHABLE_KEY` in `.env.local` for the browser; set `CLERK_SECRET_KEY` in `.dev.vars` for the local Worker.
- Never prefix a secret with `VITE_`; keep credential files out of Git.
- Restart development after key changes; rebuild before previewing a changed publishable key.
- Without keys, browse the public Catalog; private Planner access requires Clerk login and a verified email address.

## Test real sign-in

- Enable [Clerk Test mode](https://clerk.com/docs/guides/development/testing/test-emails-and-phones#set-up-test-mode) on the development instance.
- Supply both development keys as process variables or in the root `.env`; process variables take precedence.
- Do not rely on `.env.local` or `.dev.vars` for this suite; missing development keys stop the run.
- Run from the checkout root:

```sh
bun run test:auth-real
```

- The suite creates disposable Clerk users and removes them; it uses a temporary build and local D1.
- Test-mode codes do not prove email delivery; check deployed login and private data access separately before release.
