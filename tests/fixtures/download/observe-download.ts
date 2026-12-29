import assert from 'node:assert/strict';
import type { Plugin } from 'vite';

export function observeDownload(source: string, observer: string) {
  const start = 'onClick={async (event) => {',
    end = '\n        }}\n      >\n        {children}\n      </Button>';
  assert.equal(source.split(start).length, 2, 'Expected one private download callback');
  assert.equal(source.split(end).length, 2, 'Expected one private download callback end');
  return (
    `import { beginDownloadCallback, finishDownloadCallback } from ${JSON.stringify(observer)};\n` +
    source
      .replace(start, start + '\n    const fixtureCallback = beginDownloadCallback();\n    try {')
      .replace(end, '    } finally { finishDownloadCallback(fixtureCallback); }\n' + end)
  );
}

// Observe the real callback only in test builds; do not replace its body or native reads.
export function observeDownloadPlugin(): Plugin {
  return {
    name: 'fixture-download-callback',
    enforce: 'pre',
    transform(source, id) {
      if (
        id !==
        new URL('../../../src/features/downloads/private-download.tsx', import.meta.url).pathname
      )
        return;
      return {
        code: observeDownload(source, new URL('./callback-observer.ts', import.meta.url).pathname),
        map: null,
      };
    },
  };
}
