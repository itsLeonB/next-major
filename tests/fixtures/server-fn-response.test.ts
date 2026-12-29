import { expect, test } from 'bun:test';
import { toCrossJSONAsync } from 'seroval';
import { z } from 'zod';
import { defaultSerovalPlugins } from '@tanstack/react-router/ssr/client';
import { FRAME_HEADER_SIZE, FRAME_TYPE_JSON } from '@tanstack/react-start/client-rpc';
import { readServerFnError } from './server-fn-response';

async function wire(value: unknown) {
  return Buffer.from(
    JSON.stringify(
      await toCrossJSONAsync(value, { refs: new Map(), plugins: defaultSerovalPlugins }),
    ),
  );
}
function frame(json: Uint8Array) {
  const header = Buffer.alloc(FRAME_HEADER_SIZE);
  header.writeUInt8(FRAME_TYPE_JSON, 0);
  header.writeUInt32BE(0, 1);
  header.writeUInt32BE(json.byteLength, 5);
  return Buffer.concat([header, json]);
}
function response(body: Buffer, contentType = 'application/json', serialized = 'true') {
  return {
    body: async () => body,
    headers: () => ({ 'content-type': contentType, 'x-tss-serialized': serialized }),
    ok: () => true,
  };
}

for (const framed of [false, true]) {
  const type = framed ? 'application/x-tss-framed; v=1' : 'application/json; charset=utf-8';
  test(`HTTP 200 is not RPC success: native serialized Error survives ${framed ? 'framed' : 'JSON'} transport`, async () => {
    const json = await wire({ error: new Error('Public validation error 日本語') });
    const error = await readServerFnError(response(framed ? frame(json) : json, type));
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe('Public validation error 日本語');
  });
  test(`RPC rejection oracle rejects every successful result, including falsy results: ${framed ? 'framed' : 'JSON'}`, async () => {
    for (const result of [{ status: 'saved' }, false, 0, null, undefined]) {
      const json = await wire({ result });
      await expect(readServerFnError(response(framed ? frame(json) : json, type))).rejects.toThrow(
        'Expected a serialized RPC error without a result',
      );
    }
    for (const value of [
      { error: new Error('Public error'), result: false },
      { error: 'Not a native Error' },
      {},
      false,
      0,
    ]) {
      const json = await wire(value);
      await expect(readServerFnError(response(framed ? frame(json) : json, type))).rejects.toThrow(
        'Expected a serialized RPC error without a result',
      );
    }
  });
}

test('the installed shallow Error plugin decodes actual strict-schema validation errors', async () => {
  const parsed = z
    .object({ title: z.string() })
    .strict()
    .safeParse({ title: 'Public task', owner: 'forged' });
  if (parsed.success) throw new Error('Expected the fake strict-schema input to fail');
  const json = await wire({ error: parsed.error });
  for (const [body, type] of [
    [json, 'application/json'],
    [frame(json), 'application/x-tss-framed'],
  ] as const) {
    const error = await readServerFnError(response(body, type));
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe(parsed.error.message);
    expect(error.message).toContain('unrecognized_keys');
  }
});

test('malformed, unmarked and unsupported transports throw instead of counting as app rejection', async () => {
  const json = await wire({ error: new Error('Public validation error') });
  const framed = frame(json);
  const rawChunk = Buffer.from(framed);
  rawChunk[0] = 1;
  const rawEnd = Buffer.from(framed);
  rawEnd[0] = 2;
  const rawError = Buffer.from(framed);
  rawError[0] = 3;
  const rawStream = Buffer.from(framed);
  rawStream.writeUInt32BE(1, 1);
  const tooLong = Buffer.from(framed);
  tooLong.writeUInt32BE(0xffffffff, 5);
  const tooShort = Buffer.from(framed);
  tooShort.writeUInt32BE(json.byteLength - 1, 5);
  for (const body of [
    Buffer.alloc(0),
    framed.subarray(0, 8),
    framed.subarray(0, -1),
    Buffer.concat([framed, Buffer.from([0])]),
    Buffer.concat([framed, framed]),
    rawChunk,
    rawEnd,
    rawError,
    rawStream,
    tooLong,
    tooShort,
  ]) {
    await expect(
      readServerFnError(response(body, 'application/x-tss-framed; v=1')),
    ).rejects.toThrow();
  }
  for (const type of [
    'text/html',
    'application/x-ndjson',
    'application/x-tss-framed; v=2',
    'application/x-tss-framed; v=bogus',
    'application/x-tss-framed; v=',
  ]) {
    await expect(readServerFnError(response(framed, type))).rejects.toThrow();
  }
  await expect(readServerFnError(response(json, 'application/json', ''))).rejects.toThrow();
  await expect(readServerFnError(response(Buffer.from('{invalid JSON')))).rejects.toThrow();
  await expect(readServerFnError(response(Buffer.from([0xff])))).rejects.toThrow();
  await expect(
    readServerFnError(response(Buffer.from(JSON.stringify({ error: 'not Seroval' })))),
  ).rejects.toThrow();
});
