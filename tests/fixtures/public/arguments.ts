import assert from 'node:assert/strict';

export function parseArgs(args: string[], port = 4398) {
  let publicationCheck = false;
  const playwright: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === '--') continue;
    if (arg === '--publication-check') { publicationCheck = true; continue; }
    if (arg === '--update-snapshots') { playwright.push(arg); continue; }
    if (arg === '--port') { port = Number(args[++i]); assert(Number.isInteger(port) && port >= 1024 && port < 65535); continue; }
    if (arg === '--grep' || arg === '--project') { const value = args[++i]; assert(value && !value.startsWith('-')); playwright.push(arg, value); continue; }
    if (arg.startsWith('--grep=') || arg.startsWith('--project=')) { playwright.push(arg); continue; }
    assert(!arg.startsWith('-') && /^[\w./-]+\.spec\.ts(?::\d+)?$/.test(arg), `Unsupported test argument: ${arg}`);
    playwright.push(arg);
  }
  assert(!publicationCheck || playwright.length === 0, 'Publication checks run alone');
  return { port, publicationCheck, playwright };
}
