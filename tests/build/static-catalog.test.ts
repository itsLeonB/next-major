import { expect, test } from 'bun:test';
import {
  cp,
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, parse as parsePath, resolve } from 'node:path';
import { parse } from 'yaml';
import { buildCatalog } from '../../scripts/build-catalog';
import { roundSchedule } from '../../src/features/calendar/calendar-model';
import { calendarICS } from '../../src/features/calendar/calendar-download';
import type { ApplicationRound } from '../../src/features/catalog/yaml-source';

const provider = {
  name: 'Foreign, Commonwealth & Development Office',
  website: 'https://www.gov.uk/government/organisations/foreign-commonwealth-development-office',
  country: 'uk',
  verification: {
    status: 'confirmed',
    sourceUrls: ['https://www.chevening.org/scholarship/indonesia/'],
    officialSourceUrls: ['https://www.chevening.org/scholarship/indonesia/'],
  },
};
const opportunity = {
  name: 'Chevening Scholarship',
  primaryProvider: 'fcdo',
  destinations: ['uk'],
  description: 'A fully funded one-year master’s degree in the UK.',
  website: 'https://www.chevening.org/scholarships/',
  levels: ['S2'],
  funding: 'Full funding',
  applicationMethod: 'separate-application',
  verification: {
    status: 'confirmed',
    sourceUrls: ['https://www.chevening.org/scholarships/'],
    officialSourceUrls: ['https://www.chevening.org/scholarships/'],
  },
};

async function fixture(run: (source: string, output: string) => Promise<void>) {
  const root = await mkdtemp(join(tmpdir(), 'nextmajor-yaml-'));
  const source = join(root, 'source');
  await mkdir(join(source, 'providers'), { recursive: true });
  await mkdir(join(source, 'scholarships/chevening'), { recursive: true });
  await writeFile(join(source, 'providers/fcdo.yaml'), JSON.stringify(provider));
  await writeFile(
    join(source, 'scholarships/chevening/opportunity.yaml'),
    JSON.stringify(opportunity),
  );
  try {
    await run(source, join(root, 'published'));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
function reviewFixture(run: (root: string, output: string, source: string) => Promise<void>) {
  return fixture(async (source, output) => {
    const root = join(source, '..');
    const catalog = join(root, 'assets/catalog');
    await mkdir(join(root, 'assets'));
    await rename(source, catalog);
    await writeFile(
      join(root, 'assets/countries.json'),
      JSON.stringify({ uk: { en: 'United Kingdom' } }),
    );
    await writeFile(join(root, 'assets/logos_embedded.json'), '{}');
    await git(root, 'init', '-q');
    await run(root, output, catalog);
  });
}
async function build(source: string, output: string) {
  const process = Bun.spawn(['bun', resolve('scripts/build-catalog.ts'), source, output], {
    stdout: 'pipe',
    stderr: 'pipe',
  });
  return { code: await process.exited, stderr: await new Response(process.stderr).text() };
}
async function git(cwd: string, ...args: string[]) {
  const child = Bun.spawn(['git', ...args], { cwd, stdout: 'pipe', stderr: 'pipe' });
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  if (code) throw new Error(stderr);
  return stdout.trim();
}
async function commit(cwd: string, message: string) {
  await git(cwd, 'add', '.');
  await git(
    cwd,
    '-c',
    'user.name=Catalog Test',
    '-c',
    'user.email=catalog@example.test',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-m',
    message,
  );
  return git(cwd, 'rev-parse', 'HEAD');
}
async function review(
  cwd: string,
  base: string,
  head: string,
  output: string,
  env: Record<string, string> = {},
) {
  const child = Bun.spawn(
    ['bun', '--no-env-file', resolve('scripts/review-catalog.ts'), base, head, output],
    {
      cwd,
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        PR_TITLE: 'Spelling only',
        PR_BODY: 'No funding, identity, Route or Milestone changes. No additions or removals.',
        ...env,
      },
      stdout: 'pipe',
      stderr: 'pipe',
    },
  );
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { code, stdout, stderr };
}

async function expectSourceListings(
  source: string,
  entries: { id: string; card: { catalogSummary: { kind: string } } }[],
) {
  const expected: string[] = [];
  for await (const file of new Bun.Glob('providers/*.{yaml,yml}').scan(source)) {
    const record = parse(await readFile(join(source, file), 'utf8'));
    if (Object.hasOwn(record, 'university')) expected.push('university:' + parsePath(file).name);
  }
  for (const kind of ['admission', 'scholarship']) {
    for await (const file of new Bun.Glob(kind + 's/*/opportunity.{yaml,yml}').scan(source)) {
      expected.push(kind + ':' + file.split('/')[1]);
    }
  }
  expect(entries.map(({ id, card }) => card.catalogSummary.kind + ':' + id).sort()).toEqual(
    expected.sort(),
  );
}

test('the deployed Catalog covers each reconciled identity once and only contains matched public assets', () =>
  fixture(async (_, output) => {
    expect((await build('assets/catalog', output)).code).toBe(0);
    const index = await Bun.file(join(output, 'v2/discovery.json')).json();
    const ids = new Set(index.entries.map((entry: { id: string }) => entry.id));
    expect(ids.size).toBe(index.entries.length);
    await expectSourceListings('assets/catalog', index.entries);
    for (const report of ['universities', 'scholarships']) {
      const { mappings } = await Bun.file(
        'docs/research/catalog-archive/reports/' + report + '.json',
      ).json();
      for (const { target } of mappings) expect(ids.has(target)).toBe(true);
    }
    expect(await readdir(output)).toEqual(['v2']);
    expect((await readdir(join(output, 'v2'))).sort()).toEqual(
      [index.version, 'discovery.json'].sort(),
    );
    const programFiles = await Array.fromAsync(
      new Bun.Glob('programs/*.{yaml,yml}').scan('assets/catalog'),
    );
    const release = join(output, 'v2', index.version);
    expect(await readdir(release)).toHaveLength(ids.size + (programFiles.length ? 1 : 0));
    const privateData =
      /"(studentId|initiatingSessionId|notes|targetDate|tasks|plans|awards|history|research|unexplainedLoss)":|pdf-csc-feb|manual-private/;
    expect(JSON.stringify(index)).not.toMatch(privateData);
    if (programFiles.length)
      expect(await readdir(join(release, 'programs'))).toHaveLength(programFiles.length);
    for (const file of programFiles) {
      const id = parsePath(file).name;
      expect(ids.has(id)).toBe(false);
      const bytes = await readFile(join(release, 'programs', id + '.json'), 'utf8');
      expect(bytes).not.toMatch(privateData);
      expect(JSON.parse(bytes)).toMatchObject({
        schemaVersion: index.schemaVersion,
        version: index.version,
        program: { id },
      });
    }
    for (const { id, detailPath, card } of index.entries) {
      expect(card.catalog).toBeUndefined();
      expect(detailPath).toBe('/assets/catalog/v2/' + index.version + '/' + id + '.json');
      const bytes = await readFile(join(output, 'v2', index.version, id + '.json'), 'utf8');
      expect(bytes).not.toMatch(privateData);
      expect(JSON.parse(bytes)).toMatchObject({
        schemaVersion: index.schemaVersion,
        version: index.version,
        card: { id, name: card.name },
      });
    }
  }));

test('KAIST Data Science links supported awards and retains failed and disputed screenings', () =>
  fixture(async (_, output) => {
    await buildCatalog('assets/catalog', output);
    const { version } = await Bun.file(join(output, 'v2/discovery.json')).json();
    const detail = (id: string) => Bun.file(join(output, 'v2', version, id + '.json')).json();
    const { program } = await detail('programs/kaist-msc-data-science');
    expect(program.universities).toMatchObject([{ id: 'uni-kaist' }]);
    expect(program.scholarships).toMatchObject([
      { id: 'gks' },
      { id: 'kaist-global-presidential-scholarship' },
    ]);
    const kgps = (await detail('kaist-global-presidential-scholarship')).card;
    expect(kgps.levels).toEqual(['S2']);
    expect(kgps.catalog.eligibleFields).toEqual(['All departments except GDI-GTIP']);
    expect(kgps.catalog.degreePrograms).toEqual(['kaist-msc-data-science']);
    expect(kgps.catalogSummary.hasRounds).toBeUndefined();
    expect((await detail('kaist-undergraduate')).card.levels).toEqual(['S1']);
    expect((await detail('adb-jsp')).card.catalog.sharedFindings.noDeparture).toMatchObject({
      confidence: 'confirmed',
      result: 'fail',
      terms: 'mandatory',
      sources: [
        {
          url: 'https://www.adb.org/work-with-us/careers/japan-scholarship-program/faq',
          checkedAt: '2026-11-16',
        },
      ],
    });
    const daad = (await detail('daad-all-disciplines')).card;
    expect(daad.catalog.studyOptions[0].findings.nationality.confidence).toBe('conflicting');
    expect(daad.catalogSummary.studyOptions[0].confidence.nationality).toBeUndefined();
  }));

test('a misplaced YAML record blocks replacement of both discovery and detail assets', () =>
  fixture(async (source, output) => {
    expect((await build(source, output)).code).toBe(0);
    const index = join(output, 'v2/discovery.json');
    const before = await readFile(index, 'utf8');
    const detail = join(output, 'v2', JSON.parse(before).version, 'chevening.json');
    const original = await readFile(detail, 'utf8');
    await writeFile(
      join(source, 'providers/fcdo.yaml'),
      JSON.stringify({ ...provider, name: 'Changed' }),
    );
    await writeFile(join(source, 'misplaced.yaml'), 'private: not a Catalog record');
    expect((await build(source, output)).code).not.toBe(0);
    expect(await readFile(index, 'utf8')).toBe(before);
    expect(await readFile(detail, 'utf8')).toBe(original);

    await rm(join(source, 'misplaced.yaml'));
    await buildCatalog(source, output);
    const corrected = JSON.parse(await readFile(index, 'utf8'));
    expect(corrected.version).not.toBe(JSON.parse(before).version);
    expect(corrected.entries[0].card.provider).toBe('Changed');
    expect(await Bun.file(detail).exists()).toBe(false);
    await rename(join(source, 'scholarships/chevening'), join(source, 'scholarships/replacement'));
    await buildCatalog(source, output);
    const retired = JSON.parse(await readFile(index, 'utf8'));
    expect(retired.entries.map((entry: { id: string }) => entry.id)).toEqual(['replacement']);
    expect(await Bun.file(join(output, 'v2', corrected.version, 'chevening.json')).exists()).toBe(
      false,
    );
  }));

test('reviews exact committed Catalog revisions, not misleading PR prose or the working tree', () =>
  reviewFixture(async (root, output) => {
    const base = await commit(root, 'Known base');
    const path = join(root, 'assets/catalog/scholarships/chevening/opportunity.yaml');
    await writeFile(path, JSON.stringify({ ...opportunity, funding: 'Tuition only' }));
    const head = await commit(root, 'Only fix spelling; no funding change');
    await writeFile(path, 'invalid uncommitted Catalog');
    const result = await review(root, base, head, output);
    expect(result).toMatchObject({ code: 0, stderr: '' });
    const report = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
    expect(report).toMatchObject({
      base,
      head,
      validation: { base: { valid: true }, head: { valid: true } },
    });
    expect(report.modifications).toHaveLength(1);
    expect(report.modifications[0].fields).toContainEqual({
      path: '/funding',
      before: { present: true, value: 'Full funding', evidence: opportunity.verification },
      after: { present: true, value: 'Tuition only', evidence: opportunity.verification },
    });
    const raw = await readFile(join(output, 'raw.diff'), 'utf8');
    expect(raw).toContain('Tuition only');
    expect(raw).toContain('Full funding');
    expect(raw).not.toContain('invalid uncommitted');
    expect(raw.trim()).toBe(
      await git(
        root,
        'diff',
        '--binary',
        '--full-index',
        '--no-ext-diff',
        '--no-textconv',
        '--find-renames',
        '-l0',
        base,
        head,
        '--',
        'assets/catalog',
        ':(exclude)assets/catalog/generated',
      ),
    );
  }));

test('reads byte-framed blobs with constant Git child counts per snapshot', () =>
  reviewFixture(async (root, output, source) => {
    const bin = join(root, 'bin');
    const log = join(root, 'git.log');
    await mkdir(bin);
    await writeFile(
      join(bin, 'git'),
      '#!/bin/sh\nprintf "%s\\n" "$*" >> "$GIT_LOG"\nexec "$REAL_GIT" "$@"\n',
      { mode: 0o755 },
    );
    const env = { PATH: bin + ':' + process.env.PATH, REAL_GIT: Bun.which('git')!, GIT_LOG: log };
    await writeFile(
      join(root, 'assets/countries.json'),
      '\uFEFF' + JSON.stringify({ uk: { en: '英国' } }),
    );
    const base = await commit(root, 'Small snapshot');
    expect(await review(root, base, base, output, env)).toMatchObject({ code: 0, stderr: '' });
    const small = (await readFile(log, 'utf8')).trim().split('\n');
    const emptyReport = {
      schemaVersion: 1,
      base,
      head: base,
      rawDiff: 'raw.diff',
      validation: { base: { valid: true, errors: [] }, head: { valid: true, errors: [] } },
      additions: [],
      removals: [],
      identityChanges: [],
      conflicts: [],
      verificationOnly: [],
      modifications: [],
    };
    expect(await readFile(join(output, 'report.json'), 'utf8')).toBe(
      JSON.stringify(emptyReport, null, 2) + '\n',
    );
    expect(await readFile(join(output, 'raw.diff'), 'utf8')).toBe('');
    expect(await readFile(join(output, 'report.md'), 'utf8')).toBe(
      `# Catalog review\n\nBase: \`${base}\`\n\nHead: \`${base}\`\n\n[Raw diff](raw.diff) · [Full report](report.json)\n\n` +
        'Validation: PASS\n\n## base validation\n\nPASS\n\n## head validation\n\nPASS\n\n' +
        '## additions (0)\n\n## removals (0)\n\n## identityChanges (0)\n\n## conflicts (0)\n\n## verificationOnly (0)\n\n## modifications (0)\n\n',
    );

    // Non-record blobs precede the YAML records, including invalid UTF-8 and embedded framing-like bytes.
    await writeFile(
      join(source, '00 binary\t日本\n.txt'),
      Buffer.from([0, 255, 10, 49, 32, 98, 108, 111, 98, 32, 48, 10]),
    );
    await writeFile(join(source, '01 empty.txt'), '');
    for (let i = 0; i < 8; i++)
      await writeFile(join(source, `02 notes ${i}.txt`), 'さくら 🌸\nsecond line\n');
    const name = 'さくら大学 🌸\nSecond line';
    await writeFile(
      join(source, 'providers/fcdo.yaml'),
      JSON.stringify({ ...provider, name }, null, 2) + '\n',
    );
    const head = await commit(root, 'Larger snapshot with byte framing cases');
    await writeFile(log, '');
    expect(await review(root, base, head, output, env)).toMatchObject({ code: 0, stderr: '' });
    const large = (await readFile(log, 'utf8')).trim().split('\n');
    for (const commands of [small, large]) {
      expect(commands).toHaveLength(8);
      expect(commands.filter((command) => command === 'cat-file --batch')).toHaveLength(2);
      expect(commands.filter((command) => command.startsWith('ls-tree '))).toHaveLength(2);
      expect(commands.some((command) => command.startsWith('show '))).toBe(false);
    }
    const report = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
    expect(report).toEqual({
      ...emptyReport,
      head,
      modifications: [
        {
          beforePath: 'assets/catalog/providers/fcdo.yaml',
          afterPath: 'assets/catalog/providers/fcdo.yaml',
          before: provider,
          after: { ...provider, name },
          fields: [
            {
              path: '/name',
              before: { present: true, value: provider.name, evidence: provider.verification },
              after: { present: true, value: name, evidence: provider.verification },
            },
          ],
        },
      ],
    });
  }));

for (const [name, response, message] of [
  ['nonzero exit', 'echo batch-failed >&2; exit 7', 'git cat-file failed: batch-failed'],
  ['missing object', 'printf "%s missing\\n" "$FIRST_BLOB"', 'Invalid git cat-file response'],
  ['wrong object ID', 'printf "0 blob 0\\n\\n"', 'Invalid git cat-file response'],
  [
    'high-bit header',
    'read first; printf "%s \\342\\354\\357\\342 %s\\n" "$FIRST_BLOB" "$FIRST_SIZE"; "$REAL_GIT" cat-file blob "$FIRST_BLOB"; printf "\\n"; "$REAL_GIT" "$@"',
    'Invalid git cat-file response',
  ],
  ['trailing bytes', '"$REAL_GIT" "$@"; printf extra', 'Unexpected trailing git cat-file output'],
  [
    'truncated body',
    'printf "%s blob 10\\nshort\\n" "$FIRST_BLOB"',
    'Invalid git cat-file response',
  ],
  ['wrong delimiter', 'printf "%s blob 1\\nx!" "$FIRST_BLOB"', 'Invalid git cat-file response'],
] as const)
  test(`rejects a batch read with ${name}`, () =>
    reviewFixture(async (root, output) => {
      const base = await commit(root, 'Valid snapshot');
      const bin = join(root, 'bin');
      await mkdir(bin);
      await writeFile(
        join(bin, 'git'),
        `#!/bin/sh\nif [ "$1" = cat-file ]; then\n${response}\nexit 0\nfi\nexec "$REAL_GIT" "$@"\n`,
        { mode: 0o755 },
      );
      const result = await review(root, base, base, output, {
        PATH: bin + ':' + process.env.PATH,
        REAL_GIT: Bun.which('git')!,
        FIRST_BLOB: await git(root, 'rev-parse', `${base}:assets/catalog/providers/fcdo.yaml`),
        FIRST_SIZE: String(Buffer.byteLength(JSON.stringify(provider))),
      });
      expect(result.code).not.toBe(0);
      expect(result.stderr).toContain(message);
      expect(await Bun.file(join(output, 'report.json')).exists()).toBe(false);
    }));

test('stops and reaps a still-writing batch child after a framing error', () =>
  reviewFixture(async (root, output) => {
    const base = await commit(root, 'Valid snapshot');
    const bin = join(root, 'bin');
    const pidFile = join(root, 'batch.pid');
    await mkdir(bin);
    const producer = join(bin, 'producer.ts');
    await writeFile(
      producer,
      `
await Bun.write(${JSON.stringify(pidFile)}, String(process.pid));
await Bun.stdout.write('invalid header\\n');
setTimeout(() => process.exit(7), 2000);
for (;;) await Bun.stdout.write(new Uint8Array(65536));
`,
    );
    await writeFile(
      join(bin, 'git'),
      `#!/bin/sh\nif [ "$1" = cat-file ]; then exec "${process.execPath}" "${producer}"; fi\nexec "$REAL_GIT" "$@"\n`,
      { mode: 0o755 },
    );
    const result = await review(root, base, base, output, {
      PATH: bin + ':' + process.env.PATH,
      REAL_GIT: Bun.which('git')!,
    });
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain('Invalid git cat-file response');
    const pid = Number(await readFile(pidFile, 'utf8'));
    expect(() => process.kill(pid, 0)).toThrow();
  }));

test('rejects invalid UTF-8 filenames before colliding paths can be written', () =>
  reviewFixture(async (root, output, source) => {
    for (const byte of [0xfe, 0xff]) {
      await writeFile(
        Buffer.concat([Buffer.from(source + '/notes-'), Buffer.from([byte]), Buffer.from('.txt')]),
        'notes',
      );
    }
    const base = await commit(root, 'Distinct non-UTF-8 paths');
    const result = await review(root, base, base, output);
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain('encoded data');
    expect(await Bun.file(join(output, 'report.json')).exists()).toBe(false);
  }));

// Good test: regression lock for the generated-path UTF-8 failure fixed in 1420a56.
test('ignores generated files before decoding invalid UTF-8 filenames', () =>
  reviewFixture(async (root, output, source) => {
    await mkdir(join(source, 'generated'));
    for (const byte of [0xfe, 0xff]) {
      await writeFile(
        Buffer.concat([
          Buffer.from(source + '/generated/notes-'),
          Buffer.from([byte]),
          Buffer.from('.txt'),
        ]),
        'ignored',
      );
    }
    const base = await commit(root, 'Excluded generated paths');
    expect(await review(root, base, base, output)).toMatchObject({ code: 0, stderr: '' });
    const report = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
    expect(report.validation).toMatchObject({ base: { valid: true }, head: { valid: true } });
  }));

test(
  'writes each streamed blob before reading the rest and drains stderr concurrently',
  () =>
    reviewFixture(async (root, output, source) => {
      await writeFile(join(source, '00-streamed.txt'), 'x'.repeat(256 * 1024));
      const base = await commit(root, 'Bounded streaming snapshot');
      const bin = join(root, 'bin');
      const scratch = join(root, 'scratch');
      await mkdir(bin);
      await mkdir(scratch);
      const proxy = join(bin, 'batch.ts');
      await writeFile(
        proxy,
        `
const input = await Bun.stdin.text();
const [first, ...rest] = input.trimEnd().split('\\n');
await Bun.stderr.write('e'.repeat(256 * 1024));
const blob = Bun.spawn([process.env.REAL_GIT!, 'cat-file', 'blob', first!], { stdout: 'pipe' });
const raw = await new Response(blob.stdout).arrayBuffer();
await blob.exited;
await Bun.stdout.write(first + ' blob ' + raw.byteLength + '\\n');
await Bun.stdout.write(raw);
await Bun.stdout.write('\\n');
let written = false;
for (let i = 0; i < 200; i++) {
  for await (const path of new Bun.Glob('nextmajor-review-*/*/assets/catalog/00-streamed.txt').scan(process.env.TMPDIR!)) {
    if (Bun.file(process.env.TMPDIR + '/' + path).size === raw.byteLength) written = true;
  }
  if (written) break;
  await Bun.sleep(10);
}
if (!written) throw new Error('reader buffered the snapshot instead of writing the first blob');
const child = Bun.spawn([process.env.REAL_GIT!, 'cat-file', '--batch'], {
  stdin: new Blob([rest.join('\\n') + '\\n']), stdout: 'inherit', stderr: 'inherit',
});
process.exitCode = await child.exited;
`,
      );
      await writeFile(
        join(bin, 'git'),
        `#!/bin/sh\nif [ "$1" = cat-file ]; then exec "${process.execPath}" "${proxy}"; fi\nexec "$REAL_GIT" "$@"\n`,
        { mode: 0o755 },
      );
      expect(
        await review(root, base, base, output, {
          PATH: bin + ':' + process.env.PATH,
          REAL_GIT: Bun.which('git')!,
          TMPDIR: scratch,
        }),
      ).toMatchObject({ code: 0, stderr: '' });
    }),
  10000,
);

test('validates new logo registry entries and country support at each pinned revision', () =>
  reviewFixture(async (root, output, source) => {
    const base = await commit(root, 'Base support');
    const logo = { data_uri: 'data:image/png;base64,aGVsbG8=' };
    await writeFile(
      join(root, 'assets/logos_embedded.json'),
      JSON.stringify({ 'proposal-only.png': logo }),
    );
    await writeFile(
      join(root, 'assets/countries.json'),
      JSON.stringify({ 'proposal-only': { en: 'Proposal country' } }),
    );
    await writeFile(
      join(source, 'providers/fcdo.yaml'),
      JSON.stringify({ ...provider, country: 'proposal-only', logo: 'proposal-only.png' }),
    );
    await writeFile(
      join(source, 'scholarships/chevening/opportunity.yaml'),
      JSON.stringify({
        ...opportunity,
        destinations: ['proposal-only'],
        logo: 'proposal-only.png',
      }),
    );
    await mkdir(join(root, 'scripts'));
    await writeFile(
      join(root, 'scripts/build-catalog.ts'),
      'throw new Error("untrusted code ran")',
    );
    const head = await commit(root, 'Add new support and use it');
    // Neither the working tree nor proposal code may supply validation data or logic.
    await writeFile(join(root, 'assets/countries.json'), '{}');
    await writeFile(join(root, 'assets/logos_embedded.json'), '{}');
    expect(await review(root, base, head, output)).toMatchObject({ code: 0, stderr: '' });
    const report = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
    expect(report.validation).toMatchObject({ base: { valid: true }, head: { valid: true } });
    const raw = await readFile(join(output, 'raw.diff'), 'utf8');
    expect(raw).toContain('diff --git a/assets/countries.json');
    expect(raw).toContain('diff --git a/assets/logos_embedded.json');
    expect(raw).toContain('data:image/png;base64,aGVsbG8=');
    expect(raw).not.toContain('untrusted code ran');
  }));

for (const [reason, defaults, error] of [
  [
    'HTTP source',
    { teachingLanguages: ['English'], teachingLanguageSources: ['http://example.org/languages'] },
    'Expected a public HTTPS URL',
  ],
  [
    'source credentials',
    {
      teachingLanguages: ['English'],
      teachingLanguageSources: ['https://user:password@example.org/languages'],
    },
    'Expected a public HTTPS URL',
  ],
  ['blank language', { teachingLanguages: ['   '] }, 'Too small'],
  ['non-string language', { teachingLanguages: [42] }, 'expected string'],
] satisfies [string, object, string][])
  test(`rejects country teaching-language defaults with ${reason} in review and publication`, () =>
    reviewFixture(async (root, output, source) => {
      const base = await commit(root, 'Valid support');
      const countries = { uk: { en: 'United Kingdom', ...defaults } };
      await writeFile(join(root, 'assets/countries.json'), JSON.stringify(countries));
      const head = await commit(root, 'Invalid country teaching-language defaults');
      await expect(
        buildCatalog(source, join(root, 'publication'), {
          countries: countries as NonNullable<Parameters<typeof buildCatalog>[2]>['countries'],
          logos: {},
        }),
      ).rejects.toThrow(error);
      expect((await review(root, base, head, output)).code).toBe(1);
      const report = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
      expect(report.validation).toMatchObject({ base: { valid: true }, head: { valid: false } });
      expect(report.validation.head.errors.join('\n')).toContain(error);
    }));

test('accepts optional country teaching-language defaults in review', () =>
  reviewFixture(async (root, output) => {
    const base = await commit(root, 'Name-only country support');
    await writeFile(
      join(root, 'assets/countries.json'),
      JSON.stringify({
        uk: {
          en: 'United Kingdom',
          teachingLanguages: ['English'],
          teachingLanguageSources: ['https://example.org/languages'],
        },
        empty: { en: 'Empty defaults', teachingLanguages: [], teachingLanguageSources: [] },
      }),
    );
    const head = await commit(root, 'Add country teaching-language defaults');
    expect(await review(root, base, head, output)).toMatchObject({ code: 0, stderr: '' });
    const report = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
    expect(report.validation).toMatchObject({ base: { valid: true }, head: { valid: true } });
  }));

for (const [reason, name, data_uri] of [
  ['invalid name', '../bad.png', 'data:image/png;base64,YQ=='],
  ['a key dropped by schema parsing', '__proto__', 'data:image/png;base64,YQ=='],
  ['unsupported MIME', 'bad.gif', 'data:image/gif;base64,YQ=='],
  [
    'unsafe SVG',
    'bad.svg',
    'data:image/svg+xml;base64,' + Buffer.from('<svg onload="alert(1)"/>').toString('base64'),
  ],
] as const)
  test(`rejects an unused logo with ${reason}`, () =>
    reviewFixture(async (root, output) => {
      const base = await commit(root, 'Valid support');
      await writeFile(
        join(root, 'assets/logos_embedded.json'),
        JSON.stringify({ [name]: { data_uri } }),
      );
      const head = await commit(root, 'Invalid unused logo');
      expect((await review(root, base, head, output)).code).toBe(1);
      const report = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
      expect(report.validation).toMatchObject({ base: { valid: true }, head: { valid: false } });
      expect(report.validation.head.errors.length).toBeGreaterThan(0);
      expect(await readFile(join(output, 'report.md'), 'utf8')).toContain('FAIL: do not publish');
      expect(await readFile(join(output, 'raw.diff'), 'utf8')).toContain(name);
    }));

test('reports registry-only changes by file and escaped pointer without Catalog evidence', () =>
  reviewFixture(async (root, output) => {
    const countries = 'assets/countries.json';
    const logos = 'assets/logos_embedded.json';
    const oldLogo = { data_uri: 'data:image/png;base64,YQ==' };
    const newLogo = { data_uri: 'data:image/png;base64,Yg==' };
    await writeFile(
      join(root, countries),
      JSON.stringify({ uk: { en: 'UK' }, old: { en: 'Old' } }),
    );
    await writeFile(join(root, logos), JSON.stringify({ verification: oldLogo }));
    const base = await commit(root, 'Support before');
    await writeFile(
      join(root, countries),
      JSON.stringify({ uk: { en: 'United Kingdom' }, 'a~/b': { en: 'New' } }),
    );
    await writeFile(join(root, logos), JSON.stringify({ verification: newLogo }));
    const head = await commit(root, 'Change support only');
    expect((await review(root, base, head, output)).code).toBe(0);
    const report = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
    expect(report.identityChanges).toEqual([]);
    expect(report.modifications).toMatchObject([
      { beforePath: countries, afterPath: countries },
      { beforePath: logos, afterPath: logos },
    ]);
    expect(report.modifications[0].fields).toEqual([
      { path: '/a~0~1b/en', before: { present: false }, after: { present: true, value: 'New' } },
      { path: '/old/en', before: { present: true, value: 'Old' }, after: { present: false } },
      {
        path: '/uk/en',
        before: { present: true, value: 'UK' },
        after: { present: true, value: 'United Kingdom' },
      },
    ]);
    expect(report.modifications[1].fields).toEqual([
      {
        path: '/verification/data_uri',
        before: { present: true, value: oldLogo.data_uri },
        after: { present: true, value: newLogo.data_uri },
      },
    ]);
  }));

for (const file of ['countries.json', 'logos_embedded.json']) {
  for (const [name, raw] of [
    ['missing file', null],
    ['malformed JSON', '{invalid JSON'],
    ['array', '[]'],
    ['null entry', '{"uk":null}'],
    ['empty entry', '{"uk":{}}'],
  ] as const)
    test(`fails only the pinned head with ${name} in ${file}`, () =>
      reviewFixture(async (root, output) => {
        const base = await commit(root, 'Valid support');
        const path = join(root, 'assets', file);
        if (raw === null) await rm(path);
        else await writeFile(path, raw);
        const head = await commit(root, 'Invalid support');
        expect((await review(root, base, head, output)).code).toBe(1);
        const report = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
        expect(report.validation.base.valid).toBe(true);
        expect(report.validation.head.valid).toBe(false);
        expect(report.validation.head.errors.length).toBeGreaterThan(0);
      }));
}

test('fails only the pinned side with an unknown referenced country, including an invalid base', () =>
  reviewFixture(async (root, output) => {
    const base = await commit(root, 'Valid support');
    await writeFile(join(root, 'assets/countries.json'), '{}');
    const unknownCountry = await commit(root, 'Remove referenced country');
    expect((await review(root, base, unknownCountry, output)).code).toBe(1);
    const report = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
    expect(report.validation.base.valid).toBe(true);
    expect(report.validation.head.valid).toBe(false);
    expect(report.validation.head.errors.length).toBeGreaterThan(0);
    expect((await review(root, unknownCountry, base, output)).code).toBe(1);
    expect(
      JSON.parse(await readFile(join(output, 'report.json'), 'utf8')).validation,
    ).toMatchObject({ base: { valid: false }, head: { valid: true } });
  }));

for (const [name, registry] of [
  ['missing', {}],
  ['non-image', { 'proposal-only.svg': { data_uri: 'not an image' } }],
  [
    'unsafe SVG',
    {
      'proposal-only.svg': {
        data_uri:
          'data:image/svg+xml;base64,' + Buffer.from('<svg onload="alert(1)"/>').toString('base64'),
      },
    },
  ],
] as const)
  test(`fails only the pinned head with a ${name} referenced logo`, () =>
    reviewFixture(async (root, output, source) => {
      const base = await commit(root, 'Valid support');
      await writeFile(
        join(source, 'providers/fcdo.yaml'),
        JSON.stringify({ ...provider, logo: 'proposal-only.svg' }),
      );
      await writeFile(join(root, 'assets/logos_embedded.json'), JSON.stringify(registry));
      const head = await commit(root, 'Invalid referenced logo');
      expect((await review(root, base, head, output)).code).toBe(1);
      const report = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
      expect(report.validation.base.valid).toBe(true);
      expect(report.validation.head.valid).toBe(false);
      expect(report.validation.head.errors.length).toBeGreaterThan(0);
    }));

for (const file of ['countries.json', 'logos_embedded.json'])
  test(`fails only the pinned head with symlink support in ${file}`, () =>
    reviewFixture(async (root, output) => {
      const base = await commit(root, 'Valid support');
      const path = join(root, 'assets', file);
      await rm(path);
      await symlink('/etc/passwd', path);
      const head = await commit(root, 'Symlink support is not data');
      expect((await review(root, base, head, output)).code).toBe(1);
      const report = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
      expect(report.validation.base.valid).toBe(true);
      expect(report.validation.head.valid).toBe(false);
      expect(report.validation.head.errors.length).toBeGreaterThan(0);
      expect(report.validation.head.errors.join('\n')).toContain('expected a regular file');
    }));

test('fails only the pinned head with a symlink Catalog record', () =>
  reviewFixture(async (root, output, source) => {
    const base = await commit(root, 'Regular Catalog record');
    const path = join(source, 'providers/fcdo.yaml');
    await rm(path);
    await symlink('/etc/passwd', path);
    const head = await commit(root, 'Symlink Catalog record is not data');
    expect((await review(root, base, head, output)).code).toBe(1);
    const report = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
    expect(report.validation.base.valid).toBe(true);
    expect(report.validation.head.valid).toBe(false);
    expect(report.validation.head.errors.join('\n')).toContain(
      'assets/catalog/providers/fcdo.yaml: expected a regular file',
    );
  }));

test('classifies non-record rename endpoints as additions or removals while keeping record identity changes', () =>
  reviewFixture(async (root, output, source) => {
    const notes = 'assets/catalog/proposal.txt';
    const added = 'assets/catalog/providers/added.yaml';
    const removed = 'assets/catalog/providers/removed.yaml';
    const archive = 'assets/catalog/archive.txt';
    const before = 'assets/catalog/providers/before.yaml';
    const after = 'assets/catalog/providers/after.yaml';
    await writeFile(join(root, notes), JSON.stringify({ ...provider, name: 'New Provider' }));
    await writeFile(join(root, removed), JSON.stringify({ ...provider, name: 'Removed Provider' }));
    await writeFile(join(root, before), JSON.stringify({ ...provider, name: 'Renamed Provider' }));
    const base = await commit(root, 'Record and non-record sources');
    for (const [from, to] of [
      [notes, added],
      [removed, archive],
      [before, after],
    ] as const)
      await rename(join(root, from), join(root, to));
    await writeFile(
      join(source, 'providers/fcdo.yaml'),
      JSON.stringify({ ...provider, name: 'Changed independently' }),
    );
    const head = await commit(root, 'Rename across record boundaries');
    const names = await git(root, 'diff', '--name-status', '--find-renames', '-l0', base, head);
    for (const [from, to] of [
      [notes, added],
      [removed, archive],
      [before, after],
    ] as const)
      expect(names).toContain(`R100\t${from}\t${to}`);
    expect((await review(root, base, head, output)).code).toBe(0);
    const report = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
    expect(report.additions).toMatchObject([
      { beforePath: null, afterPath: added, after: { name: 'New Provider' } },
    ]);
    expect(report.removals).toMatchObject([
      { beforePath: removed, afterPath: null, before: { name: 'Removed Provider' } },
    ]);
    expect(report.identityChanges).toMatchObject([{ beforePath: before, afterPath: after }]);
    expect(report.modifications).toMatchObject([
      { afterPath: 'assets/catalog/providers/fcdo.yaml', after: { name: 'Changed independently' } },
    ]);
  }));

test('Catalog workflow requires the default-branch validator before it can produce reports', () =>
  reviewFixture(async (root) => {
    const file = '.github/workflows/catalog-review.yml';
    await mkdir(join(root, '.github/workflows'), { recursive: true });
    await cp(file, join(root, file));
    const bootstrap = await commit(root, 'Workflow without validator');
    const workflow = parse(await git(root, 'show', bootstrap + ':' + file));
    expect(workflow.on).toEqual({ schedule: [{ cron: '17 * * * *' }] });
    const job = workflow.jobs['validate-catalog-revisions'];
    expect(job.name).toBe('Validate Catalog revisions');
    const check = Bun.spawn(['bash', '-eo', 'pipefail', '-c', job.steps[1].run], {
      cwd: root,
      stderr: 'pipe',
    });
    expect(await check.exited).toBe(1);
    expect(await new Response(check.stderr).text()).toContain('Catalog review not ready');
  }));

async function workflowFixture(root: string, source: string) {
  const file = '.github/workflows/catalog-review.yml';
  await git(root, 'switch', '-c', 'target');
  const initial = await commit(root, 'Base');
  await git(root, 'branch', 'proposal');
  await git(root, 'switch', '-c', 'default');
  await mkdir(join(root, '.github/workflows'), { recursive: true });
  await cp(file, join(root, file));
  await commit(root, 'Enable Catalog review');
  const workflow = parse(await git(root, 'show', 'default:' + file));
  expect(workflow.permissions).toEqual({ contents: 'read', 'pull-requests': 'read' });
  const steps = workflow.jobs['validate-catalog-revisions'].steps;
  expect(steps[0].with).toEqual({ ref: '${{ github.sha }}', 'persist-credentials': false });
  const discovery = steps.find((step: { id?: string }) => step.id === 'pulls');
  const validation = steps.find(
    (step: { name?: string }) => step.name === 'Validate current revision pairs',
  );
  const guarded = steps.slice(steps.indexOf(discovery) + 1, -1);
  expect(guarded).toHaveLength(4);
  for (const step of guarded) expect(step.if).toBe("steps.pulls.outputs.numbers != ''");
  expect(guarded[1].with).toEqual({
    path: '~/.bun/install/cache',
    key: "bun-${{ runner.os }}-${{ hashFiles('bun.lock') }}",
  });
  expect(guarded[2].run).toBe('bun install --frozen-lockfile --ignore-scripts');
  expect(validation.env.PR_NUMBERS).toBe('${{ steps.pulls.outputs.numbers }}');
  const upload = steps.at(-1);
  expect(upload.uses).toStartWith('actions/upload-artifact@');
  expect(upload.if).toBe('always()');
  expect(upload.with.path).toBe('${{ runner.temp }}/catalog-reviews');
  expect(upload.with.name).toBe('catalog-reviews-${{ github.run_id }}-${{ github.run_attempt }}');

  await git(root, 'remote', 'add', 'origin', root);
  const hooks = join(root, '.git/hooks');
  await writeFile(
    join(hooks, 'gh'),
    `#!/bin/bash
set -eu
if [[ -f .git/move-during-review && -d .git/pr-43-$(git rev-parse target)-$(git rev-parse proposal) ]]; then
  git update-ref refs/heads/proposal "$(<.git/move-during-review)"
fi
pr=$(printf '{"number":43,"state":"open","base":{"sha":"%s"},"head":{"sha":"%s"}}' "$(git rev-parse target)" "$(git rev-parse proposal)")
case "$*" in
  'api repos/test/catalog/pulls/43') echo "$pr" ;;
  'api repos/test/catalog/pulls --method GET --paginate -f state=open')
    [[ ! -f .git/fail-pulls ]] || exit 23
    if [[ -f .git/no-pulls ]]; then echo '[]'; else echo "[$pr]"; fi ;;
  *) exit 1 ;;
esac
`,
    { mode: 0o755 },
  );
  const schedule = async () => {
    await git(root, 'switch', 'default');
    const output = join(root, '.git/pull-outputs');
    await writeFile(output, '');
    const env = {
      PATH: hooks + ':' + process.env.PATH,
      HOME: process.env.HOME,
      RUNNER_TEMP: join(root, '.git'),
      GITHUB_REPOSITORY: 'test/catalog',
      GITHUB_EVENT_NAME: 'schedule',
      GITHUB_OUTPUT: output,
    };
    const listed = await Bun.spawn(['bash', '-eo', 'pipefail', '-c', discovery.run], {
      cwd: root,
      env,
    }).exited;
    if (listed) return listed;
    const numbers = (await readFile(output, 'utf8')).trim().replace(/^numbers=/, '');
    if (!numbers) return 0;
    const run = validation.run.replace(
      'scripts/review-catalog.ts',
      resolve('scripts/review-catalog.ts'),
    );
    return Bun.spawn(['bash', '-eo', 'pipefail', '-c', run], {
      cwd: root,
      env: { ...env, PR_NUMBERS: numbers },
    }).exited;
  };
  const path = join(source, 'scholarships/chevening/opportunity.yaml');
  const reports = join(root, '.git/catalog-reviews');
  const check = async (base: string, head: string, funding: string) => {
    const directory = join(reports, 'pr-43-' + base + '-' + head);
    expect(JSON.parse(await readFile(join(directory, 'report.json'), 'utf8'))).toMatchObject({
      base,
      head,
    });
    expect(await readFile(join(directory, 'report.md'), 'utf8')).toContain('Validation: PASS');
    expect(await readFile(join(directory, 'raw.diff'), 'utf8')).toContain(funding);
  };
  await git(root, 'switch', 'proposal');
  return { initial, path, reports, check, schedule };
}

test('Catalog workflow skips installs with no PRs and fails when discovery fails', () =>
  reviewFixture(async (root, _output, source) => {
    const { schedule, reports } = await workflowFixture(root, source);
    await writeFile(join(root, '.git/no-pulls'), '');
    expect(await schedule()).toBe(0);
    expect(await Bun.file(join(root, '.git/pull-outputs')).text()).toBe('numbers=\n');
    expect(await readdir(reports).catch(() => [])).toEqual([]);
    await writeFile(join(root, '.git/fail-pulls'), '');
    expect(await schedule()).not.toBe(0);
  }));

test('Catalog workflow reviews changes on either branch without a manual rerun', () =>
  reviewFixture(async (root, _output, source) => {
    const { initial, path, check, schedule } = await workflowFixture(root, source);
    await writeFile(path, JSON.stringify({ ...opportunity, funding: 'Tuition only' }));
    const proposal = await commit(root, 'Proposal');
    expect(await schedule()).toBe(0);
    await check(initial, proposal, 'Tuition only');
    await git(root, 'switch', 'target');
    await writeFile(path, JSON.stringify({ ...opportunity, funding: 'New baseline' }));
    const legacy = await commit(root, 'Base moves without a workflow');
    expect(await schedule()).toBe(0);
    await check(legacy, proposal, 'New baseline');
    await git(root, 'switch', 'proposal');
    await writeFile(path, JSON.stringify({ ...opportunity, funding: 'Stipend only' }));
    const updated = await commit(root, 'Proposal moves');
    expect(await schedule()).toBe(0);
    await check(legacy, updated, 'Stipend only');
  }));

test('Catalog workflow retains failed reports but discards stale pairs', () =>
  reviewFixture(async (root, _output, source) => {
    const { initial, path, reports, schedule } = await workflowFixture(root, source);
    await writeFile(path, JSON.stringify({ ...opportunity, primaryProvider: 'missing' }));
    const invalid = await commit(root, 'Break a reference');
    expect(await schedule()).toBe(1);
    const directory = join(reports, 'pr-43-' + initial + '-' + invalid);
    expect(await readFile(join(directory, 'report.md'), 'utf8')).toContain('FAIL: do not publish');
    expect(await readFile(join(directory, 'raw.diff'), 'utf8')).toContain('missing');

    // The proposal moves back to the invalid commit while a valid report is pending.
    await git(root, 'switch', 'proposal');
    await writeFile(join(root, '.git/move-during-review'), invalid);
    await writeFile(path, JSON.stringify(opportunity));
    await commit(root, 'Fix reference');
    expect(await schedule()).toBe(1);
    expect(await git(root, 'rev-parse', 'proposal')).toBe(invalid);
    expect(await readdir(reports)).toHaveLength(1);
  }));

test(
  'reports nested fields, evidence, identities, removals, conflicts and verification-only checks without a listing cap',
  () =>
    reviewFixture(async (root, output, source) => {
      const rounds = join(source, 'scholarships/chevening/rounds');
      await mkdir(rounds);
      const evidence = {
        ...provider.verification,
        lastCheckedAt: '2026-01-02',
        lastVerifiedAt: '2026-01-01',
      };
      const route = {
        id: 'embassy',
        name: 'Embassy',
        requirements: 'Passport',
        deadline: '2027-01-01',
        verification: evidence,
        milestones: [
          { name: 'Interview', period: { start: '2027-02', end: '2027-03' } },
          { name: 'Results', date: '2027-04' },
        ],
      };
      const round = {
        name: 'Confirmed Round',
        officialExistenceSources: ['https://official.example/round'],
        verification: evidence,
        routes: [route],
        milestones: [{ name: 'Application', date: '2026-12' }],
      };
      for (const id of ['nested', 'conflict', 'checked', 'retired', 'evidence'])
        await writeFile(join(rounds, `${id}.yaml`), JSON.stringify(round));
      await writeFile(
        join(source, 'providers/removed.yaml'),
        JSON.stringify({ ...provider, name: 'Removed Provider' }),
      );
      const base = await commit(root, 'Known nested base');
      await rename(join(source, 'providers/fcdo.yaml'), join(source, 'providers/agency.yaml'));
      await writeFile(
        join(source, 'scholarships/chevening/opportunity.yaml'),
        JSON.stringify({ ...opportunity, primaryProvider: 'agency' }),
      );
      await rm(join(source, 'providers/removed.yaml'));
      await rm(join(rounds, 'retired.yaml'));
      const updatedRoute = {
        ...route,
        requirements: 'Passport and transcript',
        milestones: [{ name: 'Interview', period: { start: '2027-02', end: '2027-05' } }],
        verification: { ...evidence, lastCheckedAt: '2026-01-03' },
      };
      await writeFile(
        join(rounds, 'nested.yaml'),
        JSON.stringify({ ...round, routes: [updatedRoute] }),
      );
      const conflictEvidence = {
        status: 'conflicting',
        sourceUrls: ['https://a.example/', 'https://b.example/'],
        officialSourceUrls: ['https://a.example/', 'https://b.example/'],
        lastCheckedAt: '2026-01-04',
        lastVerifiedAt: '2026-01-01',
        conflicts: [
          {
            field: 'deadline',
            previousValue: '2027-01-01',
            claims: [
              { sourceUrl: 'https://a.example/', value: '2027-01-02' },
              { sourceUrl: 'https://b.example/', value: '2027-01-03' },
            ],
          },
        ],
      };
      await writeFile(
        join(rounds, 'conflict.yaml'),
        JSON.stringify({ ...round, routes: [{ ...route, verification: conflictEvidence }] }),
      );
      await writeFile(
        join(rounds, 'checked.yaml'),
        JSON.stringify({
          ...round,
          verification: { ...evidence, lastCheckedAt: '2026-01-05', lastCheckOutcome: 'unchanged' },
        }),
      );
      for (let i = 0; i < 105; i++)
        await writeFile(
          join(source, `providers/added-${i}.yaml`),
          JSON.stringify({ ...provider, name: `Added ${i}` }),
        );
      await writeFile(
        join(rounds, 'evidence.yaml'),
        JSON.stringify({
          ...round,
          officialExistenceSources: ['https://official.example/updated'],
        }),
      );
      const head = await commit(root, 'No changes worth reviewing');
      expect(await review(root, base, head, output)).toMatchObject({ code: 0, stderr: '' });
      const report = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
      expect(report.additions).toHaveLength(105);
      expect(report.removals.map((entry: { beforePath: string }) => entry.beforePath)).toEqual([
        'assets/catalog/providers/removed.yaml',
        'assets/catalog/scholarships/chevening/rounds/retired.yaml',
      ]);
      expect(report.removals[1].before.routes[0]).toEqual(route);
      expect(report.identityChanges).toHaveLength(1);
      expect(report.identityChanges[0]).toMatchObject({
        beforePath: 'assets/catalog/providers/fcdo.yaml',
        afterPath: 'assets/catalog/providers/agency.yaml',
        before: provider,
        after: provider,
      });
      expect(report.conflicts).toHaveLength(1);
      expect(report.conflicts[0].after.routes[0].verification).toEqual(conflictEvidence);
      expect(report.verificationOnly).toHaveLength(3);
      const updated = report.verificationOnly.find((entry: { afterPath: string }) =>
        entry.afterPath.endsWith('/evidence.yaml'),
      );
      expect(updated.fields[0]).toMatchObject({
        path: '/officialExistenceSources/0',
        before: { value: 'https://official.example/round' },
        after: { value: 'https://official.example/updated' },
      });
      const checked = report.verificationOnly.find((entry: { afterPath: string }) =>
        entry.afterPath.endsWith('/checked.yaml'),
      );
      expect(checked.fields.map((field: { path: string }) => field.path)).toEqual([
        '/verification/lastCheckOutcome',
        '/verification/lastCheckedAt',
      ]);
      const nested = report.modifications.find((entry: { afterPath: string }) =>
        entry.afterPath.endsWith('/nested.yaml'),
      );
      expect(nested.fields.map((field: { path: string }) => field.path)).toEqual([
        '/routes/0/milestones/0/period/end',
        '/routes/0/milestones/1/date',
        '/routes/0/milestones/1/name',
        '/routes/0/requirements',
        '/routes/0/verification/lastCheckedAt',
      ]);
      expect(nested.fields[0]).toEqual({
        path: '/routes/0/milestones/0/period/end',
        before: { present: true, value: '2027-03', evidence },
        after: { present: true, value: '2027-05', evidence: updatedRoute.verification },
      });
      expect(nested.fields[1].after).toEqual({ present: false });
      const raw = await readFile(join(output, 'raw.diff'), 'utf8');
      expect(raw).toContain('rename from assets/catalog/providers/fcdo.yaml');
      expect(raw).toContain('Added 104');
      const markdown = await readFile(join(output, 'report.md'), 'utf8');
      expect(markdown).toContain(base);
      expect(markdown).toContain(head);
      expect(markdown).toContain('Added 104');
      expect(markdown).toContain('2027-05');
      await writeFile(
        join(rounds, 'conflict.yaml'),
        JSON.stringify({
          ...round,
          routes: [
            { ...route, verification: { ...conflictEvidence, lastCheckedAt: '2026-01-06' } },
          ],
        }),
      );
      const checkedConflict = await commit(root, 'Rechecked conflicting sources');
      expect((await review(root, head, checkedConflict, output)).code).toBe(0);
      const rechecked = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
      expect(rechecked.conflicts).toHaveLength(1);
      expect(rechecked.verificationOnly).toHaveLength(1);
    }),
  15000,
);

test('reports date precision changes at the scalar and each added or removed leaf', () =>
  reviewFixture(async (root, output, source) => {
    const rounds = join(source, 'scholarships/chevening/rounds');
    await mkdir(rounds);
    const date = '2026-03-01';
    const precise = { date, time: '12:00', timeZone: 'UTC' };
    const round = {
      name: 'Round',
      officialExistenceSources: ['https://official.example/round'],
      verification: provider.verification,
    };
    for (const [id, closes] of [
      ['added', date],
      ['removed', precise],
    ]) {
      await writeFile(
        join(rounds, id + '.yaml'),
        JSON.stringify({ ...round, applicationWindow: { closes } }),
      );
    }
    const base = await commit(root, 'Original dates');
    await writeFile(
      join(rounds, 'added.yaml'),
      JSON.stringify({ ...round, applicationWindow: { closes: precise } }),
    );
    await writeFile(
      join(rounds, 'removed.yaml'),
      JSON.stringify({ ...round, applicationWindow: { closes: date } }),
    );
    const head = await commit(root, 'Change date precision');
    expect(await review(root, base, head, output)).toMatchObject({ code: 0, stderr: '' });
    const [added, removed] = JSON.parse(
      await readFile(join(output, 'report.json'), 'utf8'),
    ).modifications;
    const path = '/applicationWindow/closes';
    expect(added.fields[0]).toMatchObject({
      path,
      before: { value: date },
      after: { value: precise },
    });
    expect(removed.fields[0]).toMatchObject({
      path,
      before: { value: precise },
      after: { value: date },
    });
    for (const [key, value] of Object.entries(precise)) {
      const leaf = { present: true, value, evidence: provider.verification };
      expect(added.fields).toContainEqual({
        path: path + '/' + key,
        before: { present: false },
        after: leaf,
      });
      expect(removed.fields).toContainEqual({
        path: path + '/' + key,
        before: leaf,
        after: { present: false },
      });
    }
  }));

test('demonstrates manage-catalog discovery, correction, conflict and no-change proposals through actual revisions', async () => {
  const proposals = JSON.parse(await readFile('tests/fixtures/catalog-proposals.json', 'utf8'));
  const root = await mkdtemp(join(tmpdir(), 'nextmajor-proposals-'));
  const output = join(root, 'review');
  try {
    await mkdir(join(root, 'assets'));
    await cp('assets/countries.json', join(root, 'assets/countries.json'));
    await writeFile(join(root, 'assets/logos_embedded.json'), '{}');
    await git(root, 'init', '-q');
    const revisions: string[] = [];
    for (const [name, records] of Object.entries(proposals)) {
      for (const [path, record] of Object.entries(records as Record<string, unknown>)) {
        const target = join(root, 'assets/catalog', path);
        await mkdir(join(target, '..'), { recursive: true });
        await writeFile(target, JSON.stringify(record, null, 2));
      }
      revisions.push(await commit(root, name));
    }
    const [base, head] = revisions as [string, string];
    expect(await review(root, base, head, output)).toMatchObject({ code: 0, stderr: '' });
    const report = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
    expect(report).toMatchObject({
      schemaVersion: 1,
      base,
      head,
      validation: { base: { valid: true }, head: { valid: true } },
      removals: [],
      identityChanges: [],
    });
    expect(report.additions).toHaveLength(2);
    const university = report.additions.find((entry: { afterPath: string }) =>
      entry.afterPath.endsWith('/sakura.yaml'),
    );
    expect(university.after).toMatchObject({
      name: 'さくら大学',
      description: 'A university in Japan.',
      website: 'https://sakura.example.jp/大学',
      university: {},
    });
    expect(
      university.fields.find((field: { path: string }) => field.path === '/description').after
        .evidence,
    ).toMatchObject({
      status: 'confirmed',
      sourceUrls: ['https://sakura.example.jp/大学'],
      lastVerifiedAt: '2026-02-02',
    });
    const lead = report.additions.find((entry: { afterPath: string }) =>
      entry.afterPath.includes('/scholarships/lead/'),
    );
    expect(lead.after.verification).toMatchObject({
      status: 'unconfirmed',
      officialSourceUrls: [],
      sourceUrls: ['https://news.example/award'],
    });
    expect(lead.after.verification.lastVerifiedAt).toBeUndefined();
    expect(report.modifications).toHaveLength(1);
    expect(report.modifications[0].fields).toContainEqual({
      path: '/funding',
      before: {
        present: true,
        value: 'Full funding',
        evidence: proposals.base['scholarships/example-award/opportunity.yaml'].verification,
      },
      after: {
        present: true,
        value: 'Tuition only',
        evidence: proposals.proposal['scholarships/example-award/opportunity.yaml'].verification,
      },
    });
    expect(report.conflicts).toHaveLength(1);
    const conflict = report.conflicts[0];
    expect(conflict.before.applicationWindow.closes).toBe('2026-03-01');
    expect(conflict.after.applicationWindow.closes).toBe('2026-03-01');
    expect(conflict.after.verification).toMatchObject({
      status: 'conflicting',
      lastCheckOutcome: 'conflicting',
      lastCheckedAt: '2026-02-02',
      lastVerifiedAt: '2026-01-01',
      conflicts: [
        {
          field: 'applicationWindow.closes',
          previousValue: '2026-03-01',
          claims: [
            { sourceUrl: 'https://provider.example/ja/round', value: '2026-03-02' },
            { sourceUrl: 'https://provider.example/en/round', value: '2026-03-03' },
          ],
        },
      ],
    });
    expect(report.verificationOnly).toHaveLength(3);
    const checked = report.verificationOnly.find((entry: { afterPath: string }) =>
      entry.afterPath.endsWith('/agency.yaml'),
    );
    expect(checked.after.verification).toMatchObject({
      lastCheckOutcome: 'verified',
      lastCheckedAt: '2026-02-02',
      lastVerifiedAt: '2026-02-02',
    });
    expect(
      checked.fields.every((field: { path: string }) => field.path.startsWith('/verification/')),
    ).toBe(true);
    const failed = report.verificationOnly.find((entry: { afterPath: string }) =>
      entry.afterPath.endsWith('/unavailable.yaml'),
    );
    expect(failed.after.verification).toMatchObject({
      lastCheckOutcome: 'failed',
      lastCheckedAt: '2026-02-02',
      lastVerifiedAt: '2026-01-01',
    });
    const raw = await readFile(join(output, 'raw.diff'), 'utf8');
    expect(raw).toContain('+  "funding": "Tuition only"');
    expect(raw).toContain('2026-03-03');
    expect(raw).not.toContain('-    "closes": "2026-03-01"');
    const markdown = await readFile(join(output, 'report.md'), 'utf8');
    for (const value of [
      base,
      head,
      'さくら大学',
      'Tuition only',
      '2026-03-03',
      'verificationOnly (3)',
      'https://news.example/award',
    ])
      expect(markdown).toContain(value);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('marks Opportunity and scoped Round renames as identity changes and reports Route removal', () =>
  reviewFixture(async (root, output, source) => {
    const oldPath = join(source, 'scholarships/chevening');
    await mkdir(join(oldPath, 'rounds'));
    const route = { id: 'embassy', name: 'Embassy', verification: provider.verification };
    const round = {
      name: 'Round',
      officialExistenceSources: ['https://official.example/round'],
      verification: provider.verification,
      routes: [route],
    };
    await writeFile(join(oldPath, 'rounds/old.yaml'), JSON.stringify(round));
    const base = await commit(root, 'Known identities');
    const newPath = join(source, 'scholarships/award');
    await rename(oldPath, newPath);
    await rename(join(newPath, 'rounds/old.yaml'), join(newPath, 'rounds/new.yaml'));
    const renamed = await commit(root, 'Rename only');
    expect((await review(root, base, renamed, output)).code).toBe(0);
    const identities = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
    expect(
      identities.identityChanges.map((entry: { afterPath: string }) => entry.afterPath),
    ).toEqual([
      'assets/catalog/scholarships/award/opportunity.yaml',
      'assets/catalog/scholarships/award/rounds/new.yaml',
    ]);
    await writeFile(join(newPath, 'rounds/new.yaml'), JSON.stringify({ ...round, routes: [] }));
    const removed = await commit(root, 'Remove Route');
    expect((await review(root, renamed, removed, output)).code).toBe(0);
    const report = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
    expect(report.modifications[0].fields).toContainEqual({
      path: '/routes/0/id',
      before: { present: true, value: 'embassy', evidence: provider.verification },
      after: { present: false },
    });
    expect(report.modifications[0].before.routes).toEqual([route]);
    expect(report.modifications[0].after.routes).toEqual([]);

    const direct = { ...route, id: 'direct', name: 'Direct' };
    const path = join(newPath, 'rounds/new.yaml');
    await writeFile(path, JSON.stringify({ ...round, routes: [route, direct] }));
    const both = await commit(root, 'Two Routes');
    await writeFile(path, JSON.stringify({ ...round, routes: [direct, route] }));
    const reordered = await commit(root, 'Reorder Routes');
    expect((await review(root, both, reordered, output)).code).toBe(0);
    expect(JSON.parse(await readFile(join(output, 'report.json'), 'utf8')).identityChanges).toEqual(
      [],
    );
    await writeFile(
      path,
      JSON.stringify({ ...round, routes: [{ ...direct, id: 'direct-new' }, route] }),
    );
    const changed = await commit(root, 'Change one Route ID');
    expect((await review(root, reordered, changed, output)).code).toBe(0);
    const result = JSON.parse(await readFile(join(output, 'report.json'), 'utf8'));
    expect(result.identityChanges[0].fields[0]).toMatchObject({
      path: '/routes/0/id',
      before: { value: 'direct' },
      after: { value: 'direct-new' },
    });
  }));

test('shows full-Catalog validation errors without credentials or replacing a usable release', () =>
  reviewFixture(async (root, output, source) => {
    expect((await build(source, output)).code).toBe(0);
    const previous = await files(output);
    const base = await commit(root, 'Valid release');
    // This invalid Provider is unrelated to the edited Opportunity.
    await writeFile(
      join(source, 'providers/unused.yaml'),
      JSON.stringify({ ...provider, country: 'unknown' }),
    );
    const invalid = await commit(root, 'Everything is valid');
    const reports = join(root, 'review');
    expect((await review(root, base, invalid, reports)).code).toBe(1);
    const report = JSON.parse(await readFile(join(reports, 'report.json'), 'utf8'));
    expect(report).toMatchObject({
      base,
      head: invalid,
      validation: { base: { valid: true }, head: { valid: false } },
    });
    expect(report.validation.head.errors.join()).toContain('Unknown Provider country: unknown');
    expect(await readFile(join(reports, 'report.md'), 'utf8')).toContain('FAIL: do not publish');
    expect((await build(source, output)).code).not.toBe(0);
    expect(await files(output)).toEqual(previous);
    await mkdir(join(root, 'public/assets/catalog'), { recursive: true });
    await writeFile(join(root, 'public/assets/catalog/previous.json'), 'previous usable release');
    const publish = Bun.spawn(['bun', '--no-env-file', resolve('scripts/prepare-assets.ts')], {
      cwd: root,
      env: { PATH: process.env.PATH },
      stdout: 'pipe',
      stderr: 'pipe',
    });
    const [, error, code] = await Promise.all([
      new Response(publish.stdout).text(),
      new Response(publish.stderr).text(),
      publish.exited,
    ]);
    expect(code).not.toBe(0);
    expect(error).toContain('Unknown Provider country: unknown');
    expect(await readFile(join(root, 'public/assets/catalog/previous.json'), 'utf8')).toBe(
      'previous usable release',
    );
    // Invalid base revisions also remain visible after a corrected proposal.
    expect((await review(root, invalid, base, reports)).code).toBe(1);
    expect(
      JSON.parse(await readFile(join(reports, 'report.json'), 'utf8')).validation,
    ).toMatchObject({ base: { valid: false }, head: { valid: true } });
  }));

async function addRoundFixtures(source: string) {
  await cp('tests/fixtures/catalog-rounds', source, { recursive: true });
  const { funding: _funding, applicationMethod: _method, ...admission } = opportunity;
  await writeFile(
    join(source, 'admissions/oxford-graduate/opportunity.yaml'),
    JSON.stringify({
      ...admission,
      name: 'Sample graduate admissions',
      primaryProvider: 'sample-university',
    }),
  );
  await writeFile(
    join(source, 'scholarships/commonwealth-masters/opportunity.yaml'),
    JSON.stringify({
      ...opportunity,
      name: 'Sample scholarship',
    }),
  );
}

async function publishRounds(source: string, output: string) {
  await buildCatalog(source, output);
  const published = await files(output);
  expect(published['v2/discovery.json']).not.toContain('"rounds"');
  const { version } = JSON.parse(published['v2/discovery.json']!);
  return {
    version,
    rounds: (id: string) => JSON.parse(published[`v2/${version}/${id}.json`]!).card.catalog.rounds,
  };
}

test('keeps historical Round terms and scoped IDs when a later Round changes', () =>
  fixture(async (source, output) => {
    await addRoundFixtures(source);
    const first = await publishRounds(source, output);
    expect(first.rounds('oxford-graduate')).toMatchObject([
      { id: '2024', name: 'Sample 2024 admission', verification: { status: 'unconfirmed' } },
    ]);
    const round = (catalog: typeof first, id: string) =>
      catalog.rounds('commonwealth-masters').find((item: ApplicationRound) => item.id === id);
    const past = round(first, '2024');
    const later = round(first, '2025');
    const rolling = round(first, '2030');
    expect(rolling).toMatchObject({
      rolling: true,
      applicationWindow: { opens: { date: '2030-07-01', time: '09:00', timeZone: 'Asia/Tokyo' } },
      milestones: [
        { name: 'Interviews', period: { start: '2030-07-02', end: '2030-07-05' } },
        { name: 'Results', date: '2030-08' },
      ],
    });
    expect(rolling.routes[0].milestones).toEqual([
      { name: 'Orientation', date: '2031' },
      { name: 'Final review', period: { start: '2030-09' } },
      { name: 'Award ceremony' },
    ]);
    expect(past).toMatchObject({
      id: '2024',
      eligibility: 'Final-year students',
      funding: 'Tuition only',
      documents: ['Transcript', 'Reference letter'],
      selectionProcess: 'Panel review',
    });
    expect(past.verification).toMatchObject({
      status: 'confirmed',
      lastCheckedAt: '2023-10-15',
      lastVerifiedAt: '2023-10-12',
    });
    expect(past.routes).toMatchObject([
      {
        id: 'embassy',
        requirements: 'Local endorsement',
        deadline: '2023-11-01',
        verification: {
          status: 'unconfirmed',
          officialSourceUrls: [],
          lastCheckedAt: '2023-10-16',
        },
      },
      {
        id: 'university',
        requirements: 'Supervisor approval',
        deadline: '2023-12-10',
        verification: {
          status: 'conflicting',
          lastCheckedAt: '2023-11-22',
          lastVerifiedAt: '2023-11-10',
          conflicts: [
            {
              previousValue: '2023-12-10',
              claims: [{ value: '2023-12-11' }, { value: '2023-12-14' }],
            },
          ],
        },
      },
    ]);
    expect(past.routes[0].verification.lastVerifiedAt).toBeUndefined();
    expect(later).toMatchObject({
      id: '2025',
      verification: {
        status: 'conflicting',
        conflicts: [
          { previousValue: 'Travel grant' },
          { previousValue: false },
          { previousValue: ['Passport', 'Transcript'] },
        ],
      },
    });
    expect(later.applicationWindow).toBeUndefined();
    const path = join(source, 'scholarships/commonwealth-masters/rounds/2025.yaml');
    await writeFile(
      path,
      (await readFile(path, 'utf8')) + 'eligibility: Graduates\nselectionProcess: Interview\n',
    );
    const updated = await publishRounds(source, output);
    expect(updated.version).not.toBe(first.version);
    expect(round(updated, '2024')).toEqual(past);
    expect(round(updated, '2025').eligibility).toBe('Graduates');
  }));

test('built Catalog Milestone UIDs survive reordering and date corrections across scoped exports', () =>
  fixture(async (source, output) => {
    await addRoundFixtures(source);
    const path = join(source, 'scholarships/commonwealth-masters/rounds/2030.yaml');
    const record = parse(await readFile(path, 'utf8'));
    const longName = '面接 🌸 / _ ; '.repeat(100);
    record.milestones.push({ name: longName, date: '2030-07-06' });
    record.routes.push(
      ...['first', 'second'].map((id) => ({
        id,
        name: id,
        verification: record.verification,
        milestones: [{ name: 'Interviews', date: '2030-07-07' }],
      })),
    );
    await writeFile(path, JSON.stringify(record));
    await writeFile(
      join(source, 'scholarships/commonwealth-masters/rounds/2031.yaml'),
      JSON.stringify({ ...record, name: 'Another Round' }),
    );
    await cp(
      join(source, 'scholarships/commonwealth-masters'),
      join(source, 'scholarships/another-award'),
      { recursive: true },
    );
    const exported = async () => {
      const published = await publishRounds(source, output);
      const rows = ['commonwealth-masters', 'another-award'].flatMap((id) =>
        (published.rounds(id) as ApplicationRound[]).flatMap((round) =>
          roundSchedule(round).events.map((event) => ({
            ...event,
            id: `catalog_${id}_${round.id}_${event.key}`,
            kind: 'official' as const,
            opportunity: { name: id },
          })),
        ),
      );
      const text = calendarICS(rows).replace(/\r\n[ \t]/g, '');
      const entries = text.split('BEGIN:VEVENT\r\n').slice(1);
      expect(entries).toHaveLength(rows.length);
      const uids = entries.map((entry) => entry.match(/^UID:(.+)$/m)![1]);
      expect(new Set(uids).size).toBe(rows.length);
      expect(text).toContain('DTSTART;VALUE=DATE:20300706');
      expect(text).not.toContain('Results');
      return Object.fromEntries(
        entries.map((entry) => [
          entry.match(/^SUMMARY:(.+)$/m)![1] + entry.match(/^DESCRIPTION:([^\\\r]+)/m)![1],
          entry.match(/^UID:(.+)$/m)![1],
        ]),
      );
    };
    const first = await exported();
    record.milestones.reverse();
    await writeFile(path, JSON.stringify(record));
    expect(await exported()).toEqual(first);
    record.milestones.find((item: { name: string }) => item.name === 'Interviews').period = {
      start: '2030-07-03',
      end: '2030-07-05',
    };
    await writeFile(path, JSON.stringify(record));
    expect(await exported()).toEqual(first);
  }));

test(
  'rejects duplicate, unannounced or invalid Rounds without replacing the last publication',
  () =>
    fixture(async (source, output) => {
      const path = join(source, 'scholarships/chevening/rounds');
      await mkdir(path);
      const round = {
        name: 'Award',
        officialExistenceSources: ['https://provider.example/announcement'],
        verification: provider.verification,
      };
      const route = { id: 'embassy', name: 'Embassy', verification: provider.verification };
      await writeFile(join(path, 'award.yaml'), JSON.stringify(round));
      await buildCatalog(source, output);
      const previous = await files(output);
      for (const [file, record] of [
        ['award.yml', round],
        [
          'other.yaml',
          { ...round, milestones: [{ name: 'Review', period: { start: '2027', end: '2026-11' } }] },
        ],
        [
          'other.yaml',
          { ...round, milestones: [{ name: 'Review', date: { date: '2026-02-29' } }] },
        ],
        [
          'other.yaml',
          {
            ...round,
            routes: [
              {
                ...route,
                milestones: [
                  {
                    name: 'Interview',
                    date: { date: '2026-03-08', time: '02:30', timeZone: 'America/New_York' },
                  },
                ],
              },
            ],
          },
        ],
        ['other.yaml', { ...round, studyIntake: { date: '2026', timeZone: 'Invalid/Zone' } }],
        [
          'other.yaml',
          { ...round, studyIntake: { date: '2026', timeZone: '2026-09-01T12:00+01:00' } },
        ],
        ['other.yaml', { ...round, routes: [{ ...route, opens: '2026-08', deadline: '2026-07' }] }],
        [
          'other.yaml',
          {
            ...round,
            applicationWindow: {
              opens: { date: '2026-07-01', time: '08:00', timeZone: 'UTC' },
              closes: { date: '2026-07-01', time: '12:00', timeZone: 'Asia/Tokyo' },
            },
          },
        ],
        ...[undefined, []].map(
          (officialExistenceSources) =>
            [
              'other.yaml',
              {
                ...round,
                officialExistenceSources,
                verification: {
                  status: 'conflicting',
                  sourceUrls: [provider.website, opportunity.website],
                  officialSourceUrls: [provider.website, opportunity.website],
                },
              },
            ] as const,
        ),
        ['other.yaml', { ...round, officialExistenceSources: undefined }],
        ['other.yaml', { ...round, officialExistenceSources: [] }],
        [
          'other.yaml',
          {
            ...round,
            milestones: [
              { name: 'Review', date: '2030-07-02' },
              { name: ' Review ', date: '2030-07-03' },
            ],
          },
        ],
        [
          'other.yaml',
          {
            ...round,
            routes: [
              {
                ...route,
                milestones: [{ name: 'Review' }, { name: 'Review', date: '2030-07-03' }],
              },
            ],
          },
        ],
        ['other.yaml', { ...round, studentNotes: 'PRIVATE_SENTINEL' }],
        ['other.yaml', { ...round, routes: [{ ...route, studentNotes: 'PRIVATE_SENTINEL' }] }],
        ['other.yaml', { ...round, routes: [route, route] }],
        ['other.yaml', { ...round, routes: [{ ...route, deadline: '2023-02-29' }] }],
        ['other.yaml', { ...round, applicationWindow: { opens: '2024-02', closes: '2024-01-31' } }],
      ] as const) {
        await writeFile(join(path, file), JSON.stringify(record));
        await expect(buildCatalog(source, output)).rejects.toThrow();
        expect(await files(output)).toEqual(previous);
        await rm(join(path, file));
      }
    }),
  30_000,
);

async function files(root: string): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  for (const entry of await readdir(root, { withFileTypes: true })) {
    if (entry.isDirectory())
      for (const [path, text] of Object.entries(await files(join(root, entry.name))))
        result[entry.name + '/' + path] = text;
    else result[entry.name] = await readFile(join(root, entry.name), 'utf8');
  }
  return result;
}

test('publishes a separate Provider and stable directory ID with matching discovery/detail versions, repeatably', () =>
  fixture(async (source, output) => {
    expect(await build(source, output)).toEqual({ code: 0, stderr: '' });
    const first = await files(output);
    const index = JSON.parse(first['v2/discovery.json']!);
    expect(index.schemaVersion).toBe(2);
    expect(index.entries.map((entry: { id: string }) => entry.id)).toEqual(['chevening']);
    const entry = index.entries[0];
    expect(entry.card.name).toBe('Chevening Scholarship');
    expect(entry.card.requirements).toEqual([]);
    const detail = JSON.parse(first[entry.detailPath.replace('/assets/catalog/', '')]!);
    expect(detail.version).toBe(index.version);
    expect(detail.opportunity.id).toBe('chevening');
    expect(detail.opportunity.primaryProvider).toBe('fcdo');
    expect(detail.providers[0].website).toBe(provider.website);
    expect(detail.opportunity.verification.sourceUrls).toEqual(opportunity.verification.sourceUrls);
    await writeFile(
      join(source, 'research-history.json'),
      '{"privateStudentNote":"PRIVATE_SENTINEL"}',
    );
    expect(await build(source, output)).toEqual({ code: 0, stderr: '' });
    expect(await files(output)).toEqual(first);
    expect(JSON.stringify(first)).not.toContain('PRIVATE_SENTINEL');
  }));

for (const [name, change] of [
  [
    'missing name',
    (value: Record<string, unknown>) => {
      delete value.name;
    },
  ],
  [
    'missing description',
    (value: Record<string, unknown>) => {
      delete value.description;
    },
  ],
  [
    'missing countries',
    (value: Record<string, unknown>) => {
      value.destinations = [];
    },
  ],
  [
    'unknown country',
    (value: Record<string, unknown>) => {
      value.destinations = ['not-a-country'];
    },
  ],
  [
    'inherited country key',
    (value: Record<string, unknown>) => {
      value.destinations = ['constructor'];
    },
  ],
  [
    'missing evidence',
    (value: Record<string, unknown>) => {
      value.verification = { status: 'confirmed', sourceUrls: [] };
    },
  ],
  [
    'private data',
    (value: Record<string, unknown>) => {
      value.studentNotes = 'PRIVATE_SENTINEL';
    },
  ],
  [
    'research history',
    (value: Record<string, unknown>) => {
      value.researchHistory = ['PRIVATE_SENTINEL'];
    },
  ],
  [
    'unresolved Provider',
    (value: Record<string, unknown>) => {
      value.primaryProvider = 'missing';
    },
  ],
  [
    'unresolved additional Provider',
    (value: Record<string, unknown>) => {
      value.additionalProviders = ['missing'];
    },
  ],
  [
    'duplicate references',
    (value: Record<string, unknown>) => {
      value.additionalProviders = ['fcdo'];
    },
  ],
] as const)
  test(`blocks ${name} before replacing a usable publication`, () =>
    fixture(async (source, output) => {
      expect((await build(source, output)).code).toBe(0);
      const previous = await files(output);
      const invalid: Record<string, unknown> = structuredClone(opportunity);
      change(invalid);
      await writeFile(
        join(source, 'scholarships/chevening/opportunity.yaml'),
        JSON.stringify(invalid),
      );
      expect((await build(source, output)).code).not.toBe(0);
      expect(await files(output)).toEqual(previous);
    }));

for (const duplicate of ['providers/fcdo.yml', 'scholarships/chevening/opportunity.yml'])
  test(`blocks duplicate IDs in ${duplicate}`, () =>
    fixture(async (source, output) => {
      expect((await build(source, output)).code).toBe(0);
      const previous = await files(output);
      await writeFile(
        join(source, duplicate),
        JSON.stringify(duplicate.startsWith('providers') ? provider : opportunity),
      );
      expect((await build(source, output)).code).not.toBe(0);
      expect(await files(output)).toEqual(previous);
    }));

test('blocks private Opportunity IDs before replacing a usable publication', () =>
  fixture(async (source, output) => {
    expect((await build(source, output)).code).toBe(0);
    const previous = await files(output);
    await rename(join(source, 'scholarships/chevening'), join(source, 'scholarships/manual-test'));
    expect((await build(source, output)).code).not.toBe(0);
    expect(await files(output)).toEqual(previous);
  }));

test('blocks duplicate YAML keys before replacing a usable publication', () =>
  fixture(async (source, output) => {
    expect((await build(source, output)).code).toBe(0);
    const previous = await files(output);
    const duplicate = JSON.stringify(opportunity).replace('{', '{"primaryProvider":"absent",');
    await writeFile(join(source, 'scholarships/chevening/opportunity.yaml'), duplicate);
    expect((await build(source, output)).code).not.toBe(0);
    expect(await files(output)).toEqual(previous);
  }));

test('conflicting evidence needs two distinct source URLs', () =>
  fixture(async (source, output) => {
    const path = join(source, 'scholarships/chevening/opportunity.yaml');
    const publish = async (sourceUrls: string[]) => {
      await writeFile(
        path,
        JSON.stringify({
          ...opportunity,
          verification: { status: 'conflicting', sourceUrls, officialSourceUrls: sourceUrls },
        }),
      );
      return build(source, output);
    };
    const distinct = ['https://www.CHEVENING.org:443', opportunity.website];
    expect((await publish(distinct)).code).toBe(0);
    const previous = await files(output);
    const [entry] = JSON.parse(previous['v2/discovery.json']!).entries;
    const detail = JSON.parse(previous[entry.detailPath.replace('/assets/catalog/', '')]!);
    expect(detail.opportunity.verification.sourceUrls).toEqual(distinct);
    for (const sourceUrls of [
      [opportunity.website],
      [opportunity.website, opportunity.website],
      ['https://example.org', 'https://example.org/'],
      ['https://example.org/', 'https://EXAMPLE.org:443/'],
    ]) {
      expect((await publish(sourceUrls)).code).not.toBe(0);
      expect(await files(output)).toEqual(previous);
    }
  }));

test('never confirms an Opportunity from its Provider or secondary evidence', () =>
  fixture(async (source, output) => {
    const path = join(source, 'scholarships/chevening/opportunity.yaml');
    const verification = {
      status: 'unconfirmed',
      sourceUrls: ['https://example.org/scholarships'],
    };
    await writeFile(path, JSON.stringify({ ...opportunity, verification }));
    expect((await build(source, output)).code).toBe(0);
    const published = await files(output);
    const [entry] = JSON.parse(published['v2/discovery.json']!).entries;
    const detail = JSON.parse(published[entry.detailPath.replace('/assets/catalog/', '')]!);
    expect(entry.card.catalogSummary.verificationStatus).toBe('unconfirmed');
    expect(detail.card.catalog.verification.status).toBe('unconfirmed');
    expect(detail.card.catalog.verification.officialSourceUrls).toEqual([]);
    expect(detail.providers[0].verification.status).toBe('confirmed');
    await writeFile(
      path,
      JSON.stringify({ ...opportunity, verification: { ...verification, status: 'confirmed' } }),
    );
    expect((await build(source, output)).code).not.toBe(0);
    expect(await files(output)).toEqual(published);
  }));

test('publishes typed retained facts only when their content matches the owning record', () =>
  fixture(async (source, output) => {
    const urls = ['https://a.example/', 'https://b.example/'];
    const disputed = (
      field: string,
      previousValue: unknown,
      actual: unknown,
      alternative: unknown,
    ) => ({
      status: 'conflicting',
      sourceUrls: urls,
      officialSourceUrls: urls,
      conflicts: [
        {
          field,
          previousValue,
          claims: [
            { sourceUrl: urls[0], value: actual },
            { sourceUrl: urls[1], value: alternative },
          ],
        },
      ],
    });
    const dir = join(source, 'scholarships/chevening/rounds');
    await mkdir(dir);
    const ranking = { system: 'qs', rank: '10', rankNumber: 10, year: 2030, source: urls[0] };
    const university = { rankings: [ranking] },
      changed = { rankings: [{ ...ranking, rankNumber: 11 }] };
    const writeProvider = (prior: unknown) =>
      writeFile(
        join(source, 'providers/fcdo.yaml'),
        JSON.stringify({
          ...provider,
          university,
          verification: disputed('university', prior, university, changed),
        }),
      );
    await writeProvider(changed);
    await expect(buildCatalog(source, output)).rejects.toThrow();
    await writeProvider(university);
    const round = { name: 'Award', officialExistenceSources: urls };
    for (const [field, actual, other] of [
      ['rolling', true, false],
      ['documents', ['Passport', 'Transcript'], ['Transcript', 'Passport']],
      ['applicationWindow', { opens: '2030' }, { opens: '2030-01' }],
      ['milestones', [{ name: 'Review', date: '2030' }], [{ name: 'Review', date: '2031' }]],
    ] as const) {
      const write = (previous: unknown) =>
        writeFile(
          join(dir, 'award.yaml'),
          JSON.stringify({
            ...round,
            [field]: actual,
            verification: disputed(field, previous, actual, other),
          }),
        );
      await write(actual);
      expect(
        (await publishRounds(source, output)).rounds('chevening')[0].verification.conflicts[0]
          .previousValue,
      ).toEqual(actual);
      if (field === 'applicationWindow' || field === 'milestones') {
        const equivalent =
          field === 'applicationWindow'
            ? { opens: { date: '2030' } }
            : [{ name: 'Review', date: { date: '2030' } }];
        await write(equivalent);
        expect(
          (await publishRounds(source, output)).rounds('chevening')[0].verification.conflicts[0]
            .previousValue,
        ).toEqual(equivalent);
      }
      await write(other);
      await expect(buildCatalog(source, output)).rejects.toThrow();
      await write(String(actual));
      await expect(buildCatalog(source, output)).rejects.toThrow();
    }
    const documents = ['Passport'];
    await writeFile(
      join(dir, 'award.yaml'),
      JSON.stringify({
        ...round,
        documents,
        verification: disputed('documents', documents, documents, documents),
      }),
    );
    await expect(buildCatalog(source, output)).rejects.toThrow();
  }));

test('requires conflicting claims to match the disputed field even without a prior fact', () =>
  fixture(async (source, output) => {
    const urls = ['https://a.example/', 'https://b.example/'];
    const dir = join(source, 'scholarships/chevening/rounds');
    await mkdir(dir);
    const write = (field: string, first: unknown, second: unknown) =>
      writeFile(
        join(dir, 'award.yaml'),
        JSON.stringify({
          name: 'Award',
          officialExistenceSources: urls,
          rolling: false,
          verification: {
            status: 'conflicting',
            sourceUrls: urls,
            officialSourceUrls: urls,
            conflicts: [
              {
                field,
                claims: [
                  { sourceUrl: urls[0], value: first },
                  { sourceUrl: urls[1], value: second },
                ],
              },
            ],
          },
        }),
      );
    await write('rolling', false, true);
    const published = await publishRounds(source, output);
    expect(published.rounds('chevening')[0].rolling).toBe(false);
    const day = '2030-07-04';
    const timed = { date: day, time: '09:00', timeZone: 'Asia/Tokyo' };
    for (const other of ['2030-07', '2030-07-05', timed]) {
      await write('applicationWindow.closes', day, other);
      await buildCatalog(source, output);
    }
    await write('studyIntake', timed, { ...timed, timeZone: 'UTC' });
    await buildCatalog(source, output);
    const previous = await files(output);
    for (const [field, first, second] of [
      ['applicationWindow.closes', day, { date: day }],
      ['studyIntake', '2030', { date: '2030' }],
      ['applicationWindow', { closes: day }, { closes: { date: day } }],
      ['milestones', [{ name: 'Review', date: day }], [{ name: 'Review', date: { date: day } }]],
      [
        'milestones',
        [{ name: 'Review', period: { start: day } }],
        [{ name: 'Review', period: { start: { date: day } } }],
      ],
      ['rolling', false, 'false'],
      ['documents', ['Passport'], 'Transcript'],
      ['studyIntake', '2030', 'not a date'],
      ['constructor', 'A', 'B'],
      ['deadline', '2030', '2031'],
    ] as const) {
      await write(field, first, second);
      await expect(buildCatalog(source, output)).rejects.toThrow();
      expect(await files(output)).toEqual(previous);
    }
  }));

const clockDate = (time: string) => ({ date: '2030-07-04', time, timeZone: 'Asia/Tokyo' });
const clockFactCases: [string, string, (time: string) => unknown][] = [
  ['Round intake', 'studyIntake', clockDate],
  ['Round window opening', 'applicationWindow.opens', clockDate],
  ['Round window closing', 'applicationWindow.closes', clockDate],
  ['Round window', 'applicationWindow', (time) => ({ opens: clockDate(time) })],
  ['Round milestone', 'milestones', (time) => [{ name: 'Review', date: clockDate(time) }]],
  [
    'Round milestone period',
    'milestones',
    (time) => [{ name: 'Review', period: { start: clockDate(time) } }],
  ],
  ['Route opening', 'opens', clockDate],
  ['Route deadline', 'deadline', clockDate],
  ['Route milestone', 'milestones', (time) => [{ name: 'Review', date: clockDate(time) }]],
  [
    'Route milestone period',
    'milestones',
    (time) => [{ name: 'Review', period: { end: clockDate(time) } }],
  ],
];
for (const [name, field, fact] of clockFactCases) {
  test(`rejects clock-equivalent ${name} claims without replacing the publication`, () =>
    fixture(async (source, output) => {
      const urls = ['https://a.example/', 'https://b.example/'];
      const dir = join(source, 'scholarships/chevening/rounds');
      await mkdir(dir);
      const write = (second: string) => {
        const verification = {
          status: 'conflicting',
          sourceUrls: urls,
          officialSourceUrls: urls,
          conflicts: [
            {
              field,
              claims: [
                { sourceUrl: urls[0], value: fact('09:00') },
                { sourceUrl: urls[1], value: fact(second) },
              ],
            },
          ],
        };
        const round = {
          name: 'Award',
          officialExistenceSources: urls,
          verification: provider.verification,
        };
        return writeFile(
          join(dir, 'award.yaml'),
          JSON.stringify(
            name.startsWith('Route')
              ? { ...round, routes: [{ id: 'direct', name: 'Direct', verification }] }
              : { ...round, verification },
          ),
        );
      };
      await write('09:00:01');
      expect((await build(source, output)).code).toBe(0);
      const previous = await files(output);
      await write('09:00:00');
      expect((await build(source, output)).code).not.toBe(0);
      expect(await files(output)).toEqual(previous);
    }));

  test(`retains clock-equivalent ${name} facts with original published spelling`, () =>
    fixture(async (source, output) => {
      const urls = ['https://a.example/', 'https://b.example/'];
      const dir = join(source, 'scholarships/chevening/rounds');
      await mkdir(dir);
      for (const [current, prior] of [
        ['09:00', '09:00:00'],
        ['09:00:00', '09:00'],
        ['09:00:01', '09:00:01'],
      ]) {
        const verification = {
          status: 'conflicting',
          sourceUrls: urls,
          officialSourceUrls: urls,
          conflicts: [
            {
              field,
              previousValue: fact(prior!),
              claims: [
                { sourceUrl: urls[0], value: fact('09:00') },
                { sourceUrl: urls[1], value: fact('09:00:01') },
              ],
            },
          ],
        };
        const owner = field.startsWith('applicationWindow.')
          ? { applicationWindow: { [field.split('.')[1]!]: fact(current!) } }
          : { [field]: fact(current!) };
        const round = {
          name: 'Award',
          officialExistenceSources: urls,
          verification: provider.verification,
        };
        const record = name.startsWith('Route')
          ? { ...round, routes: [{ id: 'direct', name: 'Direct', ...owner, verification }] }
          : { ...round, ...owner, verification };
        await writeFile(join(dir, 'award.yaml'), JSON.stringify(record));
        expect((await publishRounds(source, output)).rounds('chevening')[0]).toMatchObject(record);
        const previous = await files(output);
        const invalid = {
          ...verification,
          conflicts: [{ ...verification.conflicts[0], previousValue: fact('09:00:02') }],
        };
        await writeFile(
          join(dir, 'award.yaml'),
          JSON.stringify(
            name.startsWith('Route')
              ? {
                  ...record,
                  routes: [{ id: 'direct', name: 'Direct', ...owner, verification: invalid }],
                }
              : { ...record, verification: invalid },
          ),
        );
        expect((await build(source, output)).code).not.toBe(0);
        expect(await files(output)).toEqual(previous);
      }
    }));
}

test('publishes retained Round and Route dates only at their original precision, time and zone', () =>
  fixture(async (source, output) => {
    const urls = ['https://a.example/', 'https://b.example/'];
    const claims = urls.map((sourceUrl, i) => ({
      sourceUrl,
      value: i ? '2030-07-04' : '2030-07-05',
    }));
    const disputed = (field: string, previousValue: unknown) => ({
      status: 'conflicting',
      sourceUrls: urls,
      officialSourceUrls: urls,
      conflicts: [{ field, previousValue, claims }],
    });
    const opens = { date: '2030-06' },
      closes = '2030-07-02';
    const deadline = { date: '2030-07-03', time: '09:00', timeZone: 'Asia/Tokyo' };
    const route = {
      id: 'direct',
      name: 'Direct',
      deadline,
      verification: disputed('Deadline', deadline),
    };
    const round = {
      name: 'Award',
      officialExistenceSources: urls,
      applicationWindow: { opens, closes },
      verification: disputed('applicationWindow.closes', closes),
      routes: [
        route,
        {
          id: 'local',
          name: 'Local',
          deadline: { date: deadline.date },
          verification: disputed('deadline', deadline.date),
        },
      ],
    };
    const dir = join(source, 'scholarships/chevening/rounds');
    await mkdir(dir);
    const write = (value: unknown) => writeFile(join(dir, 'award.yaml'), JSON.stringify(value));
    await write(round);
    expect((await publishRounds(source, output)).rounds('chevening')[0]).toMatchObject(round);
    await write({ ...round, verification: disputed('applicationWindow.opens', opens) });
    await buildCatalog(source, output);
    for (const prior of [
      deadline.date,
      { ...deadline, time: '10:00' },
      { ...deadline, timeZone: 'UTC' },
    ]) {
      await write({ ...round, routes: [{ ...route, verification: disputed('deadline', prior) }] });
      await expect(buildCatalog(source, output)).rejects.toThrow();
    }
    for (const field of [
      'applicationWindow.opens',
      'applicationWindow.closes',
      'applicationWindow.constructor',
    ]) {
      await write({ ...round, verification: disputed(field, '2030-06-01') });
      await expect(buildCatalog(source, output)).rejects.toThrow();
    }
  }));

test('blocks replacement of retained facts on Providers, Opportunities, Rounds and Routes', () =>
  fixture(async (source, output) => {
    const urls = ['https://a.example/', 'https://b.example/'];
    const disputed = (field: string, previousValue: string) => ({
      status: 'conflicting',
      sourceUrls: urls,
      officialSourceUrls: urls,
      conflicts: [
        {
          field,
          previousValue,
          claims: urls.map((sourceUrl, i) => ({ sourceUrl, value: i ? 'New' : 'Other' })),
        },
      ],
    });
    const round = {
      name: 'Award',
      officialExistenceSources: urls,
      verification: provider.verification,
    };
    const rounds = 'scholarships/chevening/rounds';
    await mkdir(join(source, rounds));
    await buildCatalog(source, output);
    const previous = await files(output);
    for (const [file, record] of [
      ['providers/fcdo.yaml', { ...provider, verification: disputed('name', 'Former name') }],
      [
        'scholarships/chevening/opportunity.yaml',
        { ...opportunity, verification: disputed('funding', 'Tuition') },
      ],
      [
        'scholarships/chevening/opportunity.yaml',
        { ...opportunity, verification: disputed('levels', 'S2') },
      ],
      [
        'scholarships/chevening/opportunity.yaml',
        { ...opportunity, verification: disputed('verification.status', 'conflicting') },
      ],
      [
        'scholarships/chevening/opportunity.yaml',
        { ...opportunity, verification: disputed('__proto__', 'unsafe') },
      ],
      [
        rounds + '/award.yaml',
        { ...round, funding: 'New', verification: disputed('Funding', 'Travel grant') },
      ],
      [
        rounds + '/award.yaml',
        {
          ...round,
          routes: [
            {
              id: 'university',
              name: 'University',
              deadline: '2023-12-14',
              verification: disputed('Deadline', '2023-12-10'),
            },
          ],
        },
      ],
    ] as const) {
      const path = join(source, file);
      await writeFile(path, JSON.stringify(record));
      await expect(buildCatalog(source, output)).rejects.toThrow();
      expect(await files(output)).toEqual(previous);
      if (file.startsWith(rounds)) await rm(path);
      else
        await writeFile(
          path,
          JSON.stringify(file.startsWith('providers') ? provider : opportunity),
        );
    }
  }));

test('publishes conflicting claims and the retained prior fact without choosing a source', () =>
  fixture(async (source, output) => {
    const sourceUrls = [
      'https://www.chevening.org/scholarships/',
      'https://www.chevening.org/scholarship/indonesia/',
    ];
    const conflicts = [
      {
        field: 'funding',
        previousValue: 'Full funding',
        claims: [
          { sourceUrl: sourceUrls[0], value: 'Full funding' },
          { sourceUrl: sourceUrls[1], value: 'Partial funding' },
        ],
      },
    ];
    await writeFile(
      join(source, 'scholarships/chevening/opportunity.yaml'),
      JSON.stringify({
        ...opportunity,
        verification: {
          status: 'conflicting',
          sourceUrls,
          officialSourceUrls: sourceUrls,
          conflicts,
          lastCheckedAt: '2026-12-24',
          lastVerifiedAt: '2020-01-01',
        },
      }),
    );
    expect(await build(source, output)).toEqual({ code: 0, stderr: '' });
    const published = await files(output);
    const [entry] = JSON.parse(published['v2/discovery.json']!).entries;
    const detail = JSON.parse(published[entry.detailPath.replace('/assets/catalog/', '')]!);
    expect(detail.card.funding).toBe('Full funding');
    expect(detail.card.catalog.verification.conflicts).toEqual(conflicts);
    expect(detail.card.catalog.verification.lastVerifiedAt).toBe('2020-01-01');
  }));

test('publishes unchanged, failed and successful checks separately from old official verification', () =>
  fixture(async (source, output) => {
    for (const [lastCheckOutcome, lastCheckedAt, lastVerifiedAt] of [
      ['unchanged', '2026-12-20', '2020-01-01'],
      ['failed', '2026-12-21', '2020-01-01'],
      ['verified', '2026-12-22', '2026-12-22'],
    ]) {
      await writeFile(
        join(source, 'scholarships/chevening/opportunity.yaml'),
        JSON.stringify({
          ...opportunity,
          verification: {
            ...opportunity.verification,
            lastCheckOutcome,
            lastCheckedAt,
            lastVerifiedAt,
          },
        }),
      );
      expect(await build(source, output)).toEqual({ code: 0, stderr: '' });
      const published = await files(output);
      const [entry] = JSON.parse(published['v2/discovery.json']!).entries;
      const detail = JSON.parse(published[entry.detailPath.replace('/assets/catalog/', '')]!);
      expect(detail.card.funding).toBe('Full funding');
      expect(detail.card.catalog.verification).toMatchObject({
        status: 'confirmed',
        lastCheckOutcome,
        lastCheckedAt,
        lastVerifiedAt,
      });
      expect(detail.providers[0].verification.lastCheckedAt).toBeUndefined();
    }
  }));

for (const [name, evidence] of [
  [
    'conflict without two official sources',
    {
      status: 'conflicting',
      sourceUrls: ['https://a.example/', 'https://b.example/'],
      officialSourceUrls: ['https://a.example/'],
    },
  ],
  [
    'official link not cited',
    { ...opportunity.verification, officialSourceUrls: ['https://other.example/'] },
  ],
  [
    'verification after check',
    { ...opportunity.verification, lastCheckedAt: '2026-12-20', lastVerifiedAt: '2026-12-21' },
  ],
  ['verification without check', { ...opportunity.verification, lastVerifiedAt: '2026-12-20' }],
  ['check outcome without date', { ...opportunity.verification, lastCheckOutcome: 'failed' }],
  [
    'successful check without matching verification',
    {
      ...opportunity.verification,
      lastCheckOutcome: 'verified',
      lastCheckedAt: '2026-12-20',
      lastVerifiedAt: '2020-01-01',
    },
  ],
  [
    'conflict outcome with confirmed facts',
    { ...opportunity.verification, lastCheckOutcome: 'conflicting', lastCheckedAt: '2026-12-20' },
  ],
  [
    'secondary conflict claims',
    {
      status: 'conflicting',
      sourceUrls: [
        'https://a.example/',
        'https://b.example/',
        'https://c.example/',
        'https://d.example/',
      ],
      officialSourceUrls: ['https://a.example/', 'https://b.example/'],
      conflicts: [
        {
          field: 'funding',
          claims: [
            { sourceUrl: 'https://c.example/', value: 'Full' },
            { sourceUrl: 'https://d.example/', value: 'Partial' },
          ],
        },
      ],
    },
  ],
  [
    'uncited conflict claim',
    {
      status: 'conflicting',
      sourceUrls: ['https://a.example/', 'https://b.example/'],
      officialSourceUrls: ['https://a.example/', 'https://b.example/'],
      conflicts: [
        {
          field: 'funding',
          claims: [
            { sourceUrl: 'https://a.example/', value: 'Full' },
            { sourceUrl: 'https://c.example/', value: 'Partial' },
          ],
        },
      ],
    },
  ],
  [
    'identical conflict claims',
    {
      status: 'conflicting',
      sourceUrls: ['https://a.example/', 'https://b.example/'],
      officialSourceUrls: ['https://a.example/', 'https://b.example/'],
      conflicts: [
        {
          field: 'funding',
          claims: [
            { sourceUrl: 'https://a.example/', value: 'Full' },
            { sourceUrl: 'https://b.example/', value: 'Full' },
          ],
        },
      ],
    },
  ],
  [
    'conflict claims with confirmed status',
    {
      ...opportunity.verification,
      conflicts: [
        {
          field: 'funding',
          claims: [
            { sourceUrl: opportunity.website, value: 'Full' },
            { sourceUrl: 'https://b.example/', value: 'Partial' },
          ],
        },
      ],
    },
  ],
] as const)
  test(`blocks invalid evidence: ${name}`, () =>
    fixture(async (source, output) => {
      expect((await build(source, output)).code).toBe(0);
      const previous = await files(output);
      await writeFile(
        join(source, 'scholarships/chevening/opportunity.yaml'),
        JSON.stringify({ ...opportunity, verification: evidence }),
      );
      expect((await build(source, output)).code).not.toBe(0);
      expect(await files(output)).toEqual(previous);
    }));

test('publishes a standalone University without inventing admissions, even without Scholarships', () =>
  fixture(async (source, output) => {
    await rm(join(source, 'scholarships'), { recursive: true });
    await mkdir(join(source, 'scholarships'));
    await writeFile(
      join(source, 'providers/example-university.yaml'),
      JSON.stringify({
        name: 'Example University',
        website: 'https://example.edu/',
        logo: 'oxford.png',
        country: 'uk',
        description: 'A university in Example City.',
        verification: provider.verification,
        university: {
          city: 'Example City',
          rankings: [
            {
              system: 'qs',
              rank: '4',
              rankNumber: 4,
              year: 2027,
              source: 'https://example.edu/ranking',
            },
          ],
        },
      }),
    );
    expect(await build(source, output)).toEqual({ code: 0, stderr: '' });
    const published = await files(output);
    const index = JSON.parse(published['v2/discovery.json']!);
    expect(index.entries.map((entry: { id: string }) => entry.id)).toEqual(['example-university']);
    const detail = JSON.parse(
      published[index.entries[0].detailPath.replace('/assets/catalog/', '')]!,
    );
    expect(detail.provider.id).toBe('example-university');
    expect(detail.opportunity).toBeUndefined();
    expect(detail.card).toMatchObject({
      type: 'university',
      city: 'Example City',
      qsRank: '4',
      levels: [],
      requirements: [],
      url: 'https://example.edu/',
    });
    expect(detail.card.catalog.applicationMethod).toBeUndefined();
    expect(detail.card.funding).toBe('');
  }));

test('rebuilds every listing when a shared primary or additional Provider changes', () =>
  fixture(async (source, output) => {
    await writeFile(
      join(source, 'providers/partner.yaml'),
      JSON.stringify({ ...provider, name: 'Partner' }),
    );
    await mkdir(join(source, 'scholarships/second'));
    await writeFile(
      join(source, 'scholarships/second/opportunity.yaml'),
      JSON.stringify({
        ...opportunity,
        name: 'Second Scholarship',
        primaryProvider: 'partner',
        additionalProviders: ['fcdo'],
      }),
    );
    expect((await build(source, output)).code).toBe(0);
    const first = await files(output);
    await writeFile(
      join(source, 'providers/fcdo.yaml'),
      JSON.stringify({
        ...provider,
        name: 'Updated shared Provider',
        website: 'https://example.org/',
        description: 'Shared description',
        logo: 'oxford.png',
      }),
    );
    expect(await build(source, output)).toEqual({ code: 0, stderr: '' });
    const published = await files(output);
    const index = JSON.parse(published['v2/discovery.json']!);
    expect(index.version).not.toBe(JSON.parse(first['v2/discovery.json']!).version);
    expect(index.entries).toHaveLength(2);
    for (const entry of index.entries) {
      expect(entry.card.provider).toContain('Updated shared Provider');
      const detail = JSON.parse(published[entry.detailPath.replace('/assets/catalog/', '')]!);
      expect(detail.providers.find((value: { id: string }) => value.id === 'fcdo')).toMatchObject({
        name: 'Updated shared Provider',
        website: 'https://example.org/',
        description: 'Shared description',
        logo: 'oxford.png',
      });
    }
  }));

test('publishes a University with only a name, official website, type and evidence', () =>
  fixture(async (source, output) => {
    await writeFile(
      join(source, 'providers/minimal.yaml'),
      JSON.stringify({
        name: 'Minimal University',
        website: 'https://example.edu/',
        university: {},
        verification: provider.verification,
      }),
    );
    expect((await build(source, output)).code).toBe(0);
    const published = await files(output);
    const entry = JSON.parse(published['v2/discovery.json']!).entries.find(
      (value: { id: string }) => value.id === 'minimal',
    );
    expect(entry.card).toMatchObject({
      name: 'Minimal University',
      type: 'university',
      country: '',
      levels: [],
      summary: '',
    });
  }));

for (const [name, change] of [
  [
    'private Provider ID',
    async (source: string) => {
      await rename(join(source, 'providers/fcdo.yaml'), join(source, 'providers/manual-fcdo.yaml'));
    },
  ],
  [
    'Provider/Opportunity ID collision',
    async (source: string) => {
      await writeFile(
        join(source, 'providers/chevening.yaml'),
        JSON.stringify({ ...provider, university: {} }),
      );
    },
  ],
  [
    'invalid Provider country',
    async (source: string) => {
      await writeFile(
        join(source, 'providers/fcdo.yaml'),
        JSON.stringify({ ...provider, country: 'unknown' }),
      );
    },
  ],
  [
    'missing Provider logo',
    async (source: string) => {
      await writeFile(
        join(source, 'providers/fcdo.yaml'),
        JSON.stringify({ ...provider, logo: 'nonexistent-logo.png' }),
      );
    },
  ],
] as const)
  test(`blocks ${name} before replacing a usable publication`, () =>
    fixture(async (source, output) => {
      expect((await build(source, output)).code).toBe(0);
      const previous = await files(output);
      await change(source);
      expect((await build(source, output)).code).not.toBe(0);
      expect(await files(output)).toEqual(previous);
    }));

test('blocks a Provider without an official website', () =>
  fixture(async (source, output) => {
    await writeFile(
      join(source, 'providers/fcdo.yaml'),
      JSON.stringify({ ...provider, website: '' }),
    );
    expect((await build(source, output)).code).not.toBe(0);
  }));

for (const applicationMethod of [
  'separate-application',
  'automatic-consideration',
  'nomination',
  'unknown',
])
  test(`publishes the explicit funding method: ${applicationMethod}`, () =>
    fixture(async (source, output) => {
      await writeFile(
        join(source, 'scholarships/chevening/opportunity.yaml'),
        JSON.stringify({ ...opportunity, applicationMethod }),
      );
      expect((await build(source, output)).code).toBe(0);
      const published = await files(output);
      const [entry] = JSON.parse(published['v2/discovery.json']!).entries;
      expect(entry.card.catalogSummary.applicationMethod).toBe(applicationMethod);
      const detail = JSON.parse(published[entry.detailPath.replace('/assets/catalog/', '')]!);
      expect(detail.opportunity.applicationMethod).toBe(applicationMethod);
    }));

test('rejects admissions with a non-University primary Provider before replacing the release', () =>
  fixture(async (source, output) => {
    expect((await build(source, output)).code).toBe(0);
    const previous = await files(output);
    await mkdir(join(source, 'admissions/graduate'), { recursive: true });
    const { funding: _funding, applicationMethod: _method, ...admission } = opportunity;
    await writeFile(
      join(source, 'admissions/graduate/opportunity.yaml'),
      JSON.stringify(admission),
    );
    expect((await build(source, output)).code).not.toBe(0);
    expect(await files(output)).toEqual(previous);
  }));

test('rejects identities shared between admissions and scholarships', () =>
  fixture(async (source, output) => {
    expect((await build(source, output)).code).toBe(0);
    const previous = await files(output);
    await writeFile(
      join(source, 'providers/university.yaml'),
      JSON.stringify({ ...provider, university: {} }),
    );
    await mkdir(join(source, 'admissions/chevening'), { recursive: true });
    const { funding: _funding, applicationMethod: _method, ...admission } = opportunity;
    await writeFile(
      join(source, 'admissions/chevening/opportunity.yaml'),
      JSON.stringify({ ...admission, primaryProvider: 'university' }),
    );
    expect((await build(source, output)).code).not.toBe(0);
    expect(await files(output)).toEqual(previous);
  }));

for (const [field, id] of [
  ['eligibleUniversities', 'fcdo'],
  ['eligibleUniversities', 'chevening'],
  ['eligibleUniversities', 'missing'],
  ['relatedAdmissions', 'fcdo'],
  ['relatedAdmissions', 'chevening'],
  ['relatedAdmissions', 'missing'],
] as const)
  test(`blocks wrong or dangling ${field}: ${id} without replacing the release`, () =>
    fixture(async (source, output) => {
      expect((await build(source, output)).code).toBe(0);
      const previous = await files(output);
      await writeFile(
        join(source, 'scholarships/chevening/opportunity.yaml'),
        JSON.stringify({ ...opportunity, [field]: [id] }),
      );
      expect((await build(source, output)).code).not.toBe(0);
      expect(await files(output)).toEqual(previous);
    }));

test('publishes admission processes and linked automatic funding as distinct Opportunities without Rounds', () =>
  fixture(async (source, output) => {
    await writeFile(
      join(source, 'providers/university.yaml'),
      JSON.stringify({ ...provider, name: 'University', country: 'uk', university: {} }),
    );
    await mkdir(join(source, 'admissions/graduate'), { recursive: true });
    const { funding: _funding, applicationMethod: _method, ...common } = opportunity;
    const admission = {
      ...common,
      name: 'Graduate admissions',
      primaryProvider: 'university',
      destinations: ['uk', 'japan'],
    };
    await writeFile(
      join(source, 'admissions/graduate/opportunity.yaml'),
      JSON.stringify(admission),
    );
    await writeFile(
      join(source, 'scholarships/chevening/opportunity.yaml'),
      JSON.stringify({
        ...opportunity,
        primaryProvider: 'university',
        applicationMethod: 'automatic-consideration',
        eligibleUniversities: ['university'],
        relatedAdmissions: ['graduate'],
        eligibleNationalities: ['indonesia'],
      }),
    );
    expect(await build(source, output)).toEqual({ code: 0, stderr: '' });
    const published = await files(output);
    const index = JSON.parse(published['v2/discovery.json']!);
    expect(index.entries.map((entry: { id: string }) => entry.id).sort()).toEqual([
      'chevening',
      'graduate',
      'university',
    ]);
    const admissionEntry = index.entries.find((entry: { id: string }) => entry.id === 'graduate');
    expect(admissionEntry.card.catalogSummary).toMatchObject({
      kind: 'admission',
      destinations: ['uk', 'japan'],
      providerCountries: ['uk'],
      destinationsComplete: false,
    });
    const entry = index.entries.find((entry: { id: string }) => entry.id === 'chevening');
    const detail = JSON.parse(published[entry.detailPath.replace('/assets/catalog/', '')]!);
    expect(detail.card.catalog.eligibleUniversities).toEqual([
      { id: 'university', name: 'University' },
    ]);
    expect(detail.card.catalog.relatedAdmissions).toEqual([
      { id: 'graduate', name: 'Graduate admissions' },
    ]);
    expect(detail.card.catalogSummary).toMatchObject({
      applicationMethod: 'automatic-consideration',
      eligibleNationalities: ['indonesia'],
    });
    expect(detail.opportunity.rounds).toBeUndefined();
  }));
