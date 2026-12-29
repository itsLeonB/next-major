import { defineConfig, mergeConfig } from 'vite';
import normal from '../../../vite.config.ts';

export default mergeConfig(
  normal,
  defineConfig({
    envDir: false,
    plugins: [
      {
        name: 'check-clerk-resolution',
        generateBundle() {
          if (!['client', 'ssr'].includes(this.environment.name)) return;
          const ids = [...this.getModuleIds()];
          if (
            ids.some((id) => id.includes('/tests/fixtures/')) ||
            !ids.some((id) => id.includes('@clerk/tanstack-react-start/'))
          ) {
            throw Error('Expected real Clerk in the ' + this.environment.name + ' build');
          }
        },
      },
    ],
  }),
);
