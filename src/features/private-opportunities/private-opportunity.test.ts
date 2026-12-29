import { test, expect } from 'bun:test';
import {
  privateDetails,
  privateSource,
  personalURL,
  personalDate,
  createPrivateInput,
  editPrivateInput,
} from './private-opportunity';

test('private Opportunity fields keep legacy limits, plain text, optional sources and degree defaults', () => {
  const details = privateDetails.parse({
    name: '  My\n<b>university</b>\u0000  ',
    type: 'university',
    provider: '',
    country: 'international',
    levels: [],
    url: '',
    summary: '',
  });
  expect(details.name).toBe('My <b>university</b>');
  expect(privateSource('manual-123', details)).toMatchObject({
    id: 'manual-123',
    provider: 'My <b>university</b>',
    custom: true,
    levels: ['S1', 'S2', 'S3'],
    url: '',
  });
  for (const url of [
    'javascript:alert(1)',
    'https://user:pass@example.org',
    'https://a.test/a b',
    'https://a.test/a\nb',
  ])
    expect(personalURL.safeParse(url).success).toBe(false);
  expect(personalURL.parse('  http://example.org  ')).toBe('http://example.org/');
  for (const [field, length] of [
    ['name', 180],
    ['provider', 200],
    ['summary', 2000],
  ] as const) {
    expect(privateDetails.safeParse({ ...details, [field]: 'x'.repeat(length) }).success).toBe(
      true,
    );
    expect(privateDetails.safeParse({ ...details, [field]: 'x'.repeat(length + 1) }).success).toBe(
      false,
    );
  }
  expect(privateDetails.safeParse({ ...details, name: ' \u0000 ' }).success).toBe(false);
  expect(privateDetails.safeParse({ ...details, country: 'not-a-country' }).success).toBe(false);
});

test('private input rejects invalid dates, forged owners and unowned public identities', () => {
  for (const date of ['', '1900-01-01', '2028-02-29', '2200-12-31'])
    expect(personalDate.safeParse(date).success).toBe(true);
  for (const date of [
    '2027-02-29',
    '2028-02-30',
    '1899-12-31',
    '2201-01-01',
    '2027-1-1',
    '2027-01-01T00:00:00Z',
  ])
    expect(personalDate.safeParse(date).success).toBe(false);
  const input = {
    initiatingSessionId: 'session-a',
    opportunityId: 'manual-abc',
    details: {
      name: 'Private',
      type: 'scholarship',
      provider: '',
      country: 'international',
      levels: [],
      url: '',
      summary: '',
    },
    notes: '',
    targetDate: '',
  };
  expect(createPrivateInput.safeParse(input).success).toBe(true);
  expect(createPrivateInput.safeParse({ ...input, studentId: 'forged' }).success).toBe(false);
  expect(createPrivateInput.safeParse({ ...input, opportunityId: 'mext' }).success).toBe(false);
  expect(createPrivateInput.safeParse({ ...input, notes: 'x'.repeat(5001) }).success).toBe(false);
  expect(
    editPrivateInput.safeParse({
      ...input,
      planId: 'not-a-plan',
      version: 0,
      notesVersion: 0,
      expectedTargetDate: '',
    }).success,
  ).toBe(false);
});
