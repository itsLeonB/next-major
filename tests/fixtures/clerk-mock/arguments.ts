import assert from 'node:assert/strict';

export function parseArgs(args: string[]) {
  let suite = 'proof', port = 4397, red = false, publicationCheck = false;
  const playwright: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === '--') continue;
    if (arg === '--red') { red = true; continue; }
    if (arg === '--publication-check') { publicationCheck = true; continue; }
    if (arg === '--suite') { suite = args[++i]!; assert(['proof', 'all', 'public', 'features'].includes(suite)); continue; }
    if (arg === '--port') { port = Number(args[++i]); assert(Number.isInteger(port) && port >= 1024 && port < 65535); continue; }
    if (arg === '--grep' || arg === '--project') { const value = args[++i]; assert(value && !value.startsWith('-')); playwright.push(arg, value); continue; }
    if (arg.startsWith('--grep=') || arg.startsWith('--project=')) { playwright.push(arg); continue; }
    assert(!arg.startsWith('-') && /^[\w./-]+\.(spec|proof)\.ts(?::\d+)?$/.test(arg), `Unsupported test argument: ${arg}`);
    playwright.push(arg);
  }
  assert(!red || suite === 'proof', '--red is proof-only');
  assert(!publicationCheck || (suite === 'proof' && !red && playwright.length === 0), 'Publication checks run alone');
  return { suite, port, red, publicationCheck, playwright };
}
