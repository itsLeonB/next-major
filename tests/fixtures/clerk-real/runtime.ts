import { createServer, request } from 'node:http';
import { chmod } from 'node:fs/promises';
import { resolve } from 'node:path';

export type PublicationMode = 'update' | 'retire' | 'restore';
type SqlResult = { results: Record<string, unknown>[]; success: boolean };
export const runtimeSocket = () => resolve('.auth-real/control.sock');
const commandError = 'Real-auth runtime command failed';

// Local IPC only. The app has no route or binding for these test controls.
export async function withD1Controls(socket: string, db: D1Database, publish: (mode: PublicationMode) => Promise<void>, run: () => Promise<void>) {
  let restoreFailed = false;
  const server = createServer(async (req, res) => {
    try {
      if (restoreFailed || req.method !== 'POST') throw Error(commandError);
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 100_000) throw Error(commandError);
      }
      const { operation, value } = JSON.parse(body);
      if (typeof value !== 'string') throw Error(commandError);
      let result: SqlResult[] = [];
      if (operation === 'sql') result = [await db.prepare(value).all()];
      else if (operation === 'publish' && (value === 'update' || value === 'retire' || value === 'restore')) {
        try { await publish(value); }
        catch (error) { if (value === 'restore') restoreFailed = true; throw error; }
      } else throw Error(commandError);
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(result));
    } catch {
      res.writeHead(500, { 'content-type': 'application/json' }).end(JSON.stringify({ error: commandError }));
    }
  });
  try {
    await new Promise<void>((accept, reject) => { server.once('error', reject); server.listen(socket, accept); });
    await chmod(socket, 0o600);
    await run();
  } finally {
    if (server.listening) {
      server.closeAllConnections();
      await new Promise<void>((accept, reject) => server.close(error => error ? reject(error) : accept()));
    }
  }
}

export async function runtimeControl(operation: 'sql' | 'publish', value: string, socket = runtimeSocket()): Promise<SqlResult[]> {
  return new Promise((accept, reject) => {
    const req = request({ socketPath: socket, path: '/', method: 'POST', headers: { 'content-type': 'application/json' } }, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { body += chunk; });
      res.on('error', reject);
      res.on('end', () => {
        try {
          if (res.statusCode !== 200) throw Error(commandError);
          accept(JSON.parse(body));
        } catch { reject(Error(commandError)); }
      });
    });
    req.on('error', () => reject(Error('Real-auth isolated runtime is not running')));
    req.end(JSON.stringify({ operation, value }));
  });
}

export const sql = (command: string) => runtimeControl('sql', command);
export const publish = async (mode: PublicationMode) => { await runtimeControl('publish', mode); };
