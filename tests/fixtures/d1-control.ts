import { createServer } from 'node:http';

export type PublicationMode = 'update' | 'retire' | 'restore' | 'catalog';

// Unix socket only. The app has no route or binding for these test controls.
export function createD1Control(
  db: () => D1Database,
  publish: (mode: PublicationMode) => Promise<void>,
  options: {
    check?: () => void;
    errorMessage: (error: unknown) => string;
  },
) {
  let restoreFailed = false;
  const server = createServer(async (req, res) => {
    try {
      options.check?.();
      if (restoreFailed || req.method !== 'POST') throw Error('Fixture control unavailable');
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length >= 100_000) throw Error('IPC command too large');
      }
      const { operation, value } = JSON.parse(body);
      if (typeof value !== 'string') throw Error('Invalid fixture value');
      const result = [];
      if (operation === 'sql') {
        try {
          result.push(await db().prepare(value).all());
        } catch (error) {
          if (/^\s*DROP\s+TRIGGER/i.test(value)) restoreFailed = true;
          throw error;
        }
      } else if (
        operation === 'publish' &&
        (value === 'update' || value === 'retire' || value === 'restore' || value === 'catalog')
      ) {
        try {
          await publish(value);
        } catch (error) {
          if (value === 'restore') restoreFailed = true;
          throw error;
        }
      } else throw Error('Invalid fixture command');
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(result));
    } catch (error) {
      res
        .writeHead(500, { 'content-type': 'application/json' })
        .end(JSON.stringify({ error: options.errorMessage(error) }));
    }
  });
  return {
    server,
    get restoreFailed() {
      return restoreFailed;
    },
  };
}
