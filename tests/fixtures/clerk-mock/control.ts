import { request } from 'node:http';

export type SqlResult = { results: Record<string, unknown>[]; success: boolean; meta: Record<string, unknown> };
export type PublicationMode = 'update' | 'retire' | 'restore';
export async function control(operation: 'sql' | 'publish', value: string): Promise<SqlResult[]> {
  const socketPath = process.env.NEXTMAJOR_FIXTURE_SOCKET;
  if (!socketPath || !/^\/tmp\/nextmajor-clerk-proof-[^/]+\/control\.sock$/.test(socketPath)) throw new Error('Owned fixture IPC is required');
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
    req.end(JSON.stringify({ operation, value, target: process.env.NEXTMAJOR_FIXTURE_TARGET || 'features' }));
  });
}
export const sql = (command: string) => control('sql', command);
export const publish = (mode: PublicationMode) => control('publish', mode);
if (import.meta.main) console.log(JSON.stringify(await control(process.argv[2] as 'sql' | 'publish', process.argv[3]!)));
