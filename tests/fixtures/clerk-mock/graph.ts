import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

export function assertNormalGraph(ids: string[]) {
  if (ids.some(id => id.replaceAll('\\', '/').includes('/tests/fixtures/clerk-mock/'))) throw new Error('Mock in normal graph');
}
export function assertMockOutput(outDir: string) {
  const output = resolve(outDir), allowed = resolve('.clerk-mock-proof/mock');
  if (output !== allowed && !output.startsWith(allowed + '/')) throw new Error('Mock output must stay in the test-only directory');
}
export function graph(label: 'normal' | 'mock'): Plugin {
  return {
    name: 'clerk-proof-graph', enforce: 'post',
    configResolved(config) {
      if (label === 'mock') assertMockOutput(config.build.outDir);
    },
    writeBundle: { order: 'post', handler() {
      // Proof builds must not become Wrangler's next default deployment.
      rmSync('.wrangler/deploy/config.json', { force: true });
    } },
    generateBundle(_, bundle) {
      if (label === 'mock') delete bundle['wrangler.json'];
      const ids = [...this.getModuleIds()];
      if (label === 'normal') assertNormalGraph(ids);
      const directory = `.clerk-mock-proof/${label}`;
      mkdirSync(directory, { recursive: true });
      writeFileSync(`${directory}/${this.environment.name}-graph.json`, JSON.stringify(ids));
    },
  };
}
