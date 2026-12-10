(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ICONS = {
    brand:'<path d="M4 18V6h4l8 8V6h4v12h-4l-8-8v8Z" fill="currentColor" stroke="none"/>',
    route:'<circle cx="6" cy="5" r="2"/><circle cx="18" cy="19" r="2"/><path d="M6 7v4a4 4 0 0 0 4 4h4a4 4 0 0 0 4-4 4 4 0 0 0-4-4h-1M18 17v-3"/>',
    compass:'<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5L16 8Z"/>',
    folder:'<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3V7Z"/><path d="M3 10h18"/>',
    sprout:'<path d="M12 21v-9M12 13C5 14 3 10 3 5c6 0 9 3 9 8ZM12 17c0-7 3-10 9-10 0 6-3 10-9 10Z"/>',
    up:'<path d="M12 19V5m-6 6 6-6 6 6"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 2-2.5 2-2.5 4m0 3h.01"/>',
    settings:'<path d="m9 3-.7 3-2.6 1.5L3 7l-1 3 2.3 2-0.1 3L2 17l2 3 3-1 2 1.3 1 2.7h4l1-2.7 2-1.3 3 1 2-3-2.2-2 .1-3L22 10l-1-3-2.7.5L15.7 6 15 3H9Z" transform="translate(1 0) scale(.92)"/><circle cx="12" cy="12" r="3"/>',
    sparkles:'<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3ZM20 2v4m-2-2h4"/>',
    user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
    login:'<path d="M14 3h6v18h-6M3 12h12m-4-4 4 4-4 4"/>',
    logout:'<path d="M10 3H4v18h6m3-13 4 4-4 4m-5-4h13"/>',
    replay:'<path d="M4 10a8 8 0 1 1 1 8M4 4v6h6"/>',
    link:'<path d="m9 15 6-6m-7 8-2 2a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m4 2a4 4 0 0 1 0-6l4-4a4 4 0 0 1 6 6l-2 2" transform="translate(2 2) scale(.82)"/>',
    copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
    bowl:'<path d="M3 12h18a9 9 0 0 1-18 0Zm2 9h14M6 3c-2 3 2 3 0 6m6-6c-2 3 2 3 0 6m6-6c-2 3 2 3 0 6"/>',
    meal:'<circle cx="12" cy="13" r="7"/><path d="M2 3v7m-2-7v5a2 2 0 0 0 4 0V3M2 10v12M22 3v19m0-19c-3 2-3 7 0 8"/>',
    check:'<path d="m5 12 4 4L19 6"/>',
    search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    filter:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="var(--white)"/><circle cx="15" cy="12" r="2" fill="var(--white)"/><circle cx="8" cy="18" r="2" fill="var(--white)"/>',
    bookmark:'<path d="M6 3h12v18l-6-4-6 4V3Z"/>',
    book:'<path d="M12 5C8 2 4 3 2 4v15c3-1 6-1 10 1 4-2 7-2 10-1V4c-2-1-6-2-10 1Zm0 0v15"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18m-13 4h2m4 0h2m-8 3h2"/>',
    flag:'<path d="M5 22V3m0 0c5-4 9 4 14 0v10c-5 4-9-4-14 0"/>',
    globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 7h14M5 17h14"/>',
    arrowUpRight:'<path d="M7 17 17 7M7 7h10v10"/>',
    external:'<path d="M14 3h7v7m0-7L11 13M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5"/>',
    location:'<path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    school:'<path d="m2 8 10-5 10 5-10 5L2 8Zm4 3v7c4 3 8 3 12 0v-7M22 8v8"/>',
    close:'<path d="m6 6 12 12M6 18 18 6"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6l4 2"/>',
    shield:'<path d="m12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6l9-4Z"/><path d="m8 12 3 3 5-6"/>',
    heart:'<path d="M20.8 4.7a5.5 5.5 0 0 0-7.8 0L12 5.8l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.5a5.5 5.5 0 0 0 0-7.8Z"/>',
    download:'<path d="M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5"/>',
    plus:'<path d="M12 4v16M4 12h16"/>',
    document:'<path d="M14 2H5v20h14V7l-5-5Zm0 0v6h5M8 12h8m-8 4h8"/>',
    coffee:'<path d="M3 8h13v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8Zm13 0h3a3 3 0 0 1 0 6h-3M6 2v3m4-3v3m4-3v3"/>',
    compare:'<path d="M8 3v18m8-18v18M3 7h10m-10 10h10M12 11h9M12 6h9M12 17h9"/>',
    passport:'<rect x="4" y="2" width="16" height="20" rx="2"/><circle cx="12" cy="10" r="4"/><path d="M8 10h8m-4-4v8m-3 4h6"/>',
    archive:'<path d="M4 8h16v13H4V8Zm-1-5h18v5H3V3Zm6 9h6"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
    mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 5 10 8L22 5"/>',
    trophy:'<path d="M7 3h10v6a5 5 0 0 1-10 0V3Zm0 2H3v3a5 5 0 0 0 5 5m9-8h4v3a5 5 0 0 1-5 5m-4 1v6m-4 1h8"/>'
  };
  function icon(name, cls = '') { return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.sparkles}</svg>`; }
  const COUNTRY = new Proxy(Object.fromEntries(Object.entries(COUNTRY_DATA).filter(([id])=>PROGRAMS.some(p=>p.country===id))), {get(target,key){const c=target[key]; if(!c)return undefined; return {...c,name:language()==='en'?(c.en||c.english||c.name):c.name,english:c.en||c.english||c.name,tagline:language()==='en'?(c.taglineEn||t(c.tagline||'Satu dunia, banyak kemungkinan.')):(c.tagline||'Satu dunia, banyak kemungkinan.'),alt:language()==='en'?(c.altEn||t(c.alt||c.name)):(c.alt||c.name)};}});
  function countryDisplayName(id) { const c=COUNTRY[id]||COUNTRY_DATA[id]; return c ? (language()==='en'?(c.en||c.english||c.name):c.name) : id; }
  const CHECK_TEXT = {
    eligibility: ['Pelajari syarat resmi', 'Cek jenjang, kewarganegaraan, bahasa, dan jalur pendaftaran. Tandai setelah kamu memeriksanya.'],
    cv: ['CV atau riwayat aktivitas siap', 'Tinjau pengalaman, aktivitas, dan pencapaian yang relevan.'],
    academic: ['Dokumen akademik siap', 'Periksa rapor / transkrip, ijazah, dan terjemahan yang diminta.'],
    statement: ['Esai atau rencana studi siap', 'Periksa alasan studi, tujuan, format, dan batas kata.'],
    reference: ['Dokumen tambahan ditinjau', 'Cek bukti bahasa, rekomendasi, portofolio, atau proposal sesuai program.']
  };
  const fieldChoices = ['Teknologi & data', 'Teknik & sains', 'Bisnis & ekonomi', 'Sosial & kebijakan', 'Seni & desain', 'Kesehatan & kehidupan', 'Pendidikan & bahasa', 'Masih menjelajah'];
  let recovered = false;
  let storageAvailable = true;
  let state;
  try {
    const raw = localStorage.getItem(NM.STORAGE_KEY);
    state = raw ? NM.normalizeState(JSON.parse(raw), PROGRAMS) : NM.defaultState();
  }
  catch (error) { state = NM.defaultState(); if (error instanceof SyntaxError) recovered = true; else storageAvailable = false; }
  const VIEWS = ['home', 'explore', 'calendar', 'plans', 'support', 'login', 'signup', 'profile', 'settings'];
  let view = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : state.lastView;
  let filters = { q: '', country: '', degree: '', type: 'all', sort: 'recommended', page: 1 };
  let catalogFiltersOpen = false;
  let planFilter = 'all';
  const comparing = new Set();
  let pendingImport = null;
  let focusReturn = null;
  let suppressFocusRestore = false;
  let dialogType = '';
  let currentPlan = '';
  let uniqueCounter = 0;
  let heroPose = null;
  let mascotTimer;
  let announcementTimer;

  function language(){return state?.settings?.language==='en'?'en':'id';}
  function degreeLabel(value){return language()==='en'?({S1:'Bachelor’s',S2:'Master’s',S3:'PhD'}[value]||value):value;}
  function intlLocale(){return language()==='en'?'en-GB':'id-ID';}
  let translatorLanguage='', translator;
  function t(key,params={}){const lang=language();if(translatorLanguage!==lang){translator=NMI18N.createTranslator(lang);translatorLanguage=lang;}return translator(key,params);}
  function H(strings,...values){return NMI18N.template(language(),strings,values);}
  function localizedNextAction(){const n=NM.nextAction(state,allPrograms().map(localizedProgram));return {...n,title:t(n.title),description:t(n.description),button:t(n.button)};}
  function applyLanguageChrome(){
    document.documentElement.lang=language();
    document.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=t(el.dataset.i18n);});
    document.querySelectorAll('[data-i18n-aria]').forEach(el=>el.setAttribute('aria-label',t(el.dataset.i18nAria)));
    document.querySelectorAll('[data-i18n-title]').forEach(el=>el.setAttribute('title',t(el.dataset.i18nTitle)));
    const button=$('languageButton');if(button){button.textContent=language()==='id'?'EN':'ID';button.setAttribute('aria-label',language()==='id'?'Switch to English':'Ganti ke Bahasa Indonesia');}
    const meta=document.querySelector('meta[name="description"]');if(meta)meta.content=t('NextMajor membantu kamu menemukan beasiswa dan kampus, menyiapkan aplikasi, dan merayakan langkah nyata bersama Majo.');
  }
  function setLanguage(lang){
    if(!['id','en'].includes(lang)||language()===lang)return;
    if(view==='profile')accountRememberDraft();
    const previousDialog=dialogType, previousPlan=currentPlan;
    state.settings.language=lang;save();render();
    if($('modal').open){
      if(previousDialog==='settings')settingsDialog();
      else if(previousDialog==='plan'&&previousPlan)planDialog(previousPlan);
      else closeDialog();
    }
    toast('Perubahan bahasa tersimpan.');
  }
  const fmtDate = date => NM.isValidDate(date) ? new Intl.DateTimeFormat(intlLocale(), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(H`${date}T12:00:00`)) : t('Belum ditentukan');
  const localizedProgram = p => p && language()==='en' && p.en ? {...p,...p.en} : p;
  const allPrograms = () => NM.allPrograms(state, PROGRAMS);
  const program = id => localizedProgram(allPrograms().find(p => p.id === id));
  const active = id => !!state.plans[id] && !state.plans[id].archived;
  function localizeMajo(svg){return svg.replace(/(<title[^>]*>)([^<]*)(<\/title>)/g,(_,a,text,b)=>a+esc(t(text))+b);}
  function majo(pose = 'wave', id = 'majo') { return H`<div class="majo-holder">${localizeMajo(majoSVG(pose, H`${id}-${++uniqueCounter}`))}</div>`; }
  function heroMajo(pose = 'wave') {
    const scene = ({wave:'account',search:'explore',study:'plans',plan:'plans',celebrate:'account',rest:'account'})[pose] || 'account';
    const image = ASSETS.majo?.[scene];
    return image ? `<div class="majo-holder"><img class="hero-majo-image" src="${esc(image)}" width="220" height="220" alt="" fetchpriority="high"></div>` : majo(pose, 'hero');
  }
  function logo(p) {
    const url=ASSETS.logos[p.logo] || p.logoUrl || '';
    const valid=/^(data:image\/|https:\/\/)/.test(url);
    const initial=String(p.logoLabel||p.name).split(/\s+/).filter(x=>!['the','of','and'].includes(x.toLowerCase())).map(x=>x[0]).slice(0,3).join('').toUpperCase();
    return H`<div class="institution-logo ${valid?'':'logo-initials'} ${p.logoDark?'logo-dark':''}"><span class="logo-fallback" ${valid?'hidden':''} aria-label="${esc(p.name)}">${esc(initial)}</span>${valid?H`<img src="${esc(url)}" alt="${esc(p.logoLabel||p.provider||p.name)}" width="126" height="64" loading="lazy" referrerpolicy="no-referrer">`:''}</div>`;
  }

  function save() {
    try { localStorage.setItem(NM.STORAGE_KEY, JSON.stringify(state)); storageAvailable = true; }
    catch (_) { storageAvailable = false; }
    $('storageWarning').hidden = storageAvailable;
  }
  function motionAllowed() { return !state.settings.reducedMotion && !matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function applyMotion() { document.body.classList.toggle('motion-off', state.settings.reducedMotion); document.body.dataset.motion = state.settings.reducedMotion ? 'off' : 'on'; if(!motionAllowed())document.getAnimations?.().forEach(a=>a.cancel()); }
  function replayMajo(button) {
    if (!motionAllowed()) { toast(L('Animasi dikurangi oleh pengaturan aplikasi atau perangkatmu.','Motion is reduced by your app or device settings.')); return; }
    const moving=button.querySelector('.majo-animated') || button.closest('.coffee-scene')?.querySelector('.majo-animated');
    if (!moving) return;
    moving.classList.remove('is-animated');
    void moving.offsetWidth;
    moving.classList.add('is-animated');
    announce(L('Majo menyapamu.','Majo says hello.'));
  }
  function toast(message, celebration = false) {
    const el = document.createElement('div'); el.className = 'toast';
    el.innerHTML = icon(celebration ? 'sparkles' : 'check') + H`<span>${esc(t(message))}</span>`;
    const region = $('modal').open ? $('modalToasts') : $('toasts');
    (region || $('toasts')).replaceChildren(el); setTimeout(() => { if (el.isConnected) el.remove(); }, 4200);
    if (celebration) celebrate();
  }
  function announce(message) { clearTimeout(announcementTimer); announcementTimer = setTimeout(() => { $('announcement').textContent = t(message); }, 250); }
  function celebrate() {
    if (!motionAllowed()) return;
    for (let i = 0; i < 18; i++) {
      const dot = document.createElement('i'); dot.className = 'confetti-piece';
      dot.style.cssText = H`--left:${40 + Math.random() * 20}%;--color:${['#df7947','#e8bd60','#649981','#9cbac0'][i % 4]};--x:${(Math.random() - .5) * 450}px;--y:${50 + Math.random() * 260}px;--rot:${Math.random() * 180}deg`;
      ($('modal').open ? $('modal') : document.body).appendChild(dot); setTimeout(() => dot.remove(), 1200);
    }
  }
  function rewardDelta(previous, fallback) { const gained = NM.totalXP(state) - previous; toast(gained ? H`${fallback} · +${gained} XP` : fallback, gained > 0); }
  function levelInfo() {
    const xp = NM.totalXP(state); let level = 0;
    NM.LEVELS.forEach((l, i) => { if (xp >= l.xp) level = i; });
    const current = {...NM.LEVELS[level],name:t(NM.LEVELS[level].name)}, next = NM.LEVELS[level + 1] ? {...NM.LEVELS[level+1],name:t(NM.LEVELS[level+1].name)} : null;
    return { xp, level, current, next, percent: next ? Math.round((xp - current.xp) / (next.xp - current.xp) * 100) : 100 };
  }
  // V19: animation follows an actual state change. The DOM and saved state
  // update immediately; motion never delays a click, save, or removal.
  let renderedView = '';
  const motionOptions = {duration:220,easing:'cubic-bezier(.2,.75,.25,1)'};
  const stripSelector = '.filter-tabs,.task-segments,.calendar-kind-filters,.nav-list';
  function stripKey(el) { return el.id || [...el.classList].join(' '); }
  const selectedIn=el=>el.querySelector('[aria-pressed="true"],a[aria-current="page"]');
  const selectedKey=el=>el?.dataset.filter||el?.dataset.kind||el?.dataset.view||el?.id||'';
  function captureStrips() {
    return new Map([...document.querySelectorAll(stripSelector)].map(el=>[stripKey(el),{left:el.scrollLeft,selected:selectedKey(selectedIn(el))}]));
  }
  function restoreStrips(previous) {
    document.querySelectorAll(stripSelector).forEach(el=>{
      const prior=previous.get(stripKey(el));
      if(prior)el.scrollLeft=prior.left;
      const selected=selectedIn(el);
      if(prior&&selected&&prior.selected!==selectedKey(selected)&&motionAllowed()&&typeof selected.animate==='function')selected.animate([{opacity:.8,transform:'scale(.97)'},{opacity:1,transform:'none'}],{...motionOptions,duration:180});
      if(!selected||el.scrollWidth<=el.clientWidth)return;
      const rail=el.getBoundingClientRect(), item=selected.getBoundingClientRect();
      if(item.left<rail.left+4)el.scrollLeft+=item.left-rail.left-4;
      else if(item.right>rail.right-4)el.scrollLeft+=item.right-rail.right+4;
    });
  }
  function motionRows(root) {
    return [...root.querySelectorAll('[data-program], .plan-card, .personal-task-row, .calendar-event')].map(el=>{
      const key=el.dataset.program||(el.classList.contains('plan-card')?'plan:'+el.querySelector('[data-id]')?.dataset.id:el.classList.contains('personal-task-row')?'task:'+el.querySelector('[data-personal-check]')?.dataset.personalCheck:'calendar:'+el.querySelector('h3')?.textContent+':'+(el.querySelector('[data-event]')?.dataset.event||el.querySelector('[data-id]')?.dataset.id||''));
      return [key,el];
    }).filter(([key])=>key);
  }
  function captureRows(root) {
    if(!motionAllowed()||typeof root.animate!=='function')return null;
    return new Map(motionRows(root).map(([key,el])=>[key,el.getBoundingClientRect()]));
  }
  function animateRows(root, previous) {
    if(!previous||!motionAllowed())return;
    const current=motionRows(root);
    current.forEach(([key,el])=>{
      const now=el.getBoundingClientRect();
      if(!now.width||!now.height||now.bottom<0||now.top>innerHeight+120)return;
      const old=previous.get(key);
      if(!old)el.animate([{opacity:.65,transform:'translateY(6px)'},{opacity:1,transform:'none'}],motionOptions);
      else {const x=old.left-now.left,y=old.top-now.top;
        if(Math.abs(x)+Math.abs(y)>3&&Math.abs(y)<innerHeight)el.animate([{transform:`translate(${x}px,${y}px)`},{transform:'none'}],motionOptions);
      }
    });
    for(const [prefix,selector] of [['plan:','.plan-grid>.empty-state'],['task:','.personal-task-list>.task-empty'],['calendar:','.calendar-event-grid>.calendar-empty']]) {
      if([...previous.keys()].some(k=>k.startsWith(prefix))&&!current.some(([key])=>key.startsWith(prefix)))root.querySelectorAll(selector).forEach(revealPanel);
    }
  }
  function revealPanel(el) {
    if(el&&motionAllowed()&&typeof el.animate==='function')el.animate([{opacity:.65,transform:'translateY(4px)'},{opacity:1,transform:'none'}],motionOptions);
  }
  function updateChrome() {
    const names = { home: t('Perjalananku'), explore: t('Jelajahi'), calendar:t('Kalender'), plans: t('Rencanaku'), support: 'Traktir', profile:L('Akun saya','My account'), settings:L('Pengaturan','Settings'), login:L('Masuk','Log in'), signup:L('Daftar','Sign up') };
    applyLanguageChrome();
    $('sidebarGuideLabel').textContent=L('Panduan','Guide');
    $('sidebarSecondary').setAttribute('aria-label',L('Dukungan dan panduan','Support and guide'));
    const navNames={home:L('Perjalanan','Journey'),explore:L('Jelajahi','Explore'),calendar:L('Kalender','Calendar'),plans:L('Rencana','Plans')};
    document.querySelectorAll('[data-nav-label]').forEach(el=>{
      const label = navNames[el.dataset.navLabel];
      el.innerHTML = el.dataset.navLabel === 'home'
        ? `<span class="nav-label-full">${esc(label)}</span><span class="nav-label-compact">${L('Beranda','Journey')}</span>`
        : esc(label);
    });
    $('navCount').textContent = NM.activePlans(state).length;
    $('navCount').hidden = !NM.activePlans(state).length;
    document.querySelectorAll('.nav-item').forEach(el => { const yes = el.dataset.view === view; el.classList.toggle('active', yes); if (yes) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current'); });
    $('profileButton').innerHTML = state.profile.name ? esc(state.profile.name.split(/\s+/).map(p => p[0]).slice(0, 2).join('').toUpperCase()) : icon('user');
    $('profileButton').classList.toggle('active',['profile','settings','login','signup'].includes(view));
    $('startButton').textContent = NM.profileComplete(state) ? L('Lanjutkan','Continue') : L('Mulai','Get started');
    $('storageWarning').hidden = storageAvailable;
    document.title = H`${names[view]} · NextMajor`;
  }
  function render() {
    const main=$('main');
    const same=renderedView===view;
    const strips=captureStrips();
    const previous=same?captureRows(main):null;
    updateChrome();
    main.innerHTML = view === 'home' ? homeHTML() : view === 'explore' ? exploreHTML() : view==='calendar'?calendarController.renderHTML()+footerHTML():view==='support'?supportHTML():['login','signup','profile','settings'].includes(view)?accountHTML(view)+footerHTML():plansHTML();
    document.body.dataset.view=view;
    initAccountChrome();
    $('backToTop').setAttribute('aria-label', L('Kembali ke atas', 'Back to top'));
    refreshCompareTray();
    restoreStrips(strips);
    if(same)animateRows(main,previous);
    else if(renderedView) {main.getAnimations?.().forEach(a=>a.cancel());revealPanel(main);}
    renderedView=view;
  }
  function navigate(where, opts = {}) {
    if (!VIEWS.includes(where)) return;
    closeAccountMenu();
    if ($('modal').open) { suppressFocusRestore = true; closeDialog(); }
    view = where; state.lastView = ['login','signup'].includes(where)?'home':where; save();
    if (opts.clear) filters = { q: '', country: '', degree: '', type: 'all', sort: 'recommended', page: 1 };
    if (opts.country !== undefined) filters.country = opts.country;
    if (opts.planFilter) planFilter = opts.planFilter;
    if (location.hash !== H`#${where}`) history.pushState(null, '', H`#${where}`);
    render(); window.scrollTo({ top: 0, behavior: 'instant' }); $('main').focus({ preventScroll: true });
  }
  function footerHTML() {
    return `<footer class="bottom-note">
      <div class="footer-identity">
        <div class="footer-copy"><strong class="brand-word footer-wordmark">Next<em>Major</em></strong><p>${L('Langkah berikutnya dimulai di sini.', 'Your next chapter starts here.')}</p></div>
        <button type="button" class="btn secondary footer-guide" data-action="help">${icon('help')}${L('Panduan', 'Guide')}</button>
      </div>
      <p class="footer-application-note">${icon('external')}<span>${L('Pendaftaran dilakukan di portal resmi.', 'Applications are submitted through official portals.')}</span></p>
    </footer>`;
  }
  function pageHeaderHTML({title,description,actions='',symbol='',context=[]}) {
    const pose=({explore:'explore',calendar:'calendar',plans:'plans',support:'support'}[view]||'account');
    const image=ASSETS.majo?.[pose];
    return `<section class="page-header">${ASSETS.journeyHero?`<img class="header-landscape" src="${ASSETS.journeyHero}" width="1800" height="600" alt="" fetchpriority="high">`:''}<div class="page-header-copy"><h1>${esc(title)}</h1>${description?`<p>${esc(description)}</p>`:''}<div class="page-header-bottom">${context.length?`<div class="page-header-context">${context.map(item=>`<span>${item.value!==undefined?`<strong>${esc(item.value)}</strong> `:''}${esc(item.label)}</span>`).join('')}</div>`:''}${actions?`<div class="page-header-actions">${actions}</div>`:''}</div></div><div class="page-header-art" aria-hidden="true"><span class="majo-animated is-animated" data-motion-style="${pose}">${image?`<img class="page-majo" src="${image}" width="180" height="180" alt="" fetchpriority="high">`:majo(pose==='explore'?'search':pose==='account'?'wave':'plan','page')}</span></div></section>`;
  }
  function homeHTML() {
    const next = localizedNextAction(); const globalMilestones = NM.milestones(state); const level = levelInfo();
    const journeyId = next.id || (next.kind === 'submitted' ? NM.activePlans(state).find(p => p.stage === 'submitted')?.id : '');
    const journeyPlan = journeyId ? state.plans[journeyId] : null;
    const m = journeyPlan ? [NM.profileComplete(state), journeyPlan.checks.eligibility, NM.ready(journeyPlan), journeyPlan.stage === 'submitted'] : [NM.profileComplete(state),false,false,false];
    const firstName = state.profile.name.split(' ')[0];
    const fresh = next.kind === 'profile';
    const title = fresh ? L('Mimpi besar.<br>Mulai dari <em>satu langkah.</em>','Dream big.<br>Start with <em>one small step.</em>') : esc(next.title);
    const stepLabels = [t('Tentukan arah'), t('Pilih peluang'), t('Siapkan aplikasi'), t('Catat pengiriman')];
    const stepDescriptions = [t('Kenali tujuan studimu'), t('Pelajari syarat resmi'), t('Bereskan satu per satu'), t('Rayakan langkahmu')];
    const currentStep = m.indexOf(false);
    const agenda = NM.activePlans(state).filter(p => p.stage !== 'submitted' && p.targetDate).sort((a, b) => a.targetDate.localeCompare(b.targetDate)).slice(0, 3);
    return H`<div class="journey-welcome"><p>${firstName?L(`Selamat datang, ${esc(firstName)}.`,`Welcome, ${esc(firstName)}.`):L('Masa depanmu, dimulai di sini.','Your next chapter starts here.')}</p></div>
    ${NM.profileComplete(state) ? H`<div class="goal-chip">${icon('compass')}<p><strong>${esc(degreeLabel(state.profile.degree))} · ${esc(t(state.profile.field))}</strong><span class="muted"> · ${state.profile.countries.length ? state.profile.countries.map(c => esc(countryDisplayName(c))).join(', ') : t('Terbuka untuk semua negara')}</span></p><button class="btn ghost small" data-action="profile">Ubah tujuan</button></div>` : ''}
    <section class="hero hero-continuous" aria-labelledby="heroTitle"><img class="journey-panorama" src="${ASSETS.journeyHero}" alt="" width="1800" height="600" fetchpriority="high"><div class="hero-copy">${fresh?'':`<p class="next-action-label">${L('Langkah berikutnya','Your next step')}</p>`}<h1 id="heroTitle">${title}</h1><p class="hero-description">${esc(next.description)}</p>${fresh ? H(['<button class="btn ghost hero-explore" data-action="view" data-view="explore">Jelajahi dulu</button>']) : ''}</div>
    <div class="hero-art"><div class="majo-companion"><div class="hero-bubble" id="heroBubble"><span class="hero-speaker">Majo</span><span class="hero-message" id="heroMessage" role="status" aria-live="polite" aria-atomic="true">${next.kind==='submitted'?L('Aku bangga sama langkahmu!','I’m proud of your next step!'):fresh?L('Aku Majo. Yuk, cari langkahmu.','I’m Majo. Let’s find your next step.'):L('Satu langkah dulu. Aku temani.','One step at a time. I’m with you.')}</span><button class="btn primary hero-next" data-action="next">${icon(fresh ? 'compass' : next.kind === 'submitted' ? 'flag' : 'book')}${esc(next.button)}</button></div><button class="mascot-button" data-action="pet" aria-label="${L('Sapa Majo','Say hello to Majo')}" aria-describedby="heroMessage"><span class="majo-animated is-animated" data-motion-style="journey">${heroMajo(heroPose || next.pose)}</span></button></div></div></section>
    <div class="journey-header"><div><h2>${journeyId ? t('Langkah untuk pilihanmu') : t('Jalur menuju mimpimu')}</h2>${journeyId ? H`<p class="small-note" style="margin-top:5px">${esc(program(journeyId).name)}</p>` : ''}</div><small>${m.filter(Boolean).length} dari 4 tahap dilalui</small></div><div class="journey-steps" aria-label="Empat tahap perjalanan">${stepLabels.map((label, i) => H`<button class="journey-step ${m[i] ? 'done' : i === currentStep ? 'current' : ''}" data-action="step" data-step="${i}" data-plan-context="${journeyId || ''}" ${i === currentStep ? 'aria-current="step"' : ''}><span class="step-num">${m[i] ? icon('check') : i + 1}</span><span><strong>${label}</strong><small>${m[i] ? t('Tahap ini sudah dilalui') : stepDescriptions[i]}</small></span></button>`).join('')}</div>
    <div class="home-lower"><section><div class="section-heading"><div><h2>${L('Kenali negara tujuan','Find your destination')}</h2><p>${L('Lihat beasiswa dan kampus di setiap negara.','Browse scholarships and universities by country.')}</p></div><button class="text-link" data-action="countries">Lihat semua negara</button></div><div class="country-grid">${['japan', 'canada', 'china', 'indonesia'].filter(c=>COUNTRY[c]).map(countryCard).join('')}</div></section><section class="passport-card card" aria-label="Paspor perjalanan"><div class="passport-top"><span class="passport-icon">${icon('passport')}</span><div><h2>Paspor perjalananmu</h2><p class="level-title">${esc(level.current.name)} · Level ${level.level + 1}</p></div></div><div class="xp-line"><strong>${level.xp} XP terkumpul</strong><span>${level.next ? H`${level.next.xp} XP` : t('Level tertinggi')}</span></div><div class="progress-track" role="progressbar" aria-valuenow="${level.percent}" aria-valuemin="0" aria-valuemax="100" aria-label="Progres level"><span style="width:${level.percent}%"></span></div><div class="passport-stamps">${['compass','book','document','flag'].map((name, i) => H`<span class="mini-stamp ${globalMilestones[i] ? 'unlocked' : ''}" title="${stepLabels[i]}${globalMilestones[i] ? t(': tercapai') : t(': belum tercapai')}">${icon(name)}</span>`).join('')}</div><p>Setiap persiapan nyata mengisi paspormu. Tidak perlu mengejar streak.</p><button class="text-link" data-action="passport">Lihat pencapaian</button></section></div>
    ${agenda.length ? H`<section class="agenda-section card" style="margin-top:24px"><div class="section-heading"><div><h2>Target terdekatmu</h2><p>Target pribadi yang kamu tentukan sendiri.</p></div><button class="text-link" data-action="view" data-view="plans">Semua rencana</button></div>${agenda.map(p => { const d = new Date(p.targetDate + 'T12:00:00'); const overdue = p.targetDate < NM.localToday(); return H`<div class="agenda-row"><div class="date-tile"><strong>${d.getDate()}</strong>${new Intl.DateTimeFormat(intlLocale(), { month: 'short' }).format(d)}</div><div class="agenda-copy"><h3>${esc(program(p.id).name)}</h3><p class="${overdue ? 'overdue' : ''}">${overdue ? t('Target lewat · Atur ulang dengan tenang') : H`${NM.completedChecks(p)} dari 5 persiapan selesai`}</p></div><button class="btn secondary small" data-action="plan" data-id="${p.id}">${overdue ? t('Tinjau target') : t('Lanjutkan')}</button></div>`; }).join('')}</section>` : ''}
    ${footerHTML()}`;
  }
  function countryCard(id) { const c = COUNTRY[id]; const count = PROGRAMS.filter(p => p.country === id).length; return H`<button class="country-card" data-action="country" data-country="${id}"><img src="${ASSETS.countries[id] || ASSETS.countries.global}" alt="${c.alt}" loading="lazy" width="600" height="400"><div class="country-copy"><div><h3>${c.name}</h3><p>${L(`${count} peluang untuk dijelajahi`,`${count} ${count===1?'opportunity':'opportunities'} to explore`)}</p></div>${icon('compass')}</div></button>`; }
  function preferenceReasons(p) { const reasons = []; if (state.profile.degree && p.levels.includes(state.profile.degree)) reasons.push(H`Jenjang ${degreeLabel(state.profile.degree)}`); if (state.profile.countries.includes(p.country)) reasons.push(t('Negara pilihanmu')); return reasons; }
  function opportunityCount(n){return language()==='en'?`${n} ${n===1?'opportunity':'opportunities'}`:`${n} peluang`;}
  function programDegreeText(program) {
    return program.levels.length ? program.levels.map(degreeLabel).join(' / ')
      : L('Cek jenjang di situs kampus','Check study levels with the university');
  }
  function programRankings(program) {
    return [
      {key:'qs', label:'QS World University Rankings', year:program.qsYear||program.qsEdition, rank:program.qsRank, url:program.qsUrl||program.qsSource||'https://www.topuniversities.com/world-university-rankings'},
      {key:'the', label:'Times Higher Education World University Rankings', year:program.theYear, rank:program.theRank, url:program.theSource}
    ].filter(ranking => ranking.rank);
  }
  function rankingBadges(program) {
    return programRankings(program).map(({key,year,rank}) => `<span class="${key}-rank">${key.toUpperCase()} ${esc(year)} · ${esc(rank)}</span>`).join('');
  }
  function rankingDetails(program) {
    const rankings = programRankings(program);
    if (!rankings.length) return '';
    const rows = rankings.map(({label,year,rank,url}) =>
      `<div class="info-box">${icon('school')}<p><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label} ${esc(year)}</a> · <strong>${esc(rank)}</strong></p></div>`).join('');
    return `<div class="ranking-facts">${rows}<p class="small-note">${t('Peringkat bukan ukuran kelayakan atau peluang diterima.')}</p></div>`;
  }
  function filteredPrograms() {
    const query=filters.q.toLocaleLowerCase(intlLocale()).trim();
    const rankKey = {qs:'qsRankNumber',the:'theRankNumber'}[filters.sort];
    return PROGRAMS.map(localizedProgram).filter(p=>(!query||H`${p.name} ${p.provider} ${p.rankingAliases?.join(' ')||''} ${COUNTRY[p.country]?.name||p.country} ${COUNTRY[p.country]?.english||''} ${p.summary} ${p.en?.summary||''}`.toLocaleLowerCase(intlLocale()).includes(query))&&(!filters.country||p.country===filters.country)&&(!filters.degree||p.levels.includes(filters.degree))&&(filters.type==='all'||filters.type===p.type))
    .sort((a,b)=>filters.sort==='name'?a.name.localeCompare(b.name,intlLocale()):rankKey?((a[rankKey]??Infinity)-(b[rankKey]??Infinity)||a.name.localeCompare(b.name,intlLocale())):preferenceReasons(b).length-preferenceReasons(a).length);
  }

  function exploreHTML() {
    const c=filters.country?COUNTRY[filters.country]:null;
    const applied=[filters.country&&{key:'country',label:c?.name},filters.degree&&{key:'degree',label:degreeLabel(filters.degree)}].filter(Boolean);
    return H`${pageHeaderHTML({title:L('Jelajahi peluang','Explore opportunities'),description:L('Cari yang sesuai tujuanmu. Bandingkan, lalu simpan pilihanmu.','Find what fits your goals. Compare, then save your choices.'),actions:`<button class="btn secondary" data-action="countries">${icon('globe')}${L('Negara tujuan','Destinations')}</button>`,context:[{value:PROGRAMS.filter(p=>p.type==='scholarship').length,label:L('beasiswa','scholarships')},{value:PROGRAMS.filter(p=>p.type==='university').length,label:L('kampus','universities')},{value:Object.keys(COUNTRY).length,label:L('tujuan','destinations')}]})}
    <section class="catalog-toolbar" aria-label="${L('Pencarian dan filter','Search and filters')}"><div class="catalog-search-row"><div class="search-field"><label for="searchInput">${L('Cari peluang','Search opportunities')}</label><div class="search-box">${icon('search')}<input id="searchInput" type="search" autocomplete="off" placeholder="${L('Nama beasiswa, kampus, atau negara','Scholarship, university, or destination')}" value="${esc(filters.q)}"></div></div><button class="btn secondary filter-trigger" id="filterButton" data-action="open-filters" aria-expanded="${catalogFiltersOpen}" aria-controls="catalogFilterForm">${icon('filter')}${L('Filter','Filters')}${applied.length?`<span class="count-pill">${applied.length}</span>`:''}</button></div>${catalogFilterHTML()}${applied.length?`<div class="applied-filters" aria-label="${L('Filter aktif','Applied filters')}">${applied.map(f=>`<button class="filter-chip" data-action="remove-filter" data-filter="${f.key}" aria-label="${esc(L('Hapus filter ','Remove filter ')+f.label)}">${esc(f.label)}${icon('close')}</button>`).join('')}<button class="text-link" data-action="reset-filters">${L('Hapus semua','Clear all')}</button></div>`:''}</section>
    <div class="tab-row"><div class="segmented" role="group" aria-label="${L('Jenis peluang','Opportunity type')}">${[['all',t('Semua')],['scholarship',t('Beasiswa')],['university',t('Kampus')]].map(([id,label])=>H`<button class="segment ${filters.type===id?'active':''}" data-action="filter-type" data-type="${id}" aria-pressed="${filters.type===id}">${label}</button>`).join('')}</div><span class="result-count" id="resultCount">${opportunityCount(filteredPrograms().length)}</span></div>
    <section id="catalog" class="catalog-grid" aria-label="Peluang studi">${catalogHTML()}</section><div id="catalogPagination">${paginationHTML()}</div><div class="catalog-personal-note">${icon('plus')}<span>${L('Belum menemukan pilihanmu?','Can’t find your opportunity?')}</span><button class="text-link" data-action="personal-program">${L('Tambahkan sendiri ke Rencanaku','Add it to My plans')}</button></div><p class="small-note qs-source-note">${t('Peringkat bukan ukuran kelayakan atau peluang diterima.')} <a href="https://www.topuniversities.com/world-university-rankings" target="_blank" rel="noopener noreferrer">QS World University Rankings 2027</a> · <a href="https://www.timeshighereducation.com/world-university-rankings/2027/world-ranking" target="_blank" rel="noopener noreferrer">Times Higher Education World University Rankings 2027</a></p>${footerHTML()}`;
  }
  function catalogFilterHTML() {
    return `<form id="catalogFilterForm" class="filter-panel" aria-label="${L('Filter peluang','Opportunity filters')}"${catalogFiltersOpen?'':' hidden'}><div class="field"><label for="countryFilter">${L('Negara tujuan','Destination')}</label><select id="countryFilter" name="country" class="input select-control"><option value="">${L('Semua negara','All destinations')}</option>${Object.entries(COUNTRY).sort((a,b)=>a[1].name.localeCompare(b[1].name,intlLocale())).map(([id,c])=>`<option value="${id}" ${filters.country===id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div><div class="field"><label for="degreeFilter">${L('Jenjang studi','Degree level')}</label><select id="degreeFilter" name="degree" class="input select-control"><option value="">${L('Semua jenjang','All degree levels')}</option>${['S1','S2','S3'].map(id=>`<option value="${id}" ${filters.degree===id?'selected':''}>${esc(degreeLabel(id))}</option>`).join('')}</select></div><div class="field"><label for="sortFilter">${L('Urutkan hasil','Sort results')}</label><select id="sortFilter" name="sort" class="input select-control"><option value="recommended" ${filters.sort==='recommended'?'selected':''}>${t('Sesuai preferensi')}</option><option value="qs" ${filters.sort==='qs'?'selected':''}>${t('Peringkat QS')}</option><option value="the" ${filters.sort==='the'?'selected':''}>${L('Peringkat THE','THE rank')}</option><option value="name" ${filters.sort==='name'?'selected':''}>${t('Nama A–Z')}</option></select></div><div class="filter-panel-footer"><button class="btn ghost" type="button" data-action="clear-filter-options">${L('Reset pilihan','Reset choices')}</button><button class="btn primary" type="submit">${L('Terapkan filter','Apply filters')}</button></div></form>`;
  }

  function catalogHTML() {
    const list=filteredPrograms(); filters.page=Math.max(1,Math.min(filters.page||1,Math.ceil(list.length/12)||1));
    return list.length?list.slice((filters.page-1)*12,filters.page*12).map(cardHTML).join(''):H`<div class="empty-state">${majo('rest','empty')}<h2>Belum ada pilihan di filter ini.</h2><p>Coba negara atau jenjang lain. Kamu juga bisa mencari dengan nama program yang lebih singkat.</p><button class="btn secondary" data-action="reset-filters">Reset filter</button></div>`;
  }
  function paginationHTML() {
    const total=filteredPrograms().length,pages=Math.ceil(total/12),page=filters.page||1;
    if(pages<2)return '';
    return H`<nav class="pagination" aria-label="Halaman katalog"><button class="btn secondary small" data-action="catalog-page" data-page="${page-1}" ${page<=1?'disabled':''}>Sebelumnya</button><span>${t('Menampilkan {from}–{to} dari {total} peluang',{from:(page-1)*12+1,to:Math.min(page*12,total),total})}</span><button class="btn secondary small" data-action="catalog-page" data-page="${page+1}" ${page>=pages?'disabled':''}>Berikutnya</button></nav>`;
  }

  function cardHTML(p) {
    const saved=active(p.id), reasons=preferenceReasons(p), university=p.type==='university';
    const provider=!university && p.provider && p.provider.trim().toLowerCase()!==p.name.trim().toLowerCase();
    return H`<article class="opportunity card refined-card" data-program="${p.id}"><div class="opportunity-top">${logo(p)}<button class="save-icon ${saved?'saved':''}" data-action="save" data-id="${p.id}" aria-label="${saved?t('Buka rencana'):t('Simpan')} ${esc(p.name)}" title="${saved?t('Tersimpan · Buka rencana'):t('Simpan ke rencana')}">${icon(saved?'check':'bookmark')}</button></div><div class="card-type">${icon(university?'school':'sparkles')}<span>${university?t('KAMPUS'):t('BEASISWA')} · ${esc(COUNTRY[p.country]?.name||p.country)}</span></div><h2><button type="button" class="card-title-button" data-action="detail" data-id="${p.id}">${esc(p.name)}</button></h2>${provider?H`<p class="provider">${esc(p.provider)}</p>`:''}<div class="card-key-fact">${university?rankingBadges(p):H`<span class="tag green">${esc(p.fundingTag)}</span>`}</div><div class="card-meta"><p>${icon('school')}<span>${programDegreeText(p)}${p.studyType?' · '+esc(p.studyType):''}</span></p>${university?H`<p>${icon('location')}<span>${esc([p.city,COUNTRY[p.country]?.name].filter(Boolean).join(', '))}</span></p>`:''}</div>${!university?H`<p class="description">${esc(p.cardSummary||p.summary)}</p>`:''}${reasons.length?H`<div class="relevance">${icon('check')}<span>${reasons.join(' · ')}</span></div>`:''}<div class="card-actions"><label class="compare-check"><input type="checkbox" data-compare="${p.id}" ${comparing.has(p.id)?'checked':''} aria-label="Bandingkan ${esc(p.name)}">Bandingkan</label><button class="btn secondary" data-action="detail" data-id="${p.id}">Lihat detail</button></div></article>`;
  }
  function refreshCatalog() {
    if (view !== 'explore') return;
    const previous=captureRows($('catalog'));
    $('catalog').innerHTML = catalogHTML(); $('catalogPagination').innerHTML=paginationHTML(); $('resultCount').textContent = opportunityCount(filteredPrograms().length); refreshCompareTray(); announce(language()==='en'?`${opportunityCount(filteredPrograms().length)} found`: `${filteredPrograms().length} peluang ditemukan`);
    animateRows($('catalog'),previous);
  }
  function refreshCompareTray() {
    const count = comparing.size; const el = $('compareTray');
    el.hidden = count === 0 || view !== 'explore';
    el.innerHTML = `<div class="compare-tray-copy"><strong>${L(`${count} pilihan untuk dibandingkan`,`${count} ${count===1?'option':'options'} selected`)}</strong><p>${count<2?L('Pilih satu lagi untuk mulai membandingkan.','Choose one more to compare.'):L('Periksa biaya, jenjang, dan persyaratan.','Review funding, degrees, and requirements.')}</p></div><div class="button-row"><button class="btn primary" data-action="compare" ${count < 2 ? 'disabled' : ''}>${icon('compare')}${L('Bandingkan','Compare')}${count>=2?` (${count})`:''}</button><button class="icon-button tray-close" data-action="clear-compare" aria-label="${L('Bersihkan pilihan perbandingan','Clear comparison selection')}">${icon('close')}</button></div>`;
  }
  function plansHTML() {
    const list = NM.activePlans(state); const submitted = list.filter(p => p.stage === 'submitted');
    const preparing = list.filter(p => p.stage !== 'submitted');
    const exportCalendarButton = NMCalendar.withPersonal([],state,allPrograms()).length
      ? `<button class="icon-button" data-action="export-calendar" aria-label="${L('Unduh kalender pribadi', 'Download personal calendar')}">${icon('calendar')}</button>` : '';
    const entries = Object.entries(state.plans).map(([id,p]) => ({id,...p})).filter(p => planFilter === 'archived' ? p.archived : !p.archived && (planFilter === 'all' || (planFilter === 'submitted' ? p.stage === 'submitted' : p.stage !== 'submitted')));
    return H`${pageHeaderHTML({title:L('Rencanaku','My plans'),description:L('Simpan pilihanmu, lalu siapkan satu langkah berikutnya.','Keep your choices together, then prepare your next step.'),actions:`<button class="btn primary" data-action="add-plan">${icon('plus')}${L('Tambah rencana','Add plan')}</button>${exportCalendarButton}`,context:[{value:list.length,label:L('rencana aktif','active plans')},{value:preparing.length,label:L('dalam persiapan','in preparation')},{value:submitted.length,label:L('pengiriman tercatat','submissions recorded')}]})}<div class="section-heading plan-filter-heading"><div class="filter-tabs" role="group" aria-label="${L('Status rencana','Plan status')}">${[['all',t('Semua')],['preparing',t('Persiapan')],['submitted',t('Terkirim')],['archived',t('Arsip')]].map(([id,label]) => H`<button class="pill-button ${planFilter === id ? 'active' : ''}" data-action="plan-filter" data-filter="${id}" aria-pressed="${planFilter === id}">${label}</button>`).join('')}</div></div>
    <section class="plan-grid" aria-label="Rencana aplikasi">${entries.length ? entries.map(planCardHTML).join('') : H`<div class="empty-state"><div class="empty-majo">${majo('plan','empty-plan')}</div><h2>${planFilter === 'archived' ? t('Arsipmu masih kosong.') : planFilter === 'submitted' ? t('Bab ini belum dimulai.') : t('Simpan satu peluang. Mulai satu rencana.')}</h2><p>${planFilter === 'archived' ? t('Pilihan yang kamu arsipkan tetap menyimpan catatan dan progresnya.') : planFilter === 'submitted' ? t('Setelah mengirim aplikasi di portal resmi, catat pengirimannya di rencana terkait.') : t('Temukan beasiswa atau kampus, lalu simpan. Majo akan membantumu menyiapkan langkah berikutnya.')}</p><button class="btn primary" data-action="${planFilter === 'submitted' ? 'show-preparing' : 'view'}" ${planFilter === 'submitted' ? '' : 'data-view="explore"'}>${planFilter === 'submitted' ? t('Lihat persiapan') : t('Jelajahi peluang')}</button></div>`}</section>
    ${entries.length && planFilter !== 'archived' ? H`<div class="plans-tip">${icon('book')}<p><strong>Perlu titik awal untuk esaimu?</strong>Gunakan kerangka cerita untuk menghubungkan pengalaman, pilihan studi, dan tujuanmu.</p><button class="btn secondary small" data-action="template">Buka kerangka esai</button></div>` : ''}${personalTasksHTML()}<div class="footnote">${icon('info')}<p>Rencana ini membantu persiapanmu. Berkas dan formulir pendaftaran tetap dikirim melalui portal resmi penyelenggara.</p></div>${footerHTML()}`;
  }
  function planCardHTML(p) {
    const item = program(p.id); const completed = NM.completedChecks(p); const overdue = p.targetDate && p.targetDate < NM.localToday() && p.stage !== 'submitted';
    const nextKey = NM.CHECKS.find(k => !p.checks[k]);
    const next = p.stage === 'submitted' ? t('Pantau email dan portal resmi untuk kabar berikutnya.') : nextKey ? t(CHECK_TEXT[nextKey][0]) : p.targetDate ? t('Tinjau berkas dan kirim melalui portal resmi.') : t('Tentukan target pribadi untuk aplikasimu.');
    return H`<article class="plan-card card"><div class="plan-card-head">${logo(item)}<div><span class="tag ${p.archived ? '' : p.stage === 'submitted' ? 'green' : completed ? 'orange' : 'blue'}">${p.archived ? t('Diarsipkan') : p.stage === 'submitted' ? t('Pengiriman tercatat') : completed ? t('Dalam persiapan') : t('Pilihan tersimpan')}</span></div></div><h2><button type="button" class="card-title-button" data-action="${p.archived?'detail':'plan'}" data-id="${p.id}">${esc(item.name)}</button></h2>${item.custom?`<span class="tag personal-tag">${L('Ditambahkan olehmu','Added by you')}</span>`:''}<p class="plan-sub">${COUNTRY[item.country]?.name || item.country} · ${item.type === 'university' ? t('Kampus') : t('Beasiswa')} · ${programDegreeText(item)}</p><div class="plan-progress"><span>Persiapan</span><strong>${completed}/5 selesai</strong></div><div class="progress-track" role="progressbar" aria-valuenow="${completed}" aria-valuemin="0" aria-valuemax="5" aria-label="Persiapan ${esc(item.name)}"><span style="width:${completed * 20}%"></span></div><div class="plan-next">${icon(p.stage === 'submitted' ? 'mail' : 'sprout')}<span>${esc(next)}</span></div><div class="plan-bottom"><span class="target-status ${overdue ? 'overdue' : ''}">${icon('calendar')}${p.stage === 'submitted' ? H`Dikirim ${fmtDate(p.submittedAt)}` : p.targetDate ? H`${overdue ? t('Target lewat: ') : 'Target: '}${fmtDate(p.targetDate)}` : t('Target pribadi belum diatur')}</span><button class="btn ${p.archived ? 'secondary' : 'primary'} small" data-action="${p.archived ? 'restore' : 'plan'}" data-id="${p.id}">${p.archived ? t('Pulihkan') : p.stage === 'submitted' ? t('Lihat rencana') : t('Lanjutkan')}</button></div></article>`;
  }
  function showDialog(type, title, description, content, footer = '', wide = false) {
    const dialog = $('modal');
    const wasOpen=dialog.open, priorType=dialogType;
    if (!dialog.open) {
      const focused = document.activeElement;
      focusReturn = { element: focused, action: focused?.dataset?.action, id: focused?.dataset?.id, view: focused?.dataset?.view };
    }
    dialogType = type; dialog.classList.toggle('wide', wide);
    dialog.innerHTML = H`<header class="modal-header"><div><span class="eyebrow">NEXTMAJOR · BERSAMA MAJO</span><h2 id="modalTitle" tabindex="-1">${esc(title)}</h2>${description ? H`<p>${esc(description)}</p>` : ''}</div><button class="icon-button" data-action="close" aria-label="Tutup dialog">${icon('close')}</button><div class="dialog-feedback" id="modalToasts" role="status" aria-live="polite" aria-atomic="true"></div></header><div class="modal-content">${content}</div>${footer ? H`<footer class="modal-footer">${footer}</footer>` : ''}`;
    if (!dialog.open) { dialog.showModal(); document.body.style.overflow = 'hidden'; }
    dialog.scrollTop = 0; $('modalTitle').focus({ preventScroll: true });
    if(wasOpen&&priorType!==type)revealPanel(dialog.querySelector('.modal-content'));
  }
  function closeDialog() { if ($('modal').open) $('modal').close(); }
  function profileDialog() {
    const p = state.profile;
    const body = H`<div class="profile-intro">${heroMajo('wave')}<p><strong>Kenalan singkat, yuk.</strong>${L('Isi nama panggilan dan tujuan studimu. Kamu bisa mengubahnya kapan saja.', 'Enter your preferred name and study goals. You can update them anytime.')}</p></div><form id="profileForm" novalidate><div class="form-error" id="profileError" role="alert" hidden></div><div class="field"><label for="profileName">Nama panggilan</label><input class="input" id="profileName" required name="name" value="${esc(p.name)}" maxlength="60" placeholder="Majo boleh panggil kamu siapa?" autocomplete="given-name"></div><fieldset class="field" style="border:0;padding:0"><legend>Jenjang yang ingin kamu tuju</legend><div class="choice-grid profile-degree-choices">${[['S1',t('Sarjana')],['S2',t('Master')],['S3',t('Doktor')]].map(([id,label]) => H`<label class="choice"><input type="radio" name="degree" value="${id}" ${p.degree === id ? 'checked' : ''} required><span>${label}</span><strong class="degree-code">${id}</strong></label>`).join('')}</div></fieldset><div class="field"><label for="profileField">Bidang yang membuatmu penasaran</label><select id="profileField" name="field" class="input select-control" style="max-width:none" required><option value="">Pilih bidang</option>${fieldChoices.map(f => H`<option value="${esc(f)}" ${p.field === f ? 'selected' : ''}>${esc(t(f))}</option>`).join('')}${p.field && !fieldChoices.includes(p.field) ? H`<option selected value="${esc(p.field)}">${esc(p.field)}</option>` : ''}</select><small>Belum yakin? Pilih “Masih menjelajah”.</small></div><fieldset class="field" style="border:0;padding:0"><legend>Negara yang ingin kamu kenali <span class="muted" style="font-weight:400">· opsional</span></legend><div class="country-choice-grid">${Object.entries(COUNTRY).map(([id,c]) => H`<label class="choice"><input type="checkbox" name="countries" value="${id}" ${p.countries.includes(id) ? 'checked' : ''}>${c.name}</label>`).join('')}</div><small>Tanpa pilihan berarti terbuka untuk semua negara.</small></fieldset><div class="info-box">${icon('compass')}<p>Jenjang dan negara membantu mengurutkan peluang. Kelayakan tetap mengikuti persyaratan resmi setiap program.</p></div></form>`;
    showDialog('profile', t('Mulai dari tujuanmu.'), t('Tidak harus tahu semua jawabannya hari ini.'), body, H(['<button class="btn secondary" data-action="close">Nanti dulu</button><button class="btn primary" type="submit" form="profileForm">Simpan tujuan studi</button>']));
  }
  function detailDialog(id) {
    const p = program(id); if (!p) return;
    if(p.custom){personalDetailDialog(p);return;}
    const reasons = preferenceReasons(p);
    const body = H`<div class="detail-brand">${logo(p)}<div><span class="tag ${p.type === 'university' ? 'blue' : 'green'}">${p.type === 'university' ? t('Kampus') : t('Beasiswa')}</span><p style="margin-top:7px">${esc(p.provider)} · ${COUNTRY[p.country]?.name || p.country}</p></div></div><p class="detail-summary">${esc(p.summary)}</p>${rankingDetails(p)}<div class="detail-facts"><div class="fact"><small>Jenjang</small><strong>${programDegreeText(p)}${p.studyType ? ' · ' + esc(p.studyType) : ''}</strong></div><div class="fact"><small>Jadwal pendaftaran</small><strong>Cek jadwal resmi</strong></div><div class="fact" style="grid-column:1/-1"><small>${p.type === 'university' ? t('Biaya & dukungan studi') : t('Cakupan pendanaan')}</small><strong>${esc(p.funding)}</strong></div></div>${reasons.length ? H`<div class="info-box green" style="margin-top:17px">${icon('check')}<p>${reasons.join(' · ')}. Ini kesesuaian preferensi, bukan konfirmasi kelayakan.</p></div>` : ''}<section class="detail-section"><h3>${p.type === 'university' ? t('Kenali sebelum memilih') : t('Hal penting untuk diperiksa')}</h3><ul>${p.requirements.map(r => H`<li>${esc(r)}</li>`).join('')}</ul></section><section class="detail-section"><h3>Mulai dari sumber yang tepat</h3><a class="source-link" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer"><span>Buka ${p.type === 'university' ? t('informasi program resmi') : t('situs resmi program')}<small>${esc(new URL(p.url).hostname)} · Dibuka di tab baru</small></span>${icon('external')}</a><p class="small-note" style="margin-top:10px">${p.verifiedAt ? L('Ditinjau','Reviewed')+' '+fmtDate(p.verifiedAt)+'. ' : ''}${L('Periksa pengumuman terbaru dan tenggat untuk jalur yang kamu pilih.','Check the latest announcements and deadlines for your chosen route.')}</p></section>${p.type==='scholarship'?H`<section class="detail-section"><h3>Lihat jadwal beasiswa</h3><p>Jadwal resmi yang terkonfirmasi, referensi 2026, dan target pribadimu tersedia di kalender.</p><button class="btn secondary" data-action="view-calendar" data-id="${p.id}">${icon('calendar')}Buka kalender beasiswa</button></section>`:''}${p.note ? H`<div class="info-box orange" style="margin-top:18px">${icon('info')}<p>${esc(p.note)}</p></div>` : ''}`;
    showDialog('detail', p.name, H`${COUNTRY[p.country]?.name || p.country} · ${p.levels.map(degreeLabel).join(' / ')}`, body, H`<button class="btn secondary" data-action="close">Kembali</button><button class="btn primary" data-action="detail-save" data-id="${id}">${icon(active(id) ? 'folder' : 'bookmark')}${active(id) ? t('Buka rencana') : t('Simpan & mulai rencana')}</button>`);
  }
  function compareDialog() {
    const selected = [...comparing].map(program).filter(Boolean); if (selected.length < 2) return;
    const rows = [
      [t('Peringkat QS'), p => p.qsRank ? H`${p.qsYear||p.qsEdition||''} · ${p.qsRank}` : L('Tidak tercantum','Not listed')],
      ...(selected.some(p => p.theRank) ? [[L('Peringkat THE','THE rank'), p => p.theRank ? `${p.theYear} · ${p.theRank}` : L('Tidak tercantum','Not listed')]] : []),
      [t('Jenis'), p => p.type === 'university' ? t('Kampus · informasi penerimaan') : t('Beasiswa · program pendanaan')],
      [t('Negara'), p => COUNTRY[p.country].name],
      [t('Jenjang'), p => programDegreeText(p) + (p.studyType ? ' · ' + p.studyType : '')],
      [t('Pendanaan'), p => p.funding],
      [t('Yang perlu dicek'), p => p.requirements[0]],
      [t('Jadwal'), () => t('Mengikuti jalur dan program resmi')],
      [t('Preferensi kamu'), p => preferenceReasons(p).join(' · ') || t('Belum ada preferensi yang cocok')]
    ];
    const body = H`<div class="compare-table-wrap" tabindex="0" role="region" aria-label="${L('Tabel perbandingan, geser ke samping untuk melihat semua pilihan','Comparison table, scroll horizontally to see every choice')}"><table class="compare-table"><caption class="sr-only">Perbandingan peluang pilihanmu</caption><thead><tr><th scope="col">Aspek</th>${selected.map(p => H`<th scope="col">${logo(p)}<h3>${esc(p.name)}</h3></th>`).join('')}</tr></thead><tbody>${rows.map(([name,fn]) => H`<tr><th scope="row">${name}</th>${selected.map(p => H`<td>${esc(fn(p))}</td>`).join('')}</tr>`).join('')}<tr><th scope="row">Sumber</th>${selected.map(p => H`<td><a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">Situs resmi<span class="sr-only"> ${esc(p.name)} (tab baru)</span></a></td>`).join('')}</tr></tbody></table></div><div class="info-box comparison-note">${icon('compass')}<p>Beasiswa dan penerimaan kampus bisa punya aplikasi terpisah. Pertimbangkan jenjang, cakupan biaya, dan persyaratan sebelum menyusun rencana.</p></div>`;
    const scrollHint=`<p class="compare-scroll-hint">${L('Geser tabel ke samping untuk melihat setiap pilihan.','Swipe the table sideways to see each choice.')}</p>`;
    showDialog('compare', t('Pilihan yang lebih matang.'), H`Bandingkan ${selected.length} peluang, lalu simpan pilihanmu untuk diperiksa lebih lanjut.`, scrollHint+body, H(['<button class="btn secondary" data-action="close">Tinjau lagi</button><button class="btn primary" data-action="finish-compare">Simpan pilihan & lanjutkan</button>']), true);
  }
  function planDialog(id) {
    const p = state.plans[id], item = program(id); if (!p || !item || p.archived) return;
    currentPlan = id;
    const completed = NM.completedChecks(p);
    const source = personalSource(item);
    const body = H`${item.custom?`<div class="personal-plan-bar"><span class="tag personal-tag">${L('Ditambahkan olehmu','Added by you')}</span><button class="text-link" data-action="personal-program" data-id="${id}">${L('Ubah informasi','Edit information')}</button></div>`:''}${p.stage === 'submitted' ? H`<div class="submission-banner">${icon('flag')}<div><strong>Pengiriman dicatat pada ${fmtDate(p.submittedAt)}</strong><p>Pantau email dan portal resmi. Majo ikut menunggu kabar baikmu.</p></div></div>` : ''}<div class="plan-modal-grid"><section class="plan-modal-section"><h3>Satu tugas setiap langkah.</h3><p>Checklist umum. Ikuti syarat program; tandai selesai jika suatu dokumen tidak diperlukan.</p>${source}<div class="plan-progress" style="margin-top:20px"><span>Persiapanmu</span><strong id="modalProgressText">${completed}/5 selesai</strong></div><div class="progress-track" id="modalProgress" role="progressbar" aria-valuenow="${completed}" aria-valuemin="0" aria-valuemax="5" aria-label="Progres persiapan"><span id="modalProgressFill" style="width:${completed*20}%"></span></div><div class="checklist" style="margin-top:16px">${NM.CHECKS.map(key => H`<label class="task-row ${p.checks[key] ? 'complete' : ''}"><input type="checkbox" data-check="${key}" data-plan-id="${id}" ${p.checks[key] ? 'checked' : ''} id="check-${id}-${key}"><span><strong>${t(CHECK_TEXT[key][0])}</strong><small>${t(CHECK_TEXT[key][1])}</small></span><em>${state.awards[H`check:${id}:${key}`] ? t('Tercatat') : '+' + (key === 'eligibility' ? 25 : 10) + ' XP'}</em></label>`).join('')}</div><button class="text-link" data-action="template" data-back-plan="${id}" style="margin-top:15px">${icon('book')}Butuh bantuan menulis esai?</button>${personalTasksHTML(id)}</section><aside class="plan-side"><h3>Ritmemu, rencanamu.</h3><div class="field"><label for="targetDate">Target persiapan pribadi</label><input class="input" type="date" id="targetDate" value="${esc(p.targetDate)}" min="1900-01-01" max="2200-12-31" data-target="${id}" ${p.stage === 'submitted' ? 'disabled' : ''}><small id="targetFeedback" class="${p.targetDate && p.targetDate < NM.localToday() && p.stage !== 'submitted' ? 'overdue' : ''}">${p.targetDate && p.targetDate < NM.localToday() && p.stage !== 'submitted' ? t('Target ini sudah lewat. Kamu bisa mengaturnya ulang.') : t('Bukan deadline resmi. Cek jadwal penyelenggara sebelum menentukan target.')}</small></div><div class="field"><label for="planNotes">Catatan untuk dirimu</label><textarea class="input" id="planNotes" maxlength="5000" data-note="${id}" placeholder="Contoh: cek skor bahasa minimum; minta rekomendasi dosen; cari program yang sesuai...">${esc(p.notes)}</textarea><small id="noteSaved">${p.notes ? t('Catatan tersimpan di browser ini.') : t('Catatan disimpan otomatis di browser ini.')}</small></div><button class="btn secondary small full" data-action="download-plan" data-id="${id}">${icon('download')}Unduh ringkasan rencana</button><div class="plan-submit-box"><strong>${p.stage === 'submitted' ? t('Setelah pengiriman') : t('Sudah mengirim aplikasinya?')}</strong><p>${p.stage === 'submitted' ? t('Cek konfirmasi penerimaan berkas, jadwal seleksi, dan persiapan wawancara di portal resmi.') : t('Kirim melalui portal resmi. Setelah itu, catat pengirimanmu di sini.')}</p>${p.stage === 'submitted' ? H`<button class="text-link" data-action="undo-submit" data-id="${id}" style="font-size:12px">Koreksi status pengiriman</button>` : H`<button class="btn primary small full" data-action="submit-dialog" data-id="${id}">${icon('flag')}Catat pengiriman</button>`}</div></aside></div>`;
    showDialog('plan', item.name, H`${COUNTRY[item.country]?.name || item.country} · Semua perubahan tersimpan di browser ini.`, body, H`<button class="btn ghost small" data-action="archive-dialog" data-id="${id}" style="margin-right:auto">${icon('archive')}Arsipkan</button><button class="btn secondary" data-action="close">Selesai untuk sekarang</button>`, true);
  }
  function submissionDialog(id) {
    const p = program(id); if (!p || !active(id)) return;
    const completed = NM.completedChecks(state.plans[id]);
    const body = H`<div class="profile-intro">${majo('celebrate','submit')}<p><strong>Satu langkah besar!</strong>Catat aplikasi yang sudah kamu kirim melalui portal resmi. Catatan ini bukan pengiriman otomatis.</p></div><form id="submitForm" data-id="${id}" novalidate><div class="form-error" id="submitError" role="alert" hidden></div><div class="field"><label for="submittedDate">Tanggal kamu mengirim aplikasi</label><input class="input" type="date" id="submittedDate" required value="${NM.localToday()}" max="${NM.localToday()}" min="1900-01-01"></div>${completed < 5 ? H`<div class="info-box orange" style="margin-bottom:17px">${icon('info')}<p>${5-completed} tugas belum ditandai selesai. Kamu tetap bisa mencatat pengiriman yang benar-benar sudah dilakukan.</p></div>` : ''}<label class="task-row"><input type="checkbox" id="submissionConfirmation" required><span><strong>Saya sudah mengirim aplikasi di portal resmi.</strong><small>Ini catatan pribadi, bukan bukti penerimaan atau jaminan kelulusan.</small></span></label></form>`;
    showDialog('submit', t('Catat langkah besarmu.'), p.name, body, H`<button class="btn secondary" data-action="plan" data-id="${id}">Kembali ke rencana</button><button class="btn primary" type="submit" form="submitForm">Simpan pengiriman</button>`);
  }
  function focusMissionHTML() {
    const next=localizedNextAction();
    const plan=next.id&&active(next.id)?state.plans[next.id]:null;
    const count=plan?NM.completedChecks(plan):0;
    const pending=plan&&NM.CHECKS.find(k=>!plan.checks[k]);
    const title=plan?program(next.id)?.name:next.title;
    const description=plan&&next.kind!=='overdue'&&pending?t(CHECK_TEXT[pending][0]):next.description;
    return `<section class="passport-mission" aria-labelledby="passportMissionTitle"><div class="passport-mission-kicker">${icon('route')}<span>${L('Misi persiapan berikutnya','Your next preparation mission')}</span></div><h3 id="passportMissionTitle">${esc(title||next.title)}</h3><p>${esc(description)}</p>${plan?`<div class="mission-progress"><span>${L('Checklist yang kamu tandai','Your self-recorded checklist')}</span><strong>${count}/${NM.CHECKS.length}</strong></div><div class="progress-track" role="progressbar" aria-label="${L('Checklist persiapan','Preparation checklist')}" aria-valuenow="${count}" aria-valuemin="0" aria-valuemax="${NM.CHECKS.length}"><span style="width:${100*count/NM.CHECKS.length}%"></span></div>`:''}<button class="btn primary hero-next" data-action="next">${esc(next.button)}</button><p class="small-note">${L('XP merayakan usaha. Checklist ini bukan verifikasi kelayakan.','XP celebrates effort. This checklist is not verification of eligibility.')}</p></section>`;
  }
  function passportDialog() {
    const l = levelInfo(), m = NM.milestones(state);
    const badgeDefs = [['compass',t('Arah yang jelas'),t('Tujuan studi yang bisa kamu pakai untuk memilih.')],['book',t('Pilihan yang dipahami'),t('Syarat resmi telah kamu pelajari.')],['document',t('Persiapan yang matang'),t('Lima langkah persiapan ditinjau.')],['flag',t('Langkah yang berani'),t('Pengiriman aplikasi sudah tercatat.')]];
    const body = H`<section class="passport-modal-hero">${majo(l.level > 2 ? 'celebrate' : 'plan','passport')}<h3>${esc(l.current.name)}</h3><p>Level ${l.level+1} · ${l.xp} XP dari langkah nyata</p><div class="progress-track" role="progressbar" aria-valuenow="${l.percent}" aria-valuemin="0" aria-valuemax="100" aria-label="Progres level"><span style="width:${l.percent}%"></span></div><p>${l.next ? H`${l.next.xp-l.xp} XP menuju ${l.next.name}` : L('Level tertinggi tercapai. Tetap lanjutkan persiapanmu.','Highest level reached. Keep preparing your next step.')}</p></section><div class="badge-grid">${badgeDefs.map(([ic,title,copy],i) => H`<article class="badge-card ${m[i] ? 'earned' : ''}">${icon(ic)}<h3>${title}</h3><p>${m[i] ? t('Tercapai · ') : ''}${copy}</p></article>`).join('')}</div><section class="detail-section"><h3>Progres yang punya manfaat</h3><div class="reward-list">${[[t('Tentukan tujuan studi'),'30 XP'],[t('Bandingkan dan simpan pilihan'),'20 XP'],[t('Pelajari syarat resmi'),t('25 XP / peluang')],[t('Selesaikan persiapan dokumen'),t('10 XP / tugas')],[t('Tentukan target pribadi'),t('15 XP / peluang')],[t('Catat pengiriman aplikasi'),t('50 XP / peluang')]].map(([label,points]) => H`<div class="reward-row"><span>${label}</span><strong>${points}</strong></div>`).join('')}</div><p class="small-note" style="margin-top:13px">XP diperoleh sekali untuk setiap pencapaian. Mengulang klik atau menghapus tanda centang tidak menambah XP. Badge mengikuti kesiapan saat ini; XP menyimpan pencapaian yang pernah diraih.</p></section><div class="info-box green" style="margin-top:20px">${icon('heart')}<p>Tidak ada streak yang harus dijaga. Semua panduan dan alat tetap terbuka. XP merayakan persiapan, bukan mengukur peluang lolos.</p></div>`;
    showDialog('passport', t('Paspor perjalananmu.'), t('Bukti kecil bahwa kamu terus bergerak.'), focusMissionHTML()+body, H(['<button class="btn secondary" data-action="mascot-gallery">Kenali ekspresi Majo</button><button class="btn primary" data-action="close">Lanjutkan langkahku</button>']));
  }
  function countriesDialog() { showDialog('countries', t('Satu dunia, banyak kemungkinan.'), t('Mulai dari tempat yang membuatmu penasaran.'), H`<div class="country-grid">${Object.keys(COUNTRY).map(countryCard).join('')}</div>`, H(['<button class="btn secondary" data-action="close">Kembali</button>']), true); }
  function helpDialog() {
    const steps=[
      [L('Tentukan tujuan','Set your goals'),[L('Pilih jenjang dan bidang di Akun saya.','Choose a degree and field in My account.')]],
      [L('Pilih peluang','Choose your options'),[L('Saring peluang, bandingkan 2–3 pilihan, lalu simpan ke Rencanaku.','Filter opportunities, compare 2–3 options, then save them to Plans.')]],
      [L('Siapkan aplikasi','Prepare your application'),[L('Ikuti checklist, tambah tugas, dan atur target di rencanamu.','Follow the checklist, add tasks, and set a target in your plan.'),L('Lihat tanggalmu atau tambahkan acara pribadi di Kalender.','See your dates or add personal events in Calendar.')]],
      [L('Catat pengiriman','Record your submission'),[L('Daftar melalui portal resmi, lalu catat pengirimannya di rencanamu.','Apply through the official portal, then record the submission in your plan.')]]
    ];
    const body=`<ol class="quick-guide">${steps.map(([title,points])=>`<li><h3>${title}</h3><ul>${points.map(point=>`<li>${point}</li>`).join('')}</ul></li>`).join('')}</ol><p class="guide-storage-note">${icon('folder')}${L('Rencana tersimpan di browser ini. Buat cadangan di Pengaturan.','Plans stay in this browser. Keep a backup in Settings.')}</p>`;
    showDialog('help',L('Panduan singkat','Quick guide'),L('Empat langkah, satu per satu.','Four steps, one at a time.'),body,`<button class="btn primary" data-action="next">${L('Lanjutkan perjalanan','Continue journey')}</button>`);
  }
  function mascotGallery() {
    const poses = [['wave',t('Menyapa')],['search',t('Menjelajah')],['study',t('Belajar')],['plan',t('Merencanakan')],['celebrate',t('Merayakan')],['rest',t('Istirahat')]];
    showDialog('mascots', t('Banyak ekspresi, satu teman.'), t('Majo hadir sesuai langkahmu. Pilih ekspresi untuk menyapanya.'), H`<div class="pose-grid">${poses.map(([id,title]) => H`<button class="pose-button" data-action="pose" data-pose="${id}">${majo(id,H`gallery-${id}`)}<span>${title}</span></button>`).join('')}</div><div class="info-box" style="margin-top:20px">${icon('heart')}<p>Interaksi dengan Majo untuk menemanimu, tanpa hadiah XP. Kamu bisa mengurangi animasi kapan saja melalui Pengaturan.</p></div>`, H(['<button class="btn secondary" data-action="settings">Pengaturan animasi</button><button class="btn primary" data-action="close">Sampai ketemu, Majo</button>']));
  }
  function settingsDialog() {
    const body = H`<section class="settings-section"><h3>Profil & kenyamanan</h3><div class="settings-row"><div><strong>Bahasa tampilan</strong><p>Semua fitur mengikuti bahasa pilihanmu. Catatan pribadi tetap seperti yang kamu tulis.</p></div><label><span class="sr-only">Bahasa</span><select id="languageSelect" class="select-control"><option value="id" ${language()==='id'?'selected':''}>Bahasa Indonesia</option><option value="en" ${language()==='en'?'selected':''}>English</option></select></label></div><div class="settings-row"><div><strong>${NM.profileComplete(state) ? t('Tujuan studi sudah tersimpan') : t('Kenali arah studimu')}</strong><p>${NM.profileComplete(state) ? esc(degreeLabel(state.profile.degree) + ' · ' + t(state.profile.field)) : t('Dua pilihan singkat untuk membantu penjelajahanmu.')}</p></div><button class="btn secondary small" data-action="profile">${NM.profileComplete(state) ? t('Ubah tujuan') : t('Isi tujuan')}</button></div><label class="settings-row"><span><strong>Kurangi animasi</strong><p>Hentikan gerakan Majo dan efek perayaan. Pengaturan aksesibilitas perangkat juga dihormati.</p></span><input type="checkbox" id="reduceMotion" ${state.settings.reducedMotion ? 'checked' : ''}></label></section><section class="settings-section"><h3>Rencana & cadangan</h3><div class="settings-row"><div><strong>Tersimpan di browser ini</strong><p>${storageAvailable ? t('Profil, checklist, catatan, dan XP disimpan di perangkat ini. Belum ada sinkronisasi akun.') : t('Penyimpanan browser tidak tersedia. Unduh cadangan sebelum menutup halaman.')}</p></div>${icon(storageAvailable ? 'shield' : 'info')}</div><div class="settings-row"><div><strong>Cadangan rencana</strong><p>Unduh file JSON, lalu impor di perangkat lain untuk melanjutkan. Simpan cadangan dengan aman; file memuat catatanmu.</p></div><div class="button-row"><button class="btn secondary small" data-action="export-backup">Unduh</button><button class="btn secondary small" data-action="import-backup">Impor</button></div></div><div class="settings-row"><div><strong>Target di kalender</strong><p>Unduh target pribadi sebagai file .ics, lalu impor ke aplikasi kalender pilihanmu. Pengingat mengikuti aplikasi kalender tersebut.</p></div><button class="btn secondary small" data-action="export-calendar">Unduh .ics</button></div></section><section class="settings-section"><h3>Tentang informasi peluang</h3><p class="small-note" style="font-size:13px;line-height:1.8;margin-top:10px">Sumber resmi dan tanggal peninjauan tercantum pada setiap peluang. Periksa persyaratan dan pengumuman terbaru sebelum mendaftar. Logo milik institusi masing-masing; NextMajor tidak menyiratkan kemitraan.</p></section>`;
    showDialog('settings', t('Ruang yang nyaman untukmu.'), t('Atur pengalaman dan simpan progresmu.'), body, H(['<button class="btn secondary" data-action="help">Buka panduan</button><button class="btn primary" data-action="close">Selesai</button>']));
  }
  const essayTemplate = NMI18N.essay.id;
  function templateDialog(backPlan = '') { showDialog('template', t('Mulai dari cerita yang nyata.'), t('Kerangka ini membantu menyusun ide, bukan jawaban siap kirim.'), H`<div class="template-box">${esc(t(essayTemplate))}</div>`, H`<button class="btn secondary" data-action="${backPlan ? 'plan' : 'close'}" ${backPlan ? H`data-id="${backPlan}"` : ''}>Kembali</button><button class="btn primary" data-action="download-template">${icon('download')}Unduh kerangka</button>`); }
  function archiveDialog(id) { const p = program(id); if (!p) return; showDialog('archive', t('Simpan dulu untuk nanti?'), p.name, H`<div class="info-box">${icon('archive')}<p>Rencana akan pindah ke tab Arsip. Checklist, catatan, dan XP tetap tersimpan. Kamu bisa memulihkannya kapan saja.</p></div>`, H`<button class="btn secondary" data-action="plan" data-id="${id}">Tetap di rencana</button><button class="btn primary" data-action="archive" data-id="${id}">Arsipkan rencana</button>`); }
  function download(filename, content, type = 'text/plain;charset=utf-8') {
    const blob = new Blob([content], { type }); const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  function planSummary(id) {
    const p=state.plans[id],item=program(id);
    const status=p.stage==='submitted'?t('Pengiriman tercatat pada {date}',{date:fmtDate(p.submittedAt)}):t('Dalam persiapan');
    return [L('NEXTMAJOR · RENCANA STUDI','NEXTMAJOR · STUDY PLAN'),item.name,`${COUNTRY[item.country]?.name||item.country} | ${t(item.type==='university'?'Kampus':'Beasiswa')}`,'',`${t('Status')}: ${status}`,`${t('Target pribadi')}: ${fmtDate(p.targetDate)} ${t('(bukan deadline resmi)')}`,`${item.custom?L('Tautanmu','Your source'):t('Sumber resmi')}: ${item.url||L('Belum ditambahkan','Not added')}`,'',t('PERSIAPAN'),...NM.CHECKS.map(k=>`[${p.checks[k]?'x':' '}] ${t(CHECK_TEXT[k][0])}`),'',L('TUGAS PRIBADI','PERSONAL TASKS'),...state.tasks.filter(x=>x.planId===id).map(x=>`[${x.completed?'x':' '}] ${x.title}${x.dueDate?' · '+fmtDate(x.dueDate):''}`),'',t('CATATAN'),p.notes||t('Belum ada catatan.'),'',t('Ringkasan ini adalah rencana pribadi. Kirim aplikasi melalui portal resmi dan periksa syarat terbaru.'),''].join('\n');
  }

  function exportCalendar() {
    const eligible=NMCalendar.withPersonal([],state,allPrograms());
    if(!eligible.length){toast(L('Tambahkan target, tugas bertanggal, atau acara pribadi terlebih dahulu.','Add a target, dated task, or personal event first.'));return;}
    download(language()==='en'?'NextMajor_Personal_Calendar.ics':'NextMajor_Kalender_Pribadi.ics',NMCalendar.toICS(eligible,allPrograms().map(localizedProgram),language()),'text/calendar;charset=utf-8');
    toast(L('Kalender pribadimu siap diunduh.','Your personal calendar is ready to download.'));
  }
  function performNext() {
    const next = localizedNextAction();
    if (next.kind === 'profile') profileDialog();
    else if (next.kind === 'explore') navigate('explore');
    else if (next.kind === 'submitted') navigate('plans', { planFilter: 'submitted' });
    else planDialog(next.id);
  }
  function setFormError(id, message, focusId) { const el = $(id); el.textContent = t(message); el.hidden = false; if (focusId) { const field=$(focusId);field?.setAttribute('aria-invalid', 'true');field?.setAttribute('aria-describedby',id);field?.focus(); } }
  /*PERSONAL_UI*/
  /*ACCOUNT_UI*/
  function onAction(action, button) {
    const id = button.dataset.id;
    if(action==='back-to-top'){
      $('main').focus({preventScroll:true});
      window.scrollTo({top:0,behavior:motionAllowed()?'smooth':'instant'});
      return;
    }
    if(action==='account-menu'){toggleAccountMenu();return;}
    if(action==='start-journey'){closeAccountMenu();if(NM.profileComplete(state))performNext();else profileDialog();return;}
    if(button.closest?.('#profileDropdown'))closeAccountMenu(true);
    if(accountAction(action,button))return;
    if(personalAction(action,button))return;
    if(calendarController.onAction(action,button))return;
    if(action==='view-calendar'){calendarController.goToProgram(id);return;}
    if(action==='language'){ setLanguage(language()==='id'?'en':'id'); return; }
    if(action==='quick-search'){navigate('explore');$('searchInput')?.focus();return;}
    if(action==='open-filters'){catalogFiltersOpen=!catalogFiltersOpen;render();$('filterButton')?.focus({preventScroll:true});return;}
    if(action==='clear-filter-options'){$('countryFilter').value='';$('degreeFilter').value='';$('sortFilter').value='recommended';$('countryFilter').focus();return;}
    if(action==='remove-filter'){if(['country','degree'].includes(button.dataset.filter))filters[button.dataset.filter]='';filters.page=1;render();$('filterButton')?.focus();announce(L('Filter diperbarui.','Filters updated.'));return;}
    if(action==='catalog-page'){filters.page=Number(button.dataset.page)||1;refreshCatalog();$('catalog').scrollIntoView({block:'start',behavior:'instant'});$('catalog').setAttribute('tabindex','-1');$('catalog').focus({preventScroll:true});return;}
    if (action === 'view') navigate(button.dataset.view);
    else if (action === 'close') closeDialog();
    else if (action === 'profile') profileDialog();
    else if (action === 'settings') navigate('settings');
    else if (action === 'help') helpDialog();
    else if (action === 'passport') passportDialog();
    else if (action === 'next') performNext();
    else if (action === 'detail') detailDialog(id);
    else if (action === 'plan') planDialog(id);
    else if (action === 'countries') countriesDialog();
    else if (action === 'country') navigate('explore', { clear: true, country: button.dataset.country });
    else if (action === 'filter-country') { filters.country = button.dataset.country; if(button.dataset.university){filters.type='university';filters.sort='qs';} filters.page=1; render(); document.querySelector(H`[data-action="filter-country"][data-country="${filters.country}"]`)?.focus(); announce(H`${filteredPrograms().length} peluang ditemukan`); }
    else if (action === 'filter-type') { filters.type = button.dataset.type; filters.page=1; render(); document.querySelector(H`[data-action="filter-type"][data-type="${filters.type}"]`)?.focus(); announce(H`${filteredPrograms().length} peluang ditemukan`); }
    else if (action === 'reset-filters') { filters = { q: '', country: '', degree: '', type: 'all', sort: 'recommended', page: 1 }; render(); $('searchInput')?.focus(); }
    else if (action === 'save' || action === 'detail-save') {
      if (!program(id)) return;
      if (active(id)) { planDialog(id); return; }
      NM.savePlan(state, id); save(); render(); toast('Pilihan tersimpan. Langkah berikutnya: pelajari syaratnya.');
      if (action === 'detail-save') planDialog(id);
      else document.querySelector(H`[data-action="save"][data-id="${id}"]`)?.focus({preventScroll:true});
    }
    else if (action === 'compare') compareDialog();
    else if (action === 'clear-compare') { comparing.clear(); refreshCatalog(); document.querySelector('#searchInput')?.focus(); }
    else if (action === 'finish-compare') {
      const oldXP = NM.totalXP(state); const ids = [...comparing];
      ids.forEach(id => NM.savePlan(state, id)); state.compared = true; NM.award(state, 'comparison', 20, t('Pilihan telah dibandingkan')); save(); comparing.clear(); navigate('plans', { planFilter: 'all' }); rewardDelta(oldXP, H`${ids.length} pilihan masuk ke rencanamu`);
    }
    else if (action === 'plan-filter') { planFilter = button.dataset.filter; render(); document.querySelector(H`[data-action="plan-filter"][data-filter="${planFilter}"]`)?.focus({preventScroll:true}); }
    else if (action === 'show-preparing') navigate('plans', { planFilter: 'preparing' });
    else if (action === 'archive-dialog') archiveDialog(id);
    else if (action === 'archive') { if (!state.plans[id]) return; state.plans[id].archived = true; save(); closeDialog(); render(); toast('Rencana diarsipkan. Semua catatan tetap tersimpan.'); }
    else if (action === 'restore') { NM.savePlan(state, id); save(); planFilter = 'all'; render(); if($('modal').open)planDialog(id);else document.querySelector(H`[data-action="plan"][data-id="${id}"]`)?.focus({preventScroll:true}); toast('Rencana dipulihkan beserta progresnya.'); }
    else if (action === 'submit-dialog') submissionDialog(id);
    else if (action === 'undo-submit') {
      if (!state.plans[id]) return;
      state.plans[id].stage = NM.completedChecks(state.plans[id]) ? 'preparing' : 'saved'; state.plans[id].submittedAt = ''; save(); render(); planDialog(id); toast('Status dikembalikan ke persiapan. Riwayat XP tidak diulang.');
    }
    else if (action === 'template') templateDialog(button.dataset.backPlan || '');
    else if (action === 'download-template') { download(language()==='en'?'NextMajor_Essay_Outline.txt':'NextMajor_Kerangka_Esai.txt', t(essayTemplate)); toast('Kerangka esai disiapkan untuk diunduh.'); }
    else if (action === 'download-plan') { if (!state.plans[id]) return; download(H`${language()==='en'?'NextMajor_Plan':'NextMajor_Rencana'}_${id}.txt`, planSummary(id)); toast('Ringkasan rencana disiapkan untuk diunduh.'); }
    else if (action === 'export-calendar') exportCalendar();
    else if (action === 'export-backup') { download(H`${language()==='en'?'NextMajor_Backup':'NextMajor_Cadangan'}_${NM.localToday()}.json`, JSON.stringify(state, null, 2), 'application/json'); toast('Cadangan rencana disiapkan untuk diunduh.'); }
    else if (action === 'import-backup') { $('importFile').value = ''; $('importFile').click(); }
    else if (action === 'confirm-import') {
      if (!pendingImport) return; state = pendingImport; pendingImport = null; save(); applyMotion(); comparing.clear(); navigate('home'); toast('Cadangan dipulihkan. Selamat melanjutkan perjalananmu.');
    }
    else if (action === 'replay-majo') replayMajo(button);
    else if (action === 'mascot-gallery') mascotGallery();
    else if (action === 'pose') {
      heroPose = button.dataset.pose;
      document.querySelectorAll('.pose-button').forEach(el => el.classList.toggle('active', el.dataset.pose === heroPose));
      const holder = button.querySelector('.majo-holder'); holder.innerHTML = localizeMajo(majoSVG(heroPose, H`replay-${++uniqueCounter}`));
      if (view === 'home') render();
      announce(t('Majo mengganti ekspresinya.'));
    }
    else if (action === 'pet') {
      clearTimeout(mascotTimer); const holder = button.querySelector('.majo-holder'); if (!holder) return;
      const moving = button.querySelector('.majo-animated');
      const companion = button.closest?.('.majo-companion');
      const message = $('heroMessage');
      if (moving) moving.innerHTML = heroMajo('celebrate');
      if (message) message.textContent = L('Semangat! Aku di sini menemani.','You’ve got this. I’m right here.');
      companion?.classList.remove('is-reacting');
      if (companion && motionAllowed()) { void companion.offsetWidth; companion.classList.add('is-reacting'); }
      mascotTimer = setTimeout(() => { if (view === 'home' && button.isConnected) {
        if (moving) moving.innerHTML = heroMajo(heroPose || localizedNextAction().pose);
        if (message) message.textContent = L('Langkah kecilmu juga berarti.','Even a small step counts.');
        companion?.classList.remove('is-reacting');
      } }, 2800);
    }
    else if (action === 'step') {
      const step = Number(button.dataset.step);
      if (step === 0) profileDialog();
      else if (step === 1) navigate('explore');
      else if (step === 2) { if (button.dataset.planContext) planDialog(button.dataset.planContext); else navigate('plans', { planFilter: 'preparing' }); }
      else { if (button.dataset.planContext) { planDialog(button.dataset.planContext); return; } const submitted = NM.activePlans(state).some(p => p.stage === 'submitted'); navigate('plans', { planFilter: submitted ? 'submitted' : 'preparing' }); if (!submitted) toast('Buka rencana untuk mencatat pengiriman dari portal resmi.'); }
    }
  }

  const calendarController=NMCalendar.createController({state:()=>state,programs:()=>allPrograms().map(localizedProgram),rawPrograms:PROGRAMS,events:CALENDAR_EVENTS,countries:()=>COUNTRY,locale:language,escape:esc,icon,logo,majo,fmtDate,pageHeaderHTML,isSaved:active,onDetail:detailDialog,onPlan:planDialog,onAddEvent:date=>personalEventDialog('',date),onEditEvent:id=>personalEventDialog(id),onDeleteEvent:id=>removePersonalDialog('event',id),onEditTask:id=>personalTaskDialog(id),onSave:id=>{if(!program(id))return;NM.savePlan(state,id);save();render();toast('Pilihan tersimpan. Langkah berikutnya: pelajari syaratnya.');},navigate,download,toast,render:()=>render()});
  document.addEventListener('error',event=>{const img=event.target;if(img.tagName==='IMG'&&img.closest('.institution-logo')){img.hidden=true;const fallback=img.previousElementSibling;if(fallback)fallback.hidden=false;img.closest('.institution-logo').classList.add('logo-initials');}},true);
  document.addEventListener('click', event => { const button = event.target.closest('[data-action]'); if (!button || button.disabled) return; if(button.matches('a')&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey)event.preventDefault();else if(button.matches('a'))return; onAction(button.dataset.action, button); });
  document.addEventListener('click',event=>{if(!event.target.closest('#profileDisclosure'))closeAccountMenu();});
  document.addEventListener('focusin',event=>{if(!event.target.closest('#profileDisclosure'))closeAccountMenu();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('profileDropdown').hidden){event.preventDefault();closeAccountMenu(true);}});
  document.addEventListener('input', event => {
    const input = event.target;
    if(input.closest?.('#accountProfileForm')){accountRememberDraft();accountMarkUnsaved();return;}
    if(personalInput(input))return;
    if(calendarController.onInput?.(input))return;
    if (input.id === 'searchInput') { filters.q = input.value.slice(0, 250); filters.page=1; refreshCatalog(); }
    if (input.dataset.note && state.plans[input.dataset.note]) { state.plans[input.dataset.note].notes = input.value.slice(0, 5000); save(); if ($('noteSaved')) $('noteSaved').textContent = storageAvailable ? t('Catatan tersimpan.') : t('Belum tersimpan. Unduh cadangan sebelum menutup.'); }
  });
  document.addEventListener('change', event => {
    const input = event.target;
    if(accountChange(event))return;
    if(personalChange(input))return;
    if(calendarController.onChange(input))return;
    if(input.id==='languageSelect'){setLanguage(input.value);return;}
    if (input.dataset.compare) {
      if (input.checked && comparing.size >= 3) { input.checked = false; toast('Pilih maksimal 3 peluang agar perbandingan tetap jelas.'); return; }
      if (input.checked) comparing.add(input.dataset.compare); else comparing.delete(input.dataset.compare);
      refreshCompareTray(); announce(H`${comparing.size} peluang dipilih untuk dibandingkan`);
    }
    else if (input.dataset.check) {
      const id = input.dataset.planId, key = input.dataset.check;
      const before = NM.totalXP(state); NM.toggleCheck(state, id, key, input.checked); save(); render();
      input.closest('.task-row').classList.toggle('complete', input.checked);
      if (state.awards[H`check:${id}:${key}`]) input.closest('.task-row').querySelector('em').textContent = t('Tercatat');
      const count = NM.completedChecks(state.plans[id]); $('modalProgressText').textContent = H`${count}/5 selesai`; $('modalProgressFill').style.width = H`${count*20}%`; $('modalProgress').setAttribute('aria-valuenow', count);
      if (NM.totalXP(state) > before) rewardDelta(before, key === 'eligibility' ? t('Pilihanmu kini lebih jelas') : t('Satu langkah lagi selesai'));
      else announce(input.checked ? t('Tugas selesai. Progres diperbarui.') : t('Tugas dibuka kembali. Progres diperbarui.'));
    }
    else if (input.dataset.target) {
      const before = NM.totalXP(state);
      if (!NM.setTarget(state, input.dataset.target, input.value)) { input.setAttribute('aria-invalid', 'true'); $('targetFeedback').textContent = t('Pilih tanggal yang valid antara tahun 1900 dan 2200.'); return; }
      input.removeAttribute('aria-invalid'); save(); render(); const overdue = input.value && input.value < NM.localToday();
      $('targetFeedback').textContent = overdue ? t('Target ini sudah lewat. Kamu bisa mengaturnya ulang.') : input.value ? t('Target pribadi tersimpan. Periksa kembali deadline resmi.') : t('Target dihapus. Kamu bisa mengaturnya lagi kapan saja.');
      $('targetFeedback').classList.toggle('overdue', !!overdue);
      if (NM.totalXP(state) > before) rewardDelta(before, t('Rencanamu sekarang punya tanggal'));
    }
    else if (input.id === 'reduceMotion') { state.settings.reducedMotion = input.checked; applyMotion(); save(); announce(input.checked ? t('Animasi dikurangi.') : t('Animasi mengikuti preferensi perangkat.')); }
  });
  document.addEventListener('submit', event => {
    if(accountSubmit(event))return;
    if(calendarController.onSubmit(event))return;
    if(event.target.id==='catalogFilterForm'){
      event.preventDefault(); const data=new FormData(event.target);
      filters.country=COUNTRY[data.get('country')]?data.get('country'):'';
      filters.degree=['S1','S2','S3'].includes(data.get('degree'))?data.get('degree'):'';
      filters.sort=['recommended','qs','the','name'].includes(data.get('sort'))?data.get('sort'):'recommended';filters.page=1;
      catalogFiltersOpen=false;render();$('filterButton')?.focus({preventScroll:true});toast(L('Filter diterapkan.','Filters applied.'));return;
    }
    if(handlePersonalSubmit(event))return;
    if (event.target.id === 'profileForm') {
      event.preventDefault(); const form = event.target; const data = new FormData(form);
      const name = String(data.get('name') || '').trim();
      const degree = data.get('degree'), field = data.get('field');
      if (!name) { setFormError('profileError', L('Isi nama panggilanmu.', 'Enter your preferred name.'), 'profileName'); return; }
      if (!['S1','S2','S3'].includes(degree)) { setFormError('profileError',t('Pilih jenjang studi yang ingin kamu tuju.')); form.querySelector('input[name=degree]').focus(); return; }
      if (!field || !String(field).trim()) { setFormError('profileError',t('Pilih bidang minat, atau “Masih menjelajah”.'),'profileField'); return; }
      const before = NM.totalXP(state);
      state.profile = { name: name.slice(0,60), degree, field: String(field).slice(0,100), countries: data.getAll('countries').filter(c => COUNTRY[c]) };
      NM.award(state,'profile',30,t('Arah studi ditentukan')); save(); navigate('explore'); rewardDelta(before,t('Tujuanmu tersimpan. Pilihan diurutkan sesuai preferensimu'));
    }
    else if (event.target.id === 'submitForm') {
      event.preventDefault(); const date = $('submittedDate').value;
      if (!NM.isValidDate(date) || date > NM.localToday()) { setFormError('submitError',t('Pilih tanggal pengiriman yang valid, hari ini atau sebelumnya.'),'submittedDate'); return; }
      if (!$('submissionConfirmation').checked) { setFormError('submitError',t('Konfirmasikan bahwa kamu sudah mengirim melalui portal resmi.'),'submissionConfirmation'); return; }
      const before = NM.totalXP(state); const id = event.target.dataset.id;
      if (!NM.submitPlan(state,id,date)) { setFormError('submitError',t('Pengiriman belum dapat dicatat. Periksa rencana dan tanggalnya.')); return; }
      save(); render(); planDialog(id); rewardDelta(before,t('Pengirimanmu tercatat. Satu langkah besar sudah diambil!'));
    }
  });
  $('importFile').addEventListener('change', async event => {
    const file = event.target.files?.[0]; if (!file) return;
    try {
      if (file.size > 10*1024*1024) throw new Error(t('File terlalu besar. Pilih cadangan NextMajor di bawah 10 MB.'));
      const raw = JSON.parse(await file.text());
      if (!raw || ![7,8,9].includes(raw.version) || !raw.profile || typeof raw.profile !== 'object' || Array.isArray(raw.profile) || !raw.plans || typeof raw.plans !== 'object' || Array.isArray(raw.plans)) throw new Error(t('Gunakan file cadangan JSON NextMajor yang valid.'));
      pendingImport = NM.normalizeState(raw,PROGRAMS);
      showDialog('import',t('Pulihkan cadangan ini?'),t('Periksa ringkasannya sebelum mengganti rencana di browser ini.'),H`<div class="detail-facts"><div class="fact"><small>Rencana aktif</small><strong>${NM.activePlans(pendingImport).length}</strong></div><div class="fact"><small>Pencapaian</small><strong>${NM.totalXP(pendingImport)} XP</strong></div></div><div class="info-box orange" style="margin-top:20px">${icon('info')}<p>Cadangan ini akan mengganti rencana di browser ini. Unduh cadangan rencana saat ini terlebih dahulu jika masih diperlukan.</p></div>`, H(['<button class="btn secondary" data-action="export-backup">Cadangkan data saat ini</button><button class="btn primary" data-action="confirm-import">Ganti dengan cadangan ini</button>']));
    } catch (error) { pendingImport = null; toast(error instanceof SyntaxError ? t('File JSON tidak terbaca. Pilih cadangan NextMajor yang valid.') : error.message); }
  });
  $('modal').addEventListener('close', () => {
    // A new dialog may open before the preceding close event is dispatched.
    if ($('modal').open) { suppressFocusRestore = false; return; }
    document.body.style.overflow = ''; dialogType = ''; currentPlan = '';
    if (suppressFocusRestore) { suppressFocusRestore=false; focusReturn=null; $('main').focus({preventScroll:true}); return; }
    if (focusReturn?.element?.isConnected) focusReturn.element.focus({preventScroll:true});
    else if (focusReturn?.action) {
      const found = [...document.querySelectorAll('[data-action]')].find(el => el.dataset.action === focusReturn.action && (!focusReturn.id || el.dataset.id === focusReturn.id) && (!focusReturn.view || el.dataset.view === focusReturn.view) && el.getClientRects().length);
      if (found) found.focus({preventScroll:true}); else $('main').focus({preventScroll:true});
    } else $('main').focus({preventScroll:true});
    focusReturn = null;
  });
  // Only dismiss on an actual backdrop click, not a drag from inside the dialog.
  let pointerBeganOnBackdrop = false;
  $('modal').addEventListener('pointerdown', e => { const r = $('modal').getBoundingClientRect(); pointerBeganOnBackdrop = e.target === $('modal') && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); });
  $('modal').addEventListener('click', e => { const r = $('modal').getBoundingClientRect(); if (pointerBeganOnBackdrop && e.target === $('modal') && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) closeDialog(); pointerBeganOnBackdrop = false; });
  window.addEventListener('popstate', () => { closeAccountMenu(); const dest = location.hash.slice(1); if (VIEWS.includes(dest)) { if ($('modal').open) closeDialog(); view=dest; state.lastView=['login','signup'].includes(dest)?'home':dest; save(); render(); $('main').focus({preventScroll:true}); } });
  window.addEventListener('storage', event => { if (event.key !== NM.STORAGE_KEY || !event.newValue) return; if ($('modal').open) return; try { state=NM.normalizeState(JSON.parse(event.newValue),PROGRAMS); applyMotion(); render(); announce(t('Rencana diperbarui dari tab lain.')); } catch (_) { /* Keep the current valid state. */ } });
  document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML=icon(el.dataset.icon); });
  applyMotion(); render();
  const backToTop = $('backToTop');
  const updateBackToTop = () => { backToTop.hidden = window.scrollY < 360; };
  window.addEventListener('scroll', updateBackToTop, {passive:true});
  updateBackToTop();
  const floatingHeader=document.querySelector('.topbar');
  const headerClearance=()=>{const height=floatingHeader?.getBoundingClientRect().height||64;document.documentElement.style.setProperty('--header-clearance',`${Math.ceil(height+30)}px`);};
  headerClearance();
  if(typeof ResizeObserver==='function'&&floatingHeader)new ResizeObserver(headerClearance).observe(floatingHeader);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change',applyMotion);
  if (recovered) toast(L('Data lokal tidak terbaca. Kamu bisa memulihkan file cadangan melalui Pengaturan.', 'Your saved data could not be read. You can restore a backup in Settings.'));
})();
