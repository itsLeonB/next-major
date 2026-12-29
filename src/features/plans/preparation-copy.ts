import type { CheckKey } from './preparation';

export const CHECK_TEXT: Record<CheckKey, [string, string]> = {
  eligibility: [
    'Review official requirements',
    'Check the degree level, nationality, language, and application route. Mark this complete after reviewing them.',
  ],
  cv: [
    'CV or activity record ready',
    'Review your relevant experience, activities, and achievements.',
  ],
  academic: [
    'Academic documents ready',
    'Check the required transcripts, certificates, and translations.',
  ],
  statement: [
    'Essay or study plan ready',
    'Review your motivation, goals, format, and word limit.',
  ],
  reference: [
    'Additional documents reviewed',
    'Check the language evidence, references, portfolio, or proposal required by the program.',
  ],
};
