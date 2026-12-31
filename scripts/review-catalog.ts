import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { parse } from 'yaml';
import { z } from 'zod';
import { buildCatalog } from './build-catalog';
import { staticLogo } from './catalog-assets';
import { httpsURL } from '../src/features/catalog/source';

type Value = null | boolean | number | string | Value[] | { [key: string]: Value };
type Evidence = Value | undefined;
type Side = { present: boolean; value?: Value; evidence?: Evidence };
type Field = { path: string; before: Side; after: Side };
type Change = {
  beforePath: string | null;
  afterPath: string | null;
  before: Value;
  after: Value;
  fields: Field[];
};
function json(value: unknown) {
  return JSON.stringify(value, null, 2).replaceAll('`', '\\u0060');
}
const catalog = 'assets/catalog';
const supportPaths = ['assets/countries.json', 'assets/logos_embedded.json'];
const paths = [catalog, `:(exclude)${catalog}/generated`, ...supportPaths];

async function gitBytes(...args: string[]) {
  const child = Bun.spawn(['git', ...args], { stdout: 'pipe', stderr: 'pipe' });
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).arrayBuffer(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  if (code) throw new Error(`git ${args[0]} failed: ${stderr}`);
  return stdout;
}
async function git(...args: string[]) {
  return new TextDecoder().decode(await gitBytes(...args));
}
function object(value: Value | undefined): value is { [key: string]: Value } {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function fields(
  isCatalog: boolean,
  before: Value | undefined,
  after: Value | undefined,
  path = '',
  oldEvidence?: Evidence,
  newEvidence?: Evidence,
): Field[] {
  if (isDeepStrictEqual(before, after)) return [];
  if (isCatalog && object(before) && before.verification) oldEvidence = before.verification;
  if (isCatalog && object(after) && after.verification) newEvidence = after.verification;
  if (
    (object(before) || before === undefined) &&
    (object(after) || after === undefined) &&
    (before || after)
  ) {
    const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])].sort();
    if (keys.length)
      return keys.flatMap((key) =>
        fields(
          isCatalog,
          before && Object.hasOwn(before, key) ? before[key] : undefined,
          after && Object.hasOwn(after, key) ? after[key] : undefined,
          `${path}/${key.replaceAll('~', '~0').replaceAll('/', '~1')}`,
          oldEvidence,
          newEvidence,
        ),
      );
  }
  if (
    (Array.isArray(before) || before === undefined) &&
    (Array.isArray(after) || after === undefined) &&
    (before || after)
  ) {
    const length = Math.max(before?.length ?? 0, after?.length ?? 0);
    if (length)
      return Array.from({ length }, (_, index) =>
        fields(
          isCatalog,
          before?.[index],
          after?.[index],
          `${path}/${index}`,
          oldEvidence,
          newEvidence,
        ),
      ).flat();
  }
  const side = (value: Value | undefined, evidence: Evidence): Side =>
    value === undefined ? { present: false } : { present: true, value, evidence };
  const result = [{ path, before: side(before, oldEvidence), after: side(after, newEvidence) }];
  // Keep the scalar transition and also enumerate the container's leaves.
  if (before !== undefined && after !== undefined) {
    if (before && typeof before === 'object' && Object.keys(before).length)
      result.push(...fields(isCatalog, before, undefined, path, oldEvidence));
    if (after && typeof after === 'object' && Object.keys(after).length)
      result.push(...fields(isCatalog, undefined, after, path, undefined, newEvidence));
  }
  return result;
}
function conflicting(value: Value | undefined): boolean {
  if (!value || typeof value !== 'object') return false;
  if (object(value) && object(value.verification) && value.verification.status === 'conflicting')
    return true;
  return Object.values(value).some(conflicting);
}
function routeIds(record: Value | undefined) {
  const routes = object(record) && Array.isArray(record.routes) ? record.routes : [];
  return new Set(routes.filter(object).map((route) => route.id));
}
function identity(path: string) {
  return path.replace(/\.ya?ml$/, '').replace(/\/opportunity$/, '');
}

async function snapshot(revision: string, directory: string) {
  const records = new Map<string, Value>();
  const errors: string[] = [];
  const tree = Buffer.from(
    await gitBytes('ls-tree', '-r', '-z', revision, '--', catalog, ...supportPaths),
  );
  const generated = Buffer.from(`${catalog}/generated/`);
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const entries: { path: string; blob?: string }[] = [];
  for (let start = 0; start < tree.length;) {
    const end = tree.indexOf(0, start);
    if (end < 0) throw new Error('Invalid git ls-tree response');
    const raw = tree.subarray(start, end);
    start = end + 1;
    if (!raw.length) continue;
    const separator = raw.indexOf(9);
    if (separator < 0) throw new Error('Invalid git ls-tree response');
    const path = raw.subarray(separator + 1);
    if (path.subarray(0, generated.length).equals(generated)) continue;
    entries.push({
      path: decoder.decode(path),
      blob: /^(?:100644|100755) blob ([a-f0-9]+)$/.exec(
        raw.subarray(0, separator).toString('latin1'),
      )?.[1],
    });
  }
  const input = entries
    .filter((entry) => entry.blob)
    .map((entry) => entry.blob + '\n')
    .join('');
  const child = Bun.spawn(['git', 'cat-file', '--batch'], {
    stdin: new Blob([input]),
    stdout: 'pipe',
    stderr: 'pipe',
  });
  const stderr = new Response(child.stderr).text();
  const reader = child.stdout.getReader();
  let chunk: Uint8Array = new Uint8Array(0);
  let offset = 0;
  async function available(): Promise<boolean> {
    if (offset < chunk.length) return true;
    const next = await reader.read();
    chunk = next.value ?? new Uint8Array(0);
    offset = 0;
    if (next.done) {
      const code = await child.exited;
      if (code) throw new Error(`git cat-file failed: ${await stderr}`);
      return false;
    }
    return chunk.length > 0 || available();
  }
  async function byte() {
    return (await available()) ? chunk[offset++]! : null;
  }
  try {
    for (const { path, blob } of entries) {
      if (!blob) {
        errors.push(`${path}: expected a regular file`);
        continue;
      }
      const invalid = () => new Error(`Invalid git cat-file response for ${path}`);
      const headerBytes: number[] = [];
      for (let value; (value = await byte()) !== 10;) {
        if (value === null || value > 127 || headerBytes.length >= 128) throw invalid();
        headerBytes.push(value);
      }
      const header = String.fromCharCode(...headerBytes).split(' ');
      const size = Number(header[2]);
      if (
        header.length !== 3 ||
        header[0] !== blob ||
        header[1] !== 'blob' ||
        !/^\d+$/.test(header[2]!) ||
        !Number.isSafeInteger(size) ||
        size < 0
      )
        throw invalid();
      const raw = Buffer.allocUnsafe(size);
      for (let written = 0; written < size;) {
        if (!(await available())) throw invalid();
        const length = Math.min(size - written, chunk.length - offset);
        raw.set(chunk.subarray(offset, offset + length), written);
        offset += length;
        written += length;
      }
      if ((await byte()) !== 10) throw invalid();
      if (supportPaths.includes(path)) {
        try {
          records.set(path, JSON.parse(new TextDecoder().decode(raw)));
        } catch (error) {
          errors.push(`${path}: ${String(error)}`);
        }
        continue;
      }
      const target = resolve(directory, path);
      if (!target.startsWith(resolve(directory) + sep))
        throw new Error(`Unsafe Catalog path: ${path}`);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, raw);
      if (/\.ya?ml$/.test(path)) {
        try {
          records.set(path, parse(new TextDecoder().decode(raw), { uniqueKeys: true }) as Value);
        } catch (error) {
          errors.push(`${path}: ${String(error)}`);
        }
      }
    }
    if ((await byte()) !== null) throw new Error('Unexpected trailing git cat-file output');
  } finally {
    if (child.exitCode === null) child.kill('SIGKILL');
    try {
      await reader.cancel();
    } finally {
      await Promise.all([child.exited, stderr]);
    }
  }
  try {
    const data = (path: string) => {
      const value = records.get(path);
      if (value === undefined) throw new Error(`Missing or unreadable support data: ${path}`);
      return value;
    };
    const countries = z
      .record(
        z.string(),
        z.object({
          en: z.string().min(1),
          teachingLanguages: z.array(z.string().trim().min(1)).optional(),
          teachingLanguageSources: z.array(httpsURL).optional(),
        }),
      )
      .parse(data(supportPaths[0]!));
    const registry = data(supportPaths[1]!);
    if (!object(registry)) throw new Error('Expected a logo registry object');
    const logos = z.record(z.string(), z.object({ data_uri: z.string() })).parse(registry);
    // Zod drops __proto__ from its output. Check every original key.
    for (const name of Object.keys(registry)) staticLogo(name, logos);
    await buildCatalog(join(directory, catalog), join(directory, 'validated'), {
      countries,
      logos,
    });
  } catch (error) {
    errors.push(String(error));
  }
  return { records, validation: { valid: errors.length === 0, errors } };
}

export async function reviewCatalog(baseRef: string, headRef: string, output: string) {
  // Pin both refs before reading any content; never execute code from a proposal.
  const base = (
    await git('rev-parse', '--verify', '--end-of-options', `${baseRef}^{commit}`)
  ).trim();
  const head = (
    await git('rev-parse', '--verify', '--end-of-options', `${headRef}^{commit}`)
  ).trim();
  const scratch = await mkdtemp(join(tmpdir(), 'nextmajor-review-'));
  try {
    const old = await snapshot(base, join(scratch, 'base'));
    const next = await snapshot(head, join(scratch, 'head'));
    const raw = await git(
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
      ...paths,
    );
    const names = (
      await git('diff', '--name-status', '-z', '--find-renames', '-l0', base, head, '--', ...paths)
    ).split('\0');
    const renames = new Map<string, string>();
    for (let i = 0; i < names.length && names[i];) {
      const status = names[i++]!;
      const from = names[i++]!;
      if (status.startsWith('R')) {
        const to = names[i++]!;
        if (
          !supportPaths.includes(from) &&
          !supportPaths.includes(to) &&
          old.records.has(from) &&
          next.records.has(to)
        )
          renames.set(from, to);
      }
    }
    const groups = {
      additions: [] as Change[],
      removals: [] as Change[],
      identityChanges: [] as Change[],
      conflicts: [] as Change[],
      verificationOnly: [] as Change[],
      modifications: [] as Change[],
    };
    const used = new Set(renames.values());
    for (const path of [...new Set([...old.records.keys(), ...next.records.keys()])].sort()) {
      if (used.has(path)) continue;
      const newPath = renames.get(path) ?? path;
      if (newPath !== path) used.add(newPath);
      const before = old.records.get(path);
      const after = next.records.get(newPath);
      const isCatalog = !supportPaths.includes(path);
      const changes = fields(isCatalog, before, after);
      const oldIds = routeIds(before);
      const newIds = routeIds(after);
      const renamed =
        isCatalog &&
        (identity(path) !== identity(newPath) ||
          ([...oldIds].some((id) => !newIds.has(id)) && [...newIds].some((id) => !oldIds.has(id))));
      if (!changes.length && !renamed) continue;
      const entry = {
        beforePath: before === undefined ? null : path,
        afterPath: after === undefined ? null : newPath,
        before: before ?? null,
        after: after ?? null,
        fields: changes,
      };
      const verificationOnly =
        isCatalog &&
        changes.every(
          (field) =>
            field.path.startsWith('/officialExistenceSources/') ||
            field.path.split('/').includes('verification'),
        );
      const group = renamed
        ? 'identityChanges'
        : before === undefined
          ? 'additions'
          : after === undefined
            ? 'removals'
            : verificationOnly
              ? 'verificationOnly'
              : 'modifications';
      groups[group].push(entry);
      if (isCatalog && (conflicting(before) || conflicting(after))) groups.conflicts.push(entry);
    }
    const report = {
      schemaVersion: 1,
      base,
      head,
      rawDiff: 'raw.diff',
      validation: { base: old.validation, head: next.validation },
      ...groups,
    };
    await mkdir(output, { recursive: true });
    await writeFile(join(output, 'raw.diff'), raw);
    await writeFile(join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    await writeFile(
      join(output, 'report.md'),
      `# Catalog review\n\nBase: \`${base}\`\n\nHead: \`${head}\`\n\n[Raw diff](raw.diff) · [Full report](report.json)\n\n` +
        `Validation: ${old.validation.valid && next.validation.valid ? 'PASS' : 'FAIL: do not publish'}\n\n` +
        Object.entries(report.validation)
          .map(
            ([side, result]) =>
              `## ${side} validation\n\n${result.valid ? 'PASS' : '````json\n' + json(result.errors) + '\n````'}\n\n`,
          )
          .join('') +
        Object.entries(groups)
          .map(
            ([name, entries]) =>
              `## ${name} (${entries.length})\n\n` +
              entries.map((entry) => '````json\n' + json(entry) + '\n````\n\n').join(''),
          )
          .join(''),
    );
    return old.validation.valid && next.validation.valid;
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const [base, head, output] = process.argv.slice(2);
  if (!base || !head || !output || process.argv.length !== 5)
    throw new Error('Usage: bun run catalog:review <base> <head> <output-directory>');
  if (!(await reviewCatalog(base, head, resolve(output)))) process.exitCode = 1;
}
