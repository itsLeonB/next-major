import { request } from 'node:http';

import type { PublicationMode } from '../clerk-real/runtime';

type SqlResult = { results: Record<string, unknown>[]; success: boolean; meta: Record<string, unknown> };
async function control(operation: 'sql' | 'publish', value: string): Promise<SqlResult[]> {
  const socketPath = process.env.NEXTMAJOR_FIXTURE_SOCKET;
  if (!socketPath || !/^\/tmp\/nextmajor-import-build-[^/]+\/control\.sock$/.test(socketPath)) throw new Error('Owned fixture IPC is required');
  return new Promise((resolve, reject) => {
    const req = request({ socketPath, path: '/', method: 'POST', headers: { 'content-type': 'application/json' } }, res => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const result = JSON.parse(data);
          if (res.statusCode !== 200) reject(new Error(result.error)); else resolve(result);
        } catch (error) { reject(error); }
      });
      res.on('error', reject);
    });
    req.on('error', reject);
    req.end(JSON.stringify({ operation, value }));
  });
}
export const sql = (command: string) => control('sql', command);
export const publish = (mode: PublicationMode) => control('publish', mode);
