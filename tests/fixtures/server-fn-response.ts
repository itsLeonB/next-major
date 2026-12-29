import type { APIResponse } from '@playwright/test';
import { fromCrossJSON } from 'seroval';
import { defaultSerovalDeserializerPlugins } from '@tanstack/react-router/ssr/client';
import {
  FRAME_HEADER_SIZE,
  FRAME_TYPE_JSON,
  MAX_FRAME_PAYLOAD_SIZE,
} from '@tanstack/react-start/client-rpc';

// shortcut: singleton nonstreaming RPC responses only; use a supported full decoder if these calls gain streams or patches.
export async function readServerFnError(response: Pick<APIResponse, 'body' | 'headers'>) {
  const headers = response.headers(),
    contentType = headers['content-type'] || '';
  if (headers['x-tss-serialized'] !== 'true')
    throw new Error('Expected a Start-serialized response');
  let bytes = await response.body();
  if (/^application\/x-tss-framed(?:;|$)/.test(contentType)) {
    const version = /;\s*v=([^;]*)/.exec(contentType);
    if (version && version[1] !== '1') throw new Error('Unsupported framed protocol version');
    if (bytes.length < FRAME_HEADER_SIZE) throw new Error('Incomplete RPC frame');
    const streamId = bytes.readUInt32BE(1),
      length = bytes.readUInt32BE(5);
    if (
      bytes[0] !== FRAME_TYPE_JSON ||
      streamId !== 0 ||
      length > MAX_FRAME_PAYLOAD_SIZE ||
      bytes.length !== FRAME_HEADER_SIZE + length
    )
      throw new Error('Expected one complete root JSON frame');
    bytes = bytes.subarray(FRAME_HEADER_SIZE);
  } else if (!/^application\/json(?:;|$)/.test(contentType))
    throw new Error('Unsupported RPC response content type');
  let decoded: unknown;
  try {
    decoded = fromCrossJSON(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)), {
      refs: new Map(),
      plugins: defaultSerovalDeserializerPlugins,
    });
  } catch {
    throw new Error('Invalid serialized RPC response');
  }
  if (
    !decoded ||
    typeof decoded !== 'object' ||
    'result' in decoded ||
    !('error' in decoded) ||
    !(decoded.error instanceof Error)
  )
    throw new Error('Expected a serialized RPC error without a result');
  return decoded.error;
}
