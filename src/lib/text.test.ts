import { describe, expect, test } from 'bun:test';
import { cleanText, isNonTextControl } from './text';
import { taskFields } from '../features/tasks/tasks';
import { eventFields } from '../features/calendar/personal-events';
import {
  countryChoices,
  personalURL,
  privateDetails,
} from '../features/private-opportunities/private-opportunity';

describe('plain text controls', () => {
  test('keeps tabs and newlines but rejects the other ASCII controls', () => {
    for (let code = 0; code < 128; code++) {
      const character = String.fromCharCode(code);
      const rejected = code === 127 || (code < 32 && ![9, 10, 13].includes(code));
      expect(isNonTextControl(character)).toBe(rejected);
      expect(cleanText(`a${character}b`)).toBe(rejected ? 'ab' : `a${character}b`);
    }
    expect(cleanText('  Bahasa Indonesia 日本語 🎓\t\n\r  ')).toBe('Bahasa Indonesia 日本語 🎓');
    expect(cleanText('a\u0085b')).toBe('a\u0085b');
  });

  test('tasks reject controls instead of silently changing the input', () => {
    const fields = {
      title: 'Prepare\tessay',
      notes: '',
      dueDate: '',
      planId: null,
      completed: false,
    };
    expect(taskFields.parse(fields).title).toBe('Prepare essay');
    expect(taskFields.safeParse({ ...fields, notes: `a${String.fromCharCode(0)}b` }).success).toBe(
      false,
    );
  });

  test('event and opportunity text remove controls and keep line breaks', () => {
    const control = String.fromCharCode(7);
    const event = eventFields.parse({
      title: `Book${control}\tmeeting`,
      date: '2026-06-01',
      endDate: '',
      allDay: true,
      time: '',
      endTime: '',
      planId: null,
      location: '',
      notes: `a${control}\nb`,
      url: '',
    });
    expect(event.title).toBe('Book meeting');
    expect(event.notes).toBe('a\nb');
    expect(
      privateDetails.parse({
        name: `My${control}\topportunity`,
        type: 'scholarship',
        provider: '',
        country: countryChoices[0].id,
        levels: [],
        url: '',
        summary: `a${control}\nb`,
      }),
    ).toMatchObject({ name: 'My opportunity', summary: 'a\nb' });
  });

  test('source URLs still reject controls, spaces, credentials, and unsafe schemes', () => {
    for (let code = 0; code <= 32; code++) {
      expect(
        personalURL.safeParse(`https://example.org/a${String.fromCharCode(code)}b`).success,
      ).toBe(false);
    }
    expect(personalURL.safeParse(`https://example.org/a${String.fromCharCode(127)}b`).success).toBe(
      false,
    );
    expect(personalURL.safeParse('https://user:password@example.org').success).toBe(false);
    expect(personalURL.safeParse('javascript:alert(1)').success).toBe(false);
    expect(personalURL.parse(' https://example.org ')).toBe('https://example.org/');
  });
});
