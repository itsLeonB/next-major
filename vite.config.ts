import { routeFileIgnorePattern } from './scripts/route-files.ts';
import { defineConfig } from 'vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
  build: { outDir: '.output' },
  plugins: [
    cloudflare({ viteEnvironment: { name: 'ssr' } }),
    tanstackStart({ router: { routeFileIgnorePattern }, importProtection: { behavior: 'error' } }),
    react(),
    tailwindcss(),
  ],
});
