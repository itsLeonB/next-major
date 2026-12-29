import { expect, test } from 'bun:test';
import { fromJSON, toJSONAsync } from 'seroval';
import { decodeServerFnRequest, encodeServerFnRequest } from './server-fn-request';

const payload = {
  data: {
    initiatingSessionId: 'fake-session-a',
    planId: 'fake-plan-a',
    submittedAt: '2020-01-01',
    confirmed: true,
  },
  context: { locale: 'en', metadata: { source: 'unit' } },
  metadata: { unchanged: true },
};

test('plain JSON edits do not change the data decoded from a Seroval request', async () => {
  const wire = await toJSONAsync(payload);
  const plain = JSON.parse(JSON.stringify(wire));
  expect(plain.data).toBeUndefined();
  plain.data = { submittedAt: '2200-12-31' };
  expect(fromJSON<typeof payload>(plain)).toEqual(payload);
});

test('decode reads the real request data and keeps context and metadata', async () => {
  const body = decodeServerFnRequest(JSON.stringify(await toJSONAsync(payload)));
  expect(body).toEqual(payload);
});

test('encode makes changed date, session, owner and points visible to native server decoding', async () => {
  const changed = {
    ...payload,
    data: {
      ...payload.data,
      initiatingSessionId: 'fake-session-b',
      submittedAt: '2200-12-31',
      studentId: 'forged-owner',
      points: 100,
    },
  };
  const wire = await encodeServerFnRequest(changed);
  expect(fromJSON(JSON.parse(wire))).toEqual(changed);
});

test('nested calendar edits keep the stale version, Plan link, context and other fields', async () => {
  const original = {
    data: {
      initiatingSessionId: 'fake-session-b',
      eventId: 'fake-event-b',
      version: 3,
      fields: {
        title: 'Unit event',
        planId: 'fake-plan-a',
        date: '2026-08-02',
        url: 'https://example.org',
        notes: 'Saved note',
        allDay: true,
      },
    },
    context: payload.context,
  };
  const body = decodeServerFnRequest<typeof original.data>(
    JSON.stringify(await toJSONAsync(original)),
  );
  Object.assign(body.data.fields, {
    date: '2027-02-29',
    url: 'javascript:alert(1)',
    notes: 'Older edit',
  });
  const decoded = fromJSON<typeof original>(JSON.parse(await encodeServerFnRequest(body)));
  expect(decoded).toEqual({
    ...original,
    data: {
      ...original.data,
      fields: {
        ...original.data.fields,
        date: '2027-02-29',
        url: 'javascript:alert(1)',
        notes: 'Older edit',
      },
    },
  });
  expect(original.data.fields.notes).toBe('Saved note');
});
