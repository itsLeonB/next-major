import { expect, test } from 'bun:test';
import { roundEvidence, verification } from '../../src/features/catalog/yaml-source';

const official = 'https://provider.example/round';
const secondary = 'https://secondary.example/route';

// Representative contracts until #34 publishes Rounds and Routes through the Catalog build.
test('a confirmed Round does not confirm a nested Route or supply its check dates', () => {
  const representative = {
    officialExistenceSources: [official],
    verification: { status: 'confirmed', sourceUrls: [official], officialSourceUrls: [official], lastCheckedAt: '2020-01-01', lastVerifiedAt: '2020-01-01' },
    routes: [{ verification: { status: 'unconfirmed', sourceUrls: [secondary], lastCheckedAt: '2026-12-24' } }],
  };
  const { routes, ...round } = representative;
  expect(roundEvidence.parse(round).verification.status).toBe('confirmed');
  const route = verification.parse(routes[0]!.verification);
  expect(route.status).toBe('unconfirmed');
  expect(route.officialSourceUrls).toEqual([]);
  expect(route.lastCheckedAt).toBe('2026-12-24');
  expect(route.lastVerifiedAt).toBeUndefined();
});

test('a Round needs official existence evidence even when its facts conflict', () => {
  const conflicting = { status: 'conflicting', sourceUrls: [official, 'https://provider.example/other'], officialSourceUrls: [official, 'https://provider.example/other'] };
  expect(roundEvidence.safeParse({ verification: conflicting }).success).toBe(false);
  expect(roundEvidence.safeParse({ officialExistenceSources: [], verification: conflicting }).success).toBe(false);
  expect(roundEvidence.parse({ officialExistenceSources: [official], verification: conflicting }).verification.status).toBe('conflicting');
});
