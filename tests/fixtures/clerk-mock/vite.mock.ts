import { routeFileIgnorePattern } from '../../../scripts/route-files.ts';
import { defineConfig } from 'vite';
import { cloudflare } from '@cloudflare/vite-plugin';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { graph } from './graph.ts';
import { observeDownloadPlugin } from '../download/observe-download.ts';

export default defineConfig({
  envDir: false, cacheDir: '.clerk-mock-proof/cache',
  resolve: { alias: [
    { find: /^@clerk\/tanstack-react-start$/, replacement: new URL('./client.tsx', import.meta.url).pathname },
    { find: /^@clerk\/tanstack-react-start\/server$/, replacement: new URL('./server.ts', import.meta.url).pathname },
    { find: '@', replacement: new URL('../../../src', import.meta.url).pathname },
  ] },
  define: { 'import.meta.env.VITE_CLERK_PUBLISHABLE_KEY': '"proof-not-a-key"' },
  build: { outDir: '.clerk-mock-proof/mock' },
  plugins: [observeDownloadPlugin(), cloudflare({ configPath: 'tests/fixtures/clerk-mock/wrangler.jsonc', viteEnvironment: { name: 'ssr' } }), tanstackStart({ router: { routeFileIgnorePattern }, importProtection: { behavior: 'error' } }), react(), tailwindcss(), graph('mock')],
});
