import { expect, test } from 'bun:test';
import { createElement, Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TeachingLanguages } from '../../src/features/catalog/catalog-display';
import { VerificationSources } from '../../src/features/catalog/verification-sources';
import {
  catalogVersion,
  fetchStaticProgram,
  staticCatalog,
  staticDetailPath,
  verifiedCard,
} from '../../src/features/catalog/static-catalog';

import type { PublishedProgram } from '../../src/features/catalog/yaml-source';

const card = staticCatalog.find((item) => item.catalogSummary?.studyOptions?.length)!;
const detail = { schemaVersion: 2, version: catalogVersion, opportunity: { id: card.id }, card };

test('v2 language publication is required on each listing and Study Option', () => {
  expect(staticDetailPath(card.id)).toBe(`/assets/catalog/v2/${catalogVersion}/${card.id}.json`);
  expect(verifiedCard(card.id, detail)).toBe(card);
  const missingListing = structuredClone(detail);
  Reflect.deleteProperty(missingListing.card.catalogSummary!, 'language');
  expect(() => verifiedCard(card.id, missingListing)).toThrow('Catalog version mismatch');
  const missingOption = structuredClone(detail);
  Reflect.deleteProperty(missingOption.card.catalogSummary!.studyOptions![0]!, 'language');
  expect(() => verifiedCard(card.id, missingOption)).toThrow('Catalog version mismatch');
  const malformed = structuredClone(detail);
  Reflect.deleteProperty(malformed.card.catalogSummary!.language, 'evidence');
  expect(() => verifiedCard(card.id, malformed)).toThrow('Catalog version mismatch');
  const unsafeSource = structuredClone(detail);
  unsafeSource.card.catalogSummary!.language.locations[0]!.sourceUrls = ['not a URL'];
  expect(() => verifiedCard(card.id, unsafeSource)).toThrow('Catalog version mismatch');
  const malformedFinding = structuredClone(detail);
  const fact = malformedFinding.card.catalogSummary!.language.evidence[0]!;
  Reflect.set(fact, 'finding', { confidence: 'confirmed', sources: [{ url: 'invalid' }] });
  expect(() => verifiedCard(card.id, malformedFinding)).toThrow('Catalog version mismatch');
  const malformedVerification = structuredClone(detail);
  Reflect.set(malformedVerification.card.catalogSummary!.language.evidence[0]!, 'verification', {});
  expect(() => verifiedCard(card.id, malformedVerification)).toThrow('Catalog version mismatch');
});

test('validated language defaults survive fetch through rendering for listings, options and programs', async () => {
  const input = structuredClone(detail);
  const verification = { status: 'unconfirmed', sourceUrls: ['https://example.com/language'] };
  for (const language of [
    input.card.catalogSummary!.language,
    input.card.catalogSummary!.studyOptions![0]!.language,
  ]) {
    language.evidence = [{ scope: 'own', teachingLanguage: 'English' }];
    Reflect.set(language.evidence[0]!, 'verification', verification);
  }
  const result = verifiedCard(card.id, input);
  expect(() =>
    renderToStaticMarkup(createElement(TeachingLanguages, { listing: result })),
  ).not.toThrow();
  expect(() =>
    renderToStaticMarkup(
      createElement(TeachingLanguages, {
        option: result.catalogSummary!.studyOptions![0]!,
      }),
    ),
  ).not.toThrow();
  expect(result.catalogSummary!.language.evidence[0]!.verification!.officialSourceUrls).toEqual([]);

  const index = await Bun.file('assets/catalog/generated/v2/discovery.json').json();
  const path =
    'assets/catalog/generated/v2/' +
    index.version +
    '/programs/hkust-msc-information-and-cyber-security-management.json';
  const programDetail = await Bun.file(path).json();
  programDetail.program.language = input.card.catalogSummary!.language;
  Reflect.set(programDetail.program.language.evidence[0], 'verification', verification);
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = Object.assign(async () => Response.json(programDetail), {
      preconnect: originalFetch.preconnect,
    });
    const program = await fetchStaticProgram(programDetail.program.id);
    expect(program.language.evidence[0]!.verification!.officialSourceUrls).toEqual([]);
    expect(() => renderToStaticMarkup(createElement(TeachingLanguages, { program }))).not.toThrow();
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Degree Program language evidence and full record verification each retain one owner', async () => {
  const programDetail = await Bun.file(
    'assets/catalog/generated/v2/' +
      catalogVersion +
      '/programs/hkust-msc-information-and-cyber-security-management.json',
  ).json();
  const program: PublishedProgram = programDetail.program;
  const html = renderToStaticMarkup(
    createElement(
      Fragment,
      null,
      createElement(TeachingLanguages, { program }),
      createElement(VerificationSources, { value: program.verification, label: program.name }),
    ),
  );
  expect(program.verification.sourceUrls.length).toBeGreaterThan(0);
  for (const url of program.verification.sourceUrls) {
    expect(html.split('href="' + url.replaceAll('&', '&amp;') + '"').length - 1).toBe(1);
  }
});

test('v2 rejects older schema and release versions without reconstructing language fields', () => {
  expect(() => verifiedCard(card.id, { ...detail, schemaVersion: 1 })).toThrow(
    'Catalog version mismatch',
  );
  expect(() => verifiedCard(card.id, { ...detail, version: 'another-release' })).toThrow(
    'Catalog version mismatch',
  );
});
