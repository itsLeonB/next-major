import { defineConfig, mergeConfig } from 'vite';
import normal from '../../../vite.config.ts';
import { observeDownloadPlugin } from '../download/observe-download.ts';

// Refuse to write mock output (including Wrangler deploy metadata) in a checkout.
if (process.env.NEXTMAJOR_FIXTURE_SOCKET !== process.cwd() + '/control.sock')
  throw Error('Mock build requires the isolated fixture runner');

export default mergeConfig(
  normal,
  defineConfig({
    envDir: false,
    resolve: {
      alias: {
        '../../db/calendar.server': new URL('./calendar.server.ts', import.meta.url).pathname,
        '@clerk/tanstack-react-start/server': new URL('./server.ts', import.meta.url).pathname,
        '@clerk/tanstack-react-start': new URL('./client.tsx', import.meta.url).pathname,
      },
    },
    define: { 'import.meta.env.VITE_CLERK_PUBLISHABLE_KEY': '"mock-not-a-key"' },
    plugins: [
      observeDownloadPlugin(),
      {
        name: 'check-mock-resolution',
        generateBundle() {
          if (!['client', 'ssr'].includes(this.environment.name)) return;
          const ids = [...this.getModuleIds()];
          const mock = this.environment.name === 'client' ? 'client.tsx' : 'server.ts';
          if (
            ids.some((id) => id.includes('/@clerk/')) ||
            !ids.some((id) => id.endsWith('/tests/fixtures/clerk-mock/' + mock))
          ) {
            throw Error('Expected only mock Clerk in the ' + this.environment.name + ' build');
          }
        },
      },
    ],
  }),
);
