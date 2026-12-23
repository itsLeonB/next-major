import { fromJSON, toJSONAsync } from 'seroval';

// shortcut: these request records need no plugins; add matching Start plugins if their types change.
export function decodeServerFnRequest<TData = Record<string, unknown>>(body: string) {
  return fromJSON<{ data: TData; [key: string]: unknown }>(JSON.parse(body));
}

export async function encodeServerFnRequest(payload: unknown) {
  return JSON.stringify(await toJSONAsync(payload));
}
