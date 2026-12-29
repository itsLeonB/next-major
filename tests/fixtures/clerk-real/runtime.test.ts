import { expect, test } from 'bun:test';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runtimeControl, withD1Controls } from './runtime';

test('local runtime controls use the supplied isolated D1, reject bad commands, and close after failure', async () => {
  const root = await mkdtemp(join(tmpdir(), 'nextmajor-controls-'));
  const socket = join(root, 'control.sock');
  const statements: string[] = [];
  const publications: string[] = [];
  const db = {
    prepare(sql: string) {
      statements.push(sql);
      return {
        async all() {
          return { results: [{ id: 'owned-plan' }], success: true };
        },
      };
    },
  };
  try {
    await expect(
      withD1Controls(
        socket,
        db as unknown as D1Database,
        async (mode) => {
          publications.push(mode);
        },
        async () => {
          expect((await stat(socket)).mode & 0o077).toBe(0);
          await expect(
            withD1Controls(
              socket,
              db as unknown as D1Database,
              async () => {},
              async () => {},
            ),
          ).rejects.toThrow();
          expect(await runtimeControl('sql', 'SELECT id FROM plans', socket)).toEqual([
            { results: [{ id: 'owned-plan' }], success: true },
          ]);
          await runtimeControl('publish', 'retire', socket);
          await expect(runtimeControl('publish', 'invalid', socket)).rejects.toThrow(
            'Real-auth runtime command failed',
          );
          await expect(
            runtimeControl('unknown' as 'sql', 'DELETE FROM plans', socket),
          ).rejects.toThrow('Real-auth runtime command failed');
          expect(statements).toEqual(['SELECT id FROM plans']);
          expect(publications).toEqual(['retire']);
          throw Error('test body failed');
        },
      ),
    ).rejects.toThrow('test body failed');
    await expect(stat(socket)).rejects.toThrow();
    await expect(runtimeControl('sql', 'SELECT 1', socket)).rejects.toThrow();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('a failed trigger cleanup redacts the DB error and stops further commands', async () => {
  const root = await mkdtemp(join(tmpdir(), 'nextmajor-controls-'));
  const socket = join(root, 'control.sock');
  const statements: string[] = [];
  const db = {
    prepare(statement: string) {
      statements.push(statement);
      throw Error('private DB error');
    },
  };
  try {
    await withD1Controls(
      socket,
      db as unknown as D1Database,
      async () => {},
      async () => {
        const drop = '  DROP TRIGGER IF EXISTS reject_publication';
        await expect(runtimeControl('sql', drop, socket)).rejects.toThrow(
          'Real-auth runtime command failed',
        );
        await expect(runtimeControl('sql', 'SELECT 1', socket)).rejects.toThrow(
          'Real-auth runtime command failed',
        );
        expect(statements).toEqual([drop]);
      },
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('failed Catalog restore blocks all further commands in this runtime', async () => {
  const root = await mkdtemp(join(tmpdir(), 'nextmajor-controls-'));
  const socket = join(root, 'control.sock');
  const db = {
    prepare() {
      throw Error('must not query after failed restore');
    },
  };
  try {
    await withD1Controls(
      socket,
      db as unknown as D1Database,
      async () => {
        throw Error('restore failed');
      },
      async () => {
        await expect(runtimeControl('publish', 'restore', socket)).rejects.toThrow();
        await expect(runtimeControl('sql', 'SELECT 1', socket)).rejects.toThrow(
          'Real-auth runtime command failed',
        );
      },
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
