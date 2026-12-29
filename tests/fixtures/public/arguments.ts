import assert from 'node:assert/strict';
import { resolve } from 'node:path';

export function needsFeaturePublication(files: string[]) {
  const lifecycle = resolve('tests/plan-lifecycle-auth.spec.ts');
  // Playwright file filters are case-insensitive regexes against absolute paths, not literal suffixes.
  return (
    !files.length ||
    files.some((file) => {
      const filter = new RegExp(file, 'i');
      return filter.test(lifecycle) || filter.test(lifecycle.replaceAll('\\', '/'));
    })
  );
}

export function parseArgs(args: string[], port = 4398) {
  const playwright: string[] = [];
  const files: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === '--') continue;
    if (arg === '--port') {
      port = Number(args[++i]);
      assert(Number.isInteger(port) && port >= 1024 && port < 65535);
      continue;
    }
    if (arg === '--shard' || arg.startsWith('--shard=')) {
      const value = arg === '--shard' ? args[++i] : arg.slice('--shard='.length);
      const match = value?.match(/^([1-9]\d*)\/([1-9]\d*)$/);
      assert(
        match &&
          Number.isSafeInteger(Number(match[1])) &&
          Number.isSafeInteger(Number(match[2])) &&
          Number(match[1]) <= Number(match[2]),
        `Invalid shard: ${value}`,
      );
      playwright.push(`--shard=${value}`);
      continue;
    }
    if (arg === '--grep' || arg === '--project') {
      const value = args[++i];
      assert(value && !value.startsWith('-'));
      playwright.push(arg, value);
      continue;
    }
    if (arg.startsWith('--grep=') || arg.startsWith('--project=')) {
      playwright.push(arg);
      continue;
    }
    assert(
      !arg.startsWith('-') && /^[\w./-]+\.spec\.ts(?::\d+)?$/.test(arg),
      `Unsupported test argument: ${arg}`,
    );
    files.push(arg.replace(/:\d+$/, ''));
    playwright.push(arg);
  }
  return { port, files, playwright };
}
