import type { nextStep } from './goals';
import type { MascotPose } from './mascot';

export function stepCopy(kind: ReturnType<typeof nextStep>['kind'], name: string, completed: number, lang: 'id' | 'en') {
  const copy: Record<typeof kind, { id: [string, string, string]; en: [string, string, string]; pose: MascotPose }> = {
    profile: { id: ['Mimpi besar. Mulai dari satu langkah.', 'Tentukan arah studimu, temukan peluang, lalu siapkan aplikasinya. Majo menemanimu satu per satu.', 'Tentukan tujuan studi'], en: ['Dream big. Start with one small step.', 'Set your study direction, discover opportunities, and prepare your applications. Majo is with you at every step.', 'Set study goals'], pose: 'wave' },
    explore: { id: ['Temukan peluang pertamamu', 'Cari beasiswa atau kampus yang sejalan dengan tujuanmu.', 'Jelajahi peluang'], en: ['Find your first opportunity', 'Find scholarships or universities that align with your goals.', 'Explore opportunities'], pose: 'search' },
    submitted: { id: ['Satu langkah besar sudah kamu ambil.', 'Pengirimanmu sudah tercatat. Pantau portal resmi dan siapkan langkah berikutnya.', 'Lihat pengiriman'], en: ['You’ve taken a big step.', 'Your submission is recorded. Check the official portal and prepare for what comes next.', 'View submissions'], pose: 'celebrate' },
    overdue: { id: ['Yuk, atur ulang langkahmu.', 'Ada target pribadi yang lewat. Sesuaikan jadwalnya dan lanjutkan dari tugas yang paling ringan.', 'Tinjau target'], en: ['Let’s adjust your next step.', 'A personal target has passed. Adjust the date and continue with a manageable task.', 'Review target'], pose: 'rest' },
    requirements: { id: ['Kenali syaratnya. Mantapkan pilihanmu.', `Mulai dari persyaratan resmi ${name}. Catat hal yang perlu kamu siapkan.`, 'Pelajari persyaratan'], en: ['Understand the requirements. Make an informed choice.', `Start with the official requirements for ${name}. Note what you need to prepare.`, 'Review requirements'], pose: 'search' },
    preparation: { id: ['Sedikit lebih siap, setiap hari.', `${name}: ${completed} dari 5 langkah persiapan selesai. Pilih satu tugas berikutnya.`, 'Lanjutkan persiapan'], en: ['A little more prepared, every day.', `${name}: ${completed} of 5 preparation steps complete. Choose your next task.`, 'Continue preparation'], pose: 'study' },
    target: { id: ['Persiapanmu siap punya tanggal.', 'Tentukan target pribadi setelah mengecek jadwal resmi. Beri dirimu waktu untuk meninjau aplikasi.', 'Atur target pribadi'], en: ['Your preparation is ready for a date.', 'Set a personal target after checking the official dates. Leave yourself time to review your application.', 'Set a personal target'], pose: 'plan' },
    submit: { id: ['Siap untuk langkah berikutnya?', 'Tinjau kembali berkasmu, kirim di portal resmi, lalu catat pengirimannya di sini.', 'Tinjau aplikasi'], en: ['Ready for the next step?', 'Review your documents, submit through the official portal, then record your submission here.', 'Review application'], pose: 'plan' },
  };
  const [title, description, button] = copy[kind][lang];
  return { title, description, button, pose: copy[kind].pose };
}
