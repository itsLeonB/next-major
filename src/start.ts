import { clerkMiddleware } from '@clerk/tanstack-react-start/server';
import { createCsrfMiddleware, createMiddleware, createStart } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';

const privateResponses = createMiddleware().server(async ({ next }) => {
  // The shell can contain a session on every route, including the public Catalog.
  setResponseHeader('Cache-Control', 'private, no-store');
  const result = await next();
  result.response.headers.set('Cache-Control', 'private, no-store');
  return result;
});
export const startInstance = createStart(() => ({
  requestMiddleware: [
    privateResponses,
    createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === 'serverFn' }),
    ...(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY
      ? [clerkMiddleware(({ url }) => ({ authorizedParties: [url.origin] }))]
      : []),
  ],
}));
