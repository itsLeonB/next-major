import { defineConfig, mergeConfig } from 'vite';
import normal from '../../../vite.config.ts';

// Keep normal SDK resolution and plugin chain; keep generated output/cache in this worktree.
export default mergeConfig(normal, defineConfig({
  cacheDir: '.auth-real/vite-cache',
  build: { outDir: '.auth-real/build' },
}));
