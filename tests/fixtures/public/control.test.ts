import { expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withD1Controls } from '../clerk-real/runtime';
import { sql } from './control';

test('public reset uses only its own build socket under an alternate TMPDIR', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'alternate-'));
  const root = await mkdtemp(join(temp, 'nextmajor-import-build-'));
  const socket = join(root, 'control.sock');
  const previous = {
    TMPDIR: process.env.TMPDIR,
    NEXTMAJOR_FIXTURE_SOCKET: process.env.NEXTMAJOR_FIXTURE_SOCKET,
    NEXTMAJOR_PUBLIC_RESULTS: process.env.NEXTMAJOR_PUBLIC_RESULTS,
  };
  const statements: string[] = [];
  const db = {
    prepare(command: string) {
      statements.push(command);
      return {
        async all() {
          return { results: [], success: true };
        },
      };
    },
  };
  try {
    process.env.TMPDIR = temp;
    process.env.NEXTMAJOR_FIXTURE_SOCKET = socket;
    await withD1Controls(
      socket,
      db as unknown as D1Database,
      async () => {},
      async () => {
        process.env.NEXTMAJOR_PUBLIC_RESULTS = join(root, 'results');
        await sql('DELETE FROM tasks');
        process.env.NEXTMAJOR_PUBLIC_RESULTS = join(
          temp,
          'nextmajor-import-build-other',
          'results',
        );
        await expect(sql('DELETE FROM plans')).rejects.toThrow('Owned fixture IPC is required');
        process.env.NEXTMAJOR_PUBLIC_RESULTS = join(root, 'results');
        process.env.TMPDIR = root;
        await expect(sql('DELETE FROM awards')).rejects.toThrow('Owned fixture IPC is required');
        expect(statements).toEqual(['DELETE FROM tasks']);
      },
    );
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await rm(temp, { recursive: true, force: true });
  }
});
