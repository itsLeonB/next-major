/* Majo, NextMajor's original red-panda guide. Code-native vector poses. */
export type MascotPose = 'wave' | 'study' | 'search' | 'plan' | 'celebrate' | 'rest';
export function majoSVG(pose: MascotPose = 'wave', uniqueId = 'majo') {
  const allowed = ['wave', 'study', 'search', 'plan', 'celebrate', 'rest'];
  if (!allowed.includes(pose)) pose = 'wave';
  const uid = String(uniqueId).replace(/[^a-zA-Z0-9_-]/g, '') || 'majo';
  const descriptions = {
    wave: 'Majo waves and is ready to help',
    study: 'Majo reads a book',
    search: 'Majo looks for opportunities with a magnifying glass',
    plan: 'Majo prepares a plan',
    celebrate: 'Majo celebrates a completed step',
    rest: 'Majo rests quietly',
  };
  const happy = pose === 'celebrate';
  const resting = pose === 'rest';
  const eyes = resting
    ? '<path d="M72 94q7 6 14 0m28 0q7 6 14 0" fill="none" stroke="#39251F" stroke-width="3.8" stroke-linecap="round"/>'
    : happy
      ? '<path d="M72 96q7-10 14 0m28 0q7-10 14 0" fill="none" stroke="#39251F" stroke-width="3.8" stroke-linecap="round"/>'
      : '<g class="majo-eyes"><ellipse cx="79" cy="94" rx="5.2" ry="6" fill="#39251F"/><ellipse cx="121" cy="94" rx="5.2" ry="6" fill="#39251F"/><circle cx="77.4" cy="91.7" r="1.9" fill="white"/><circle cx="119.4" cy="91.7" r="1.9" fill="white"/></g>';
  const mouth = happy
    ? '<path d="M91 108q9 19 18 0z" fill="#6C3025"/><path d="M96 115q4-4 8 0" stroke="#FB998B" stroke-width="4" stroke-linecap="round"/>'
    : resting
      ? '<path d="M96 111q4 4 8 0" fill="none" stroke="#39251F" stroke-width="2.5" stroke-linecap="round"/>'
      : '<path d="M91 108q5 7 9 1q4 6 9-1" fill="none" stroke="#39251F" stroke-width="2.8" stroke-linecap="round"/>';
  const leftArm = happy
    ? '<g class="majo-arm-l"><path d="M67 135q-19-4-22-30" fill="none" stroke="#582D20" stroke-width="17" stroke-linecap="round"/><ellipse cx="45" cy="102" rx="10" ry="12" fill="#582D20"/><ellipse cx="45" cy="100" rx="4.5" ry="5" fill="#B57556"/></g>'
    : '<g class="majo-arm-l"><ellipse cx="64" cy="139" rx="10" ry="14" transform="rotate(24 64 139)" fill="#582D20"/></g>';
  const rightArm =
    happy || pose === 'wave'
      ? '<g class="majo-arm-r majo-wave-arm"><path d="M134 135q18-8 20-29" fill="none" stroke="#582D20" stroke-width="17" stroke-linecap="round"/><ellipse cx="155" cy="101" rx="11" ry="13" fill="#582D20"/><ellipse cx="155" cy="102" rx="4.5" ry="5.2" fill="#B57556"/><circle cx="150" cy="95" r="1.7" fill="#B57556"/><circle cx="155" cy="92" r="1.7" fill="#B57556"/><circle cx="160" cy="95" r="1.7" fill="#B57556"/></g>'
      : '<g class="majo-arm-r"><ellipse cx="136" cy="139" rx="10" ry="14" transform="rotate(-24 136 139)" fill="#582D20"/></g>';
  const props = {
    wave: '<g class="majo-salute" fill="none" stroke="#D6602B" stroke-width="2.4" stroke-linecap="round"><path d="m164 76 5-6m7 14 7-2m-9 12 7 2"/></g>',
    study:
      '<g class="majo-prop"><path d="M59 139q19-6 41 6q22-12 42-6l-5 31q-20-3-37 5q-20-8-37-5z" fill="#2E625C"/><path d="M63 134q20-4 37 8q18-12 38-8l-4 31q-17-3-34 5q-16-8-33-5z" fill="#FFF9E8" stroke="#D6C8A9" stroke-width="1.3"/><path d="M100 143v25m-29-24 20 7m-20 0 19 6m19-6 20-7m-19 13 18-6" fill="none" stroke="#C4BCA6" stroke-width="1.7" stroke-linecap="round"/><ellipse cx="65" cy="151" rx="7" ry="9" fill="#582D20"/><ellipse cx="136" cy="151" rx="7" ry="9" fill="#582D20"/></g>',
    search:
      '<g class="majo-prop majo-magnifier"><path d="m148 127 16 22" stroke="#213A49" stroke-width="9" stroke-linecap="round"/><circle cx="138" cy="112" r="22" fill="#D8F0F2" fill-opacity=".82" stroke="#213A49" stroke-width="5"/><path d="M124 110a14 14 0 0 1 13-12" fill="none" stroke="white" stroke-width="4" stroke-linecap="round"/><ellipse cx="153" cy="136" rx="9" ry="7" transform="rotate(51 153 136)" fill="#582D20"/></g><path d="m162 77 3-7 3 7 7 3-7 3-3 7-3-7-7-3z" fill="#E9B954"/>',
    plan: '<g class="majo-prop"><rect x="109" y="119" width="48" height="55" rx="5" fill="#2D534F" transform="rotate(8 133 146)"/><rect x="114" y="125" width="38" height="42" rx="2" fill="#FFF9E9" transform="rotate(8 133 146)"/><rect x="125" y="118" width="19" height="8" rx="3" fill="#E9B954" transform="rotate(8 133 146)"/><path d="m119 137 3 3 6-6m-10 16 3 3 6-6m6-9 12 2m-13 10 12 2" fill="none" stroke="#5C8C75" stroke-width="2" stroke-linecap="round"/><g class="majo-pencil"><path d="m93 138 24 20" stroke="#E9B954" stroke-width="5" stroke-linecap="round"/><path d="m117 158 5 5-7-2z" fill="#293C46"/><ellipse cx="100" cy="146" rx="8" ry="6" transform="rotate(42 100 146)" fill="#582D20"/></g></g>',
    celebrate:
      '<g class="majo-sparkles"><path d="m30 67 4 10 11 2-8 7 2 11-9-5-9 5 2-11-8-7 11-2z" fill="#E9B954"/><path d="m166 39 3 7 8 1-6 6 1 8-6-4-7 4 2-8-6-6 8-1z" fill="#E9B954"/><path d="m37 125-5 8m135-38 7 5m-20 59 6 8" stroke="#DB8367" stroke-width="4" stroke-linecap="round"/><circle cx="28" cy="111" r="3.5" fill="#5F9981"/><circle cx="178" cy="131" r="4" fill="#5F9981"/></g>',
    rest: '<g class="majo-sleep" fill="none" stroke="#668B89" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M151 70h10l-9 10h10m5-31h14l-13 14h14"/></g><path d="M62 167q38 17 76-1" fill="none" stroke="#C16C42" stroke-width="9" stroke-linecap="round"/>',
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 220" class="majo-motion majo-${pose}" role="img" aria-labelledby="${uid}-title"><title id="${uid}-title">${descriptions[pose]}</title><g transform="translate(20 12)"><ellipse class="majo-shadow" cx="100" cy="178" rx="53" ry="7" fill="#6B3F2D" opacity=".12"/><g class="majo-figure"><g class="majo-tail"><path d="M125 145c36 11 62-14 51-42c-7-18-28-10-40 15z" fill="#D96932" stroke="#8F381A" stroke-width="1.8"/><path d="M147 120q11 4 18 15" fill="none" stroke="#9A4124" stroke-width="8"/><path d="M158 106q12 5 16 15" fill="none" stroke="#F6B275" stroke-width="6"/><path d="M170 99q6 1 7 10" fill="none" stroke="#582D20" stroke-width="10" stroke-linecap="round"/></g><g class="majo-body"><ellipse cx="78" cy="169" rx="13" ry="8" fill="#582D20"/><ellipse cx="122" cy="169" rx="13" ry="8" fill="#582D20"/><path d="M62 126c-4 32 10 42 38 42s42-10 38-42z" fill="#783C26"/><ellipse cx="100" cy="147" rx="23" ry="17" fill="#DA672E"/><path d="M68 123q32 14 64 0l-4 12q-28 12-56-1z" fill="#203244"/><path d="m113 133 13 23-13-3-7-18z" fill="#E9B954"/>${leftArm}${rightArm}<g class="majo-head"><g class="majo-ear-l"><path d="M53 68c-10-24 9-34 25-16z" fill="#783C26" stroke="#582D20" stroke-width="2"/><path d="M57 64c-5-14 5-20 14-10z" fill="#FFF7ED"/></g><g class="majo-ear-r"><path d="M147 68c10-24-9-34-25-16z" fill="#783C26" stroke="#582D20" stroke-width="2"/><path d="M143 64c5-14-5-20-14-10z" fill="#FFF7ED"/></g><ellipse cx="100" cy="93" rx="47" ry="40" fill="#EF793B" stroke="#A74927" stroke-width="1.8"/><path d="M57 100q-9 7 1 15l-1 5 14-1m72-19q9 7-1 15l1 5-14-1" fill="#EF793B"/><ellipse cx="81" cy="79" rx="8.5" ry="4.8" transform="rotate(-12 81 79)" fill="#FFF7ED"/><ellipse cx="119" cy="79" rx="8.5" ry="4.8" transform="rotate(12 119 79)" fill="#FFF7ED"/><ellipse cx="68" cy="105" rx="15" ry="11" fill="#FFF7ED"/><ellipse cx="132" cy="105" rx="15" ry="11" fill="#FFF7ED"/><path d="M79 102q-3 10-7 16m49-16q3 10 7 16" fill="none" stroke="#AA4A27" stroke-width="4.4" stroke-linecap="round"/><ellipse cx="100" cy="108" rx="18" ry="13" fill="#FFF7ED"/><ellipse cx="65" cy="104" rx="6.5" ry="3.8" fill="#ED8A7A" opacity=".65"/><ellipse cx="135" cy="104" rx="6.5" ry="3.8" fill="#ED8A7A" opacity=".65"/>${eyes}<ellipse cx="100" cy="103" rx="5.5" ry="4" fill="#39251F"/><ellipse cx="98.5" cy="101.8" rx="1.7" ry="1" fill="#FFF" opacity=".7"/>${mouth}<path d="m68 55 32-15 32 15-32 13z" fill="#203244"/><path d="M77 60v9q23 9 46 0v-9" fill="#2F4354"/><path d="m69 55 31-13 30 13" fill="none" stroke="#3A5061" stroke-width="1.8"/><g class="majo-tassel"><path d="m128 56 10 15" stroke="#E9B954" stroke-width="2.6" stroke-linecap="round"/><circle cx="138" cy="74" r="4" fill="#E9B954"/></g></g>${props[pose]}</g></g></g></svg>`;
}
