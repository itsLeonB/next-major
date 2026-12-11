import type { CheckKey } from './preparation';

// Text from the pre-port checklist and its Indonesian/English translations.
export const CHECK_TEXT: Record<CheckKey, { id: [string, string]; en: [string, string] }> = {
  eligibility: { id: ['Pelajari syarat resmi', 'Cek jenjang, kewarganegaraan, bahasa, dan jalur pendaftaran. Tandai setelah kamu memeriksanya.'], en: ['Review official requirements', 'Check the degree level, nationality, language, and application route. Mark this complete after reviewing them.'] },
  cv: { id: ['CV atau riwayat aktivitas siap', 'Tinjau pengalaman, aktivitas, dan pencapaian yang relevan.'], en: ['CV or activity record ready', 'Review your relevant experience, activities, and achievements.'] },
  academic: { id: ['Dokumen akademik siap', 'Periksa rapor / transkrip, ijazah, dan terjemahan yang diminta.'], en: ['Academic documents ready', 'Check the required transcripts, certificates, and translations.'] },
  statement: { id: ['Esai atau rencana studi siap', 'Periksa alasan studi, tujuan, format, dan batas kata.'], en: ['Essay or study plan ready', 'Review your motivation, goals, format, and word limit.'] },
  reference: { id: ['Dokumen tambahan ditinjau', 'Cek bukti bahasa, rekomendasi, portofolio, atau proposal sesuai program.'], en: ['Additional documents reviewed', 'Check the language evidence, references, portfolio, or proposal required by the program.'] },
};
