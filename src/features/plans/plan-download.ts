import type { Language } from '../catalog/source';
import type { Plan } from './plan-preparation';
import type { Task } from '../tasks/tasks.queries';
import { CHECKS } from './preparation';
import { CHECK_TEXT } from './preparation-copy';
import { displayPlanDate } from './lifecycle';

type SummaryPlan = Pick<Plan,'id' | 'state' | 'targetDate' | 'submittedAt' | 'checks' | 'notes' | 'country' | 'isPrivate'> & { source: Pick<Plan['source'],'name' | 'type' | 'url'> };
export function planSummary(plan: SummaryPlan, tasks: Pick<Task,'planId' | 'title' | 'dueDate' | 'completed'>[], language: Language) {
  const t = (id: string, en: string) => language === 'en' ? en : id;
  const date = (value: string) => displayPlanDate(value,language);
  const status = plan.state === 'submitted' ? t('Pengiriman tercatat pada ','Submission recorded on ') + date(plan.submittedAt) : t('Dalam persiapan','In preparation');
  return [t('NEXTMAJOR · RENCANA STUDI','NEXTMAJOR · STUDY PLAN'),plan.source.name,`${plan.country[language]} | ${plan.source.type === 'university' ? t('Kampus','University') : t('Beasiswa','Scholarship')}`,'',`${t('Status','Status')}: ${status}`,`${t('Target pribadi','Personal target')}: ${date(plan.targetDate)} ${t('(bukan deadline resmi)','(not an official deadline)')}`,`${plan.isPrivate ? t('Tautanmu','Your source') : t('Sumber resmi','Official source')}: ${plan.source.url || t('Belum ditambahkan','Not added')}`,'',t('PERSIAPAN','PREPARATION'),...CHECKS.map(key => `[${plan.checks[key] ? 'x' : ' '}] ${CHECK_TEXT[key][language][0]}`),'',t('TUGAS PRIBADI','PERSONAL TASKS'),...tasks.filter(task => task.planId === plan.id).map(task => `[${task.completed ? 'x' : ' '}] ${task.title}${task.dueDate ? ' · ' + date(task.dueDate) : ''}`),'',t('CATATAN','NOTES'),plan.notes || t('Belum ada catatan.','No notes yet.'),'',t('Ringkasan ini adalah rencana pribadi. Kirim aplikasi melalui portal resmi dan periksa syarat terbaru.','This summary is a personal plan. Submit applications through the official portal and check the latest requirements.'),''].join('\n');
}
export const essayTemplate = {
  id: `KERANGKA ESAI STUDI

1. Titik berangkat
Pengalaman apa yang membentuk ketertarikanmu pada bidang ini? Pilih satu contoh konkret.

2. Hal yang ingin kamu ubah
Masalah atau pertanyaan apa yang ingin kamu pahami? Mengapa hal itu penting bagimu?

3. Alasan memilih program
Hubungkan tujuanmu dengan mata kuliah, metode, atau lingkungan riset yang benar-benar ditawarkan. Cek situs program.

4. Bukti kesiapanmu
Ceritakan tindakanmu, hasilnya, dan pelajaran yang kamu ambil. Gunakan contoh yang bisa kamu pertanggungjawabkan.

5. Langkah setelah studi
Jelaskan kontribusi yang ingin kamu buat dan langkah realistis untuk memulainya.

SEBELUM DIKIRIM
Ikuti pertanyaan dan batas kata resmi. Tulis dengan suaramu sendiri. Periksa nama program, konsistensi informasi, dan ejaan.`,
  en: `STUDY ESSAY OUTLINE

1. Your starting point
What experience shaped your interest in this field? Choose one concrete example.

2. The change you want to make
What problem or question do you want to understand? Why does it matter to you?

3. Why this program
Connect your goals to courses, methods, or research opportunities the program actually offers. Check its official website.

4. Evidence of your readiness
Describe what you did, the result, and what you learned. Use examples you can support.

5. Your next steps after studying
Explain the contribution you want to make and realistic first steps toward it.

BEFORE SUBMITTING
Follow the official questions and word limit. Write in your own voice. Check the program name, consistency, and spelling.`,
};
