// Expected default browse order. Unavailable, retired and Likely Matches are not listed.
export const mext = {
  name: 'Japanese Government (MEXT) Scholarship',
  summary: 'Apply through an embassy or a university for a Japanese government scholarship.',
  url: 'https://www.studyinjapan.go.jp/en/planning/scholarships/mext-scholarships/',
};
export const comparison = [
  {
    name: 'ADB–Japan Scholarship Program',
    funding: 'Study and travel grants',
    url: 'https://study.example/adb-jsp',
  },
  { name: 'Atlas Japan Award', funding: 'Research allowance', url: 'https://study.example/atlas' },
  {
    name: 'Australia Awards Scholarships — Indonesia',
    funding: 'Tuition and travel',
    url: 'https://study.example/australia-awards',
  },
];
export const scholarships = [
  ...comparison.map((item) => item.name),
  'Bridge Award',
  'Budget Award',
  'Chevening Scholarship',
  'Chinese Government Scholarship',
  'Development-Related Postgraduate Courses (EPOS)',
  'Djarum Beasiswa Plus',
  'France Excellence Eiffel',
  'Estimated Award',
  'KIP Kuliah',
  'Beasiswa LPDP',
  mext.name,
  'Mobility Award',
  'Sample Data Award',
  'Sample Field Award',
  'Sample Joint Award',
  'Scope Award',
  'September Award',
  'SI Scholarship for Global Professionals',
  'Spring Award',
  'Summer Award',
  'TELADAN — Tanoto Foundation',
  'Tokyo Undergraduate Scholarship',
  'Uncosted Award',
  'Waiver Award',
  'Winter Award',
  'World Study Award',
  'Year End Award',
];
export const admissions = ['Sample graduate admissions', 'Oxford graduate admissions'];
const mit = 'Massachusetts Institute of Technology (MIT)';
export const universities = [
  'Coastal College',
  'Example College',
  'University of Greenwich',
  mit,
  'North Academy',
  'University of Oxford',
  'Partner College',
  'Sample University',
  'Alpine Institute',
  ...Array.from({ length: 13 }, (_, i) => 'West College ' + String(i + 1).padStart(2, '0')),
  'World College',
];
export const listings = [...scholarships, ...admissions, ...universities];
export const japanMasters = [
  'ADB–Japan Scholarship Program',
  'Atlas Japan Award',
  mext.name,
  'Mobility Award',
];
export const usa = {
  name: ['Alpine Institute', 'Coastal College', mit, 'North Academy'],
  the: ['North Academy', 'Coastal College', mit, 'Alpine Institute'],
  qs: [mit, 'North Academy', 'Coastal College', 'Alpine Institute'],
  recommended: ['Coastal College', mit, 'North Academy', 'Alpine Institute'],
};
