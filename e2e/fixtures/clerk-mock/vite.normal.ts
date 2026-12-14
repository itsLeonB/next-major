import { defineConfig, mergeConfig } from 'vite';
import normal from '../../../vite.config.ts';
import { graph } from './graph.ts';

// Use the unchanged production plugin chain, with no credentials or root output.
export default mergeConfig(normal, defineConfig({
  envDir: false, cacheDir: '.clerk-mock-proof/cache',
  define: { 'import.meta.env.VITE_CLERK_PUBLISHABLE_KEY': '""' },
  build: { outDir: '.clerk-mock-proof/normal' },
  plugins: [graph('normal')],
}));
