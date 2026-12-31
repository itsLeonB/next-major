import { expect, test } from 'bun:test';
import countries from '../../assets/countries.json';

test('country teaching-language defaults have unique names and HTTPS evidence', () => {
  const languageNames = new Intl.DisplayNames(['en'], { type: 'language' });
  const canonicalNames = new Set(
    'ar my zh cs da nl en fi fr de he hu id it ja kk km ko ms no pl pt ro ru es sv th tr'
      .split(' ')
      .map((code) => languageNames.of(code)),
  );
  for (const [key, country] of Object.entries(countries)) {
    expect(Array.isArray(country.teachingLanguages)).toBe(true);
    expect(Array.isArray(country.teachingLanguageSources)).toBe(true);
    for (const values of [country.teachingLanguages, country.teachingLanguageSources]) {
      expect(new Set(values).size).toBe(values.length);
      for (const value of values) {
        expect(typeof value).toBe('string');
        expect(value.trim()).toBe(value);
        expect(value.length).toBeGreaterThan(0);
      }
    }
    for (const language of country.teachingLanguages) {
      expect(canonicalNames.has(language)).toBe(true);
    }
    expect(country.teachingLanguages.length === 0).toBe(
      country.teachingLanguageSources.length === 0,
    );
    for (const source of country.teachingLanguageSources) {
      const url = new URL(source);
      expect(url.protocol).toBe('https:');
      expect(url.hostname).toContain('.');
      expect(url.username).toBe('');
      expect(url.password).toBe('');
    }
    if (key === 'international') {
      expect(country.teachingLanguages).toEqual([]);
      expect(country.teachingLanguageSources).toEqual([]);
    }
  }
});

test('defaults describe usual university teaching, not every official or course language', () => {
  expect(countries.uk.teachingLanguages).toEqual(['English']);
  expect(countries.singapore.teachingLanguages).toEqual(['English']);
  expect(countries.hongkong.teachingLanguages).toEqual(['English']);
  expect(countries.canada.teachingLanguages).toEqual(['English', 'French']);
  expect(countries.switzerland.teachingLanguages).toEqual([
    'German',
    'French',
    'Italian',
    'English',
  ]);
  expect(countries.finland.teachingLanguages).toEqual(['Finnish', 'Swedish', 'English']);
  expect(countries.china.teachingLanguages).toEqual(['Chinese']);
  expect(countries.japan.teachingLanguages).toEqual(['Japanese']);
});
