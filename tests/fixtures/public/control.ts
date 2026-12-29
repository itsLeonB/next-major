import { request } from 'node:http';
import { lstat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';

import type { PublicationMode } from '../d1-control';

type SqlResult = {
  results: Record<string, unknown>[];
  success: boolean;
  meta: Record<string, unknown>;
};
async function control(operation: 'sql' | 'publish', value: string): Promise<SqlResult[]> {
  const socketPath = process.env.NEXTMAJOR_FIXTURE_SOCKET;
  const root = dirname(socketPath ?? '');
  if (
    !socketPath ||
    root !== join(tmpdir(), basename(root)) ||
    !/^nextmajor-import-build-[a-zA-Z0-9]+$/.test(basename(root)) ||
    socketPath !== join(root, 'control.sock') ||
    process.env.NEXTMAJOR_PUBLIC_RESULTS !== join(root, 'results')
  ) {
    throw new Error('Owned fixture IPC is required');
  }
  const owner = await lstat(root);
  if (
    !owner.isDirectory() ||
    owner.uid !== process.getuid?.() ||
    owner.mode & 0o077 ||
    !(await lstat(socketPath)).isSocket()
  ) {
    throw new Error('Owned fixture IPC is required');
  }
  return new Promise((resolve, reject) => {
    const req = request(
      { socketPath, path: '/', method: 'POST', headers: { 'content-type': 'application/json' } },
      (res) => {
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          try {
            const result = JSON.parse(data);
            if (res.statusCode !== 200) reject(new Error(result.error));
            else resolve(result);
          } catch (error) {
            reject(error);
          }
        });
        res.on('error', reject);
      },
    );
    req.on('error', reject);
    req.end(JSON.stringify({ operation, value }));
  });
}
export const sql = (command: string) => control('sql', command);
export const publish = (mode: PublicationMode) => control('publish', mode);
