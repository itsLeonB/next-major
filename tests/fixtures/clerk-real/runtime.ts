import { request } from 'node:http';
import { chmod } from 'node:fs/promises';

import { createD1Control, type PublicationMode } from '../d1-control';

type SqlResult = { results: Record<string, unknown>[]; success: boolean };
export function runtimeSocket() {
  const socket = process.env.NEXTMAJOR_REAL_SOCKET;
  if (!socket) throw Error('Real-auth isolated runtime is not configured');
  return socket;
}
const commandError = 'Real-auth runtime command failed';

export async function withD1Controls(
  socket: string,
  db: D1Database,
  publish: (mode: PublicationMode) => Promise<void>,
  run: () => Promise<void>,
) {
  const { server } = createD1Control(() => db, publish, { errorMessage: () => commandError });
  try {
    await new Promise<void>((accept, reject) => {
      server.once('error', reject);
      server.listen(socket, accept);
    });
    await chmod(socket, 0o600);
    await run();
  } finally {
    if (server.listening) {
      server.closeAllConnections();
      await new Promise<void>((accept, reject) =>
        server.close((error) => (error ? reject(error) : accept())),
      );
    }
  }
}

export async function runtimeControl(
  operation: 'sql' | 'publish',
  value: string,
  socket = runtimeSocket(),
): Promise<SqlResult[]> {
  return new Promise((accept, reject) => {
    const req = request(
      {
        socketPath: socket,
        path: '/',
        method: 'POST',
        headers: { 'content-type': 'application/json' },
      },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('error', reject);
        res.on('end', () => {
          try {
            if (res.statusCode !== 200) throw Error(commandError);
            accept(JSON.parse(body));
          } catch {
            reject(Error(commandError));
          }
        });
      },
    );
    req.on('error', () => reject(Error('Real-auth isolated runtime is not running')));
    req.end(JSON.stringify({ operation, value }));
  });
}
