(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NMCalendar = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const validDate = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [y,m,d] = value.split('-').map(Number), n = new Date(Date.UTC(y,m-1,d));
    return y >= 1900 && y <= 2200 && n.getUTCFullYear() === y && n.getUTCMonth() === m-1 && n.getUTCDate() === d;
  };
  const safeText = (value, max=1500) => typeof value === 'string' ? value.slice(0,max) : '';
  const safeId = value => typeof value === 'string' && /^[a-z0-9_-]{1,180}$/i.test(value);
  const safeUrl = value => {
    try { const url=new URL(value); return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password ? url.href : ''; }
    catch (_) { return ''; }
  };
  const bilingual = value => typeof value === 'string' ? {id:value,en:value} : {id:safeText(value?.id),en:safeText(value?.en)};
  const languageText = (value, language='id') => typeof value === 'string' ? value : (value?.[language] || value?.id || value?.en || '');
  const iso = date => date.toISOString().slice(0,10);
  const today = () => { const n=new Date(); return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`; };
  function normalizeEvents(raw, programs) {
    if (!Array.isArray(raw)) return [];
    const ids = new Set(programs.map(p=>p.id)), seen=new Set(), out=[];
    for (const item of raw) {
      if (!item || typeof item !== 'object' || !ids.has(item.programId) || typeof item.id !== 'string' || !/^[a-z0-9_-]+$/i.test(item.id) || seen.has(item.id)) continue;
      const kind = item.kind;
      if (!['official','reference'].includes(kind)) continue;
      const sourceUrl = /^https:\/\//.test(item.sourceUrl || '') ? item.sourceUrl : '';
      const e={id:item.id,programId:item.programId,kind,title:bilingual(item.title),note:bilingual(item.note),sourceLabel:bilingual(item.sourceLabel),sourceUrl,sourcePage:Number.isInteger(item.sourcePage) ? item.sourcePage : null,checkedAt:validDate(item.checkedAt)?item.checkedAt:'',start:'',end:'',months:[],year:0,datePrecision:kind==='official'?'day':'month'};
      if (kind==='official') {
        if (!sourceUrl || !validDate(item.start) || (item.end && !validDate(item.end))) continue;
        e.start=item.start; e.end=item.end || item.start;
        if (e.end<e.start) continue;
        e.year=Number(e.start.slice(0,4));
      } else {
        if (!Number.isInteger(item.year) || item.year<1900 || item.year>2200 || !Array.isArray(item.months)) continue;
        e.months=[...new Set(item.months.filter(m=>Number.isInteger(m)&&m>=1&&m<=12))].sort((a,b)=>a-b);
        if (!e.months.length) continue;
        e.year=item.year;
      }
      seen.add(e.id); out.push(e);
    }
    return out;
  }
  function withPersonal(events, state, programs) {
    const ids = new Set(programs.map(p=>p.id));
    const personal = Object.entries(state?.plans || {}).filter(([id,p])=>safeId(id)&&ids.has(id)&&p&&p.archived!==true&&p.stage!=='submitted'&&validDate(p.targetDate)).map(([id,p])=>({id:`personal-${id}`,originalId:id,programId:id,kind:'personal',subtype:'target',datePrecision:'day',start:p.targetDate,end:p.targetDate,year:Number(p.targetDate.slice(0,4)),months:[],title:{id:'Target persiapan pribadi',en:'Personal preparation target'},note:{id:'Tanggal yang kamu tentukan sendiri; bukan tenggat resmi.',en:'A date you set yourself; not an official deadline.'},sourceLabel:{id:'Rencanaku',en:'My plans'},sourceUrl:'',checkedAt:'',sourcePage:null}));
    const seen=new Set(personal.map(e=>e.id));
    for (const task of Array.isArray(state?.tasks)?state.tasks:[]) {
      if(!task||!safeId(task.id)||!safeText(task.title).trim()||task.completed===true||!validDate(task.dueDate))continue;
      const id=`personal-task-${task.id}`;if(seen.has(id))continue;seen.add(id);
      personal.push({id,originalId:task.id,programId:ids.has(task.planId)?task.planId:'',kind:'personal',subtype:'task',datePrecision:'day',start:task.dueDate,end:task.dueDate,year:Number(task.dueDate.slice(0,4)),months:[],title:bilingual(safeText(task.title,200)),note:bilingual(safeText(task.notes,5000)),sourceLabel:{id:'Tugas pribadi',en:'Personal task'},sourceUrl:'',checkedAt:'',sourcePage:null});
    }
    for (const event of Array.isArray(state?.events)?state.events:[]) {
      if(!event||!safeId(event.id)||!safeText(event.title).trim()||!validDate(event.date)||(event.endDate&&!validDate(event.endDate))||(event.endDate&&event.endDate<event.date))continue;
      const id=`personal-event-${event.id}`;if(seen.has(id))continue;seen.add(id);
      personal.push({id,originalId:event.id,programId:ids.has(event.planId)?event.planId:'',kind:'personal',subtype:'event',datePrecision:'day',start:event.date,end:event.endDate||event.date,year:Number(event.date.slice(0,4)),months:[],title:bilingual(safeText(event.title,200)),note:bilingual(safeText(event.notes,5000)),location:safeText(event.location,300),url:safeUrl(event.url),sourceLabel:{id:'Acara pribadi',en:'Personal event'},sourceUrl:'',checkedAt:'',sourcePage:null});
    }
    return [...events,...personal];
  }
  function status(event, at=today()) {
    if (event.kind==='reference') return 'reference';
    if (event.kind==='personal') {
      if(event.subtype==='event')return event.end<at?'past':event.start<=at?'today':'planned';
      return event.start<at?'overdue':event.start===at?'today':'planned';
    }
    if (event.end<at) return 'closed';
    if (event.start>at) return 'upcoming';
    return event.start===event.end?'deadline':'open';
  }
  function inMonth(event, year, month) {
    if (event.kind==='reference') return event.year===year && event.months.includes(month);
    const first=`${year}-${String(month).padStart(2,'0')}-01`;
    const last=iso(new Date(Date.UTC(year,month,0)));
    return event.start<=last && event.end>=first;
  }
  function markers(events, date) {
    return events.filter(e=>e.kind!=='reference'&&(e.kind==='personal'&&e.subtype==='event'?e.start<=date&&e.end>=date:e.start===date||e.end===date));
  }
  function nextDate(events, at=today()) {
    return events.flatMap(e=>e.kind==='reference'?[]:[e.start,e.end]).filter(d=>d>=at).sort()[0] || '';
  }
  const icsEscape = s => String(s).replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
  function fold(s) {
    const lines=[];let line='',size=0;
    for(const c of s){const n=new TextEncoder().encode(c).length;if(size+n>72){lines.push(line);line=' ';size=1;}line+=c;size+=n;}lines.push(line);return lines.join('\r\n');
  }
  function toICS(events, programs, language='id', now=new Date()) {
    const en=language==='en';
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//NextMajor//Scholarship calendar//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH',`X-WR-CALNAME:${en?'NextMajor scholarship calendar':'Kalender beasiswa NextMajor'}`];
    const stamp=now.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
    const seen=new Set();
    for(const e of events){
      if(!['official','personal'].includes(e.kind)||!safeId(e.id)||!validDate(e.start)||!validDate(e.end)||e.end<e.start||seen.has(e.id))continue;
      const p=programs.find(p=>p.id===e.programId),standalone=e.kind==='personal'&&['event','task'].includes(e.subtype);
      if(!p&&!standalone)continue;if(standalone&&!languageText(e.title,language).trim())continue;seen.add(e.id);
      const end=new Date(e.end+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+1);
      const prefix=e.kind==='personal'?(e.subtype==='event'?(en?'Personal event':'Acara pribadi'):e.subtype==='task'?(en?'Personal task':'Tugas pribadi'):(en?'Personal target':'Target pribadi')):(en?'Official schedule':'Jadwal resmi');
      const eventUrl=safeUrl(e.kind==='official'?e.sourceUrl:e.url);
      const description=(e.kind==='official'?[languageText(e.title,language),languageText(e.note,language),`${en?'Source':'Sumber'}: ${safeUrl(e.sourceUrl)||safeUrl(p.url)}`,(en?'Recheck the provider’s current announcement. All-day dates do not represent an exact closing time.':'Periksa pengumuman terbaru penyelenggara. Tanggal sehari penuh tidak menunjukkan jam penutupan pasti.')]:[languageText(e.title,language),languageText(e.note,language),p?`${en?'Linked plan':'Rencana terkait'}: ${p.name}`:'',eventUrl?`${en?'Your link':'Tautanmu'}: ${eventUrl}`:'',en?'Personal date set by you. This is an all-day entry, not a verified application deadline.':'Tanggal pribadi yang kamu tentukan. Ini entri sehari penuh, bukan tenggat pendaftaran terverifikasi.']).filter(Boolean).join('\n');
      lines.push('BEGIN:VEVENT',`UID:nextmajor-calendar-${e.id}@nextmajor.local`,`DTSTAMP:${stamp}`,`DTSTART;VALUE=DATE:${e.start.replace(/-/g,'')}`,`DTEND;VALUE=DATE:${iso(end).replace(/-/g,'')}`,`SUMMARY:${icsEscape(prefix+': '+(standalone?languageText(e.title,language):p.name))}`,`DESCRIPTION:${icsEscape(description)}`,...(e.location?[`LOCATION:${icsEscape(e.location)}`]:[]),...(eventUrl?[`URL:${icsEscape(eventUrl)}`]:[]),'END:VEVENT');
    }
    lines.push('END:VCALENDAR');return lines.map(fold).join('\r\n')+'\r\n';
  }
  function createController(ctx) {
    const initial=today().split('-').map(Number);
    let year=initial[0],month=initial[1],kind='all',country='',savedOnly=false,selectedDate='',search='',searchTimer,filtersOpen=false;
    const L=(id,en)=>ctx.locale()==='en'?en:id;
    const esc=ctx.escape;
    const locale=()=>ctx.locale()==='en'?'en-GB':'id-ID';
    const d=date=>new Intl.DateTimeFormat(locale(),{day:'numeric',month:'short',year:'numeric'}).format(new Date(date+'T12:00:00'));
    const monthName=m=>new Intl.DateTimeFormat(locale(),{month:'long'}).format(new Date(2026,m-1,1));
    const countryName=id=>{const c=ctx.countries()[id];return c ? (ctx.locale()==='en'?(c.english||c.en||c.name):c.name) : id;};
    const base=normalizeEvents(ctx.events,ctx.rawPrograms||ctx.programs());
    const programs=()=>ctx.programs();
    const all=()=>withPersonal(base,ctx.state(),programs());
    function filtered(){
      const ps=programs(),q=search.trim().toLocaleLowerCase(locale());
      return all().filter(e=>{const p=ps.find(p=>p.id===e.programId);return (p||e.kind==='personal')&&(!country||p?.country===country)&&(!savedOnly||(p&&ctx.isSaved(e.programId)))&&(kind==='all'||e.kind===kind||(kind==='official'&&e.kind==='reference'))&&(!q||`${p?.name||''} ${p?.provider||''} ${languageText(e.title,ctx.locale())} ${e.location||''} ${languageText(e.note,ctx.locale())}`.toLocaleLowerCase(locale()).includes(q));});
    }
    const statusLabel=s=>({reference:L('Referensi bulan','Reference month'),overdue:L('Target lewat','Overdue target'),today:L('Target hari ini','Target today'),planned:L('Target pribadi','Personal target'),closed:L('Siklus sudah tutup','Cycle closed'),upcoming:L('Akan datang','Upcoming'),deadline:L('Tanggal resmi hari ini','Official date today'),open:L('Dalam periode pendaftaran','Within application window')})[s];
    const kindLabel=k=>({reference:L('Referensi PDF 2026','2026 PDF reference'),official:L('Tanggal resmi','Official dates'),personal:L('Jadwal pribadi','Personal dates')})[k];
    function eventHTML(e){
      const p=programs().find(p=>p.id===e.programId);if(!p&&e.kind!=='personal')return'';
      const s=status(e),reference=e.kind==='reference';
      const dateLabel=reference?`${e.months.map(monthName).join(', ')} ${e.year}`:e.start===e.end?d(e.start):`${d(e.start)} – ${d(e.end)}`;
      if(e.kind==='personal') {
        const subtype=e.subtype||'target',isEvent=subtype==='event',isTask=subtype==='task';
        const label=isEvent?L('Acara pribadi','Personal event'):isTask?L('Tugas pribadi','Personal task'):L('Target pribadi','Personal target');
        const stateLabel=s==='past'?L('Sudah lewat','Past event'):s==='overdue'?L('Lewat tenggat pribadi','Past your due date'):s==='today'?L('Hari ini','Today'):L('Terjadwal','Scheduled');
        const action=isEvent?'personal-event':isTask?'personal-task':'cal-save',itemId=e.originalId||e.programId;
        const title=isEvent||isTask?languageText(e.title,ctx.locale()):p?.name||languageText(e.title,ctx.locale());
        return `<article class="calendar-event personal ${subtype}" data-calendar-event="${esc(e.id)}"><div class="calendar-event-head"><span class="calendar-personal-symbol" aria-hidden="true">${ctx.icon(isTask?'document':isEvent?'calendar':'flag')}</span><span class="tag ${s==='overdue'?'orange':'blue'}">${esc(label)} · ${esc(stateLabel)}</span></div><h3><button class="calendar-title-button" data-action="${action}" data-id="${esc(itemId)}">${esc(title)}</button></h3>${p&&(isEvent||isTask)?`<p class="calendar-linked-plan">${L('Rencana terkait','Linked plan')}: ${ctx.isSaved(p.id)?`<button class="text-link" data-action="cal-save" data-id="${esc(p.id)}">${esc(p.name)}</button>`:esc(p.name)}</p>`:''}<p class="calendar-date">${ctx.icon('calendar')}<strong>${esc(dateLabel)}</strong></p><p class="calendar-all-day">${L('Sehari penuh','All day')}</p>${e.location?`<p class="calendar-event-location">${ctx.icon('location')}${esc(e.location)}</p>`:''}${languageText(e.note,ctx.locale())?`<p class="calendar-event-note">${esc(languageText(e.note,ctx.locale()))}</p>`:''}<div class="calendar-provenance">${L('Ditambahkan olehmu · Hanya untuk perencanaan pribadi','Added by you · For personal planning')}</div><div class="calendar-event-actions"><button class="btn secondary small" data-action="${action}" data-id="${esc(itemId)}">${isEvent?L('Edit acara','Edit event'):isTask?L('Edit tugas','Edit task'):L('Buka rencana','Open plan')}</button>${isEvent?`<button class="text-link calendar-delete" data-action="delete-event" data-id="${esc(itemId)}">${L('Hapus acara','Delete event')}</button>`:''}<button class="text-link" data-action="cal-export-one" data-event="${esc(e.id)}">${L('Unduh .ics','Download .ics')}</button></div>${e.url?`<a class="calendar-source" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${L('Buka tautanmu','Open your link')} ${ctx.icon('external')}<span class="sr-only">${L('(tab baru)','(new tab)')}</span></a>`:''}</article>`;
      }
      return `<article class="calendar-event ${e.kind}" data-calendar-event="${esc(e.id)}"><div class="calendar-event-head">${ctx.logo(p)}<span class="tag ${s==='closed'||s==='overdue'?'orange':'green'}">${esc(statusLabel(s))}</span></div><h3><button class="calendar-title-button" data-action="cal-detail" data-id="${esc(e.programId)}">${esc(p.name)}</button></h3><p class="calendar-event-title">${esc(languageText(e.title,ctx.locale()))}</p><p class="calendar-date">${ctx.icon('calendar')}<strong>${esc(dateLabel)}</strong></p><p class="calendar-event-note">${esc(languageText(e.note,ctx.locale()))}</p><div class="calendar-provenance">${esc(kindLabel(e.kind))}${e.sourcePage?` · ${L('halaman','page')} ${e.sourcePage}`:''}${e.checkedAt?` · ${L('Diperiksa','Checked')} ${d(e.checkedAt)}`:''}</div><div class="calendar-event-actions"><button class="btn secondary small" data-action="cal-detail" data-id="${esc(e.programId)}">${L('Detail peluang','Opportunity details')}</button><button class="btn ${ctx.isSaved(e.programId)?'ghost':'primary'} small" data-action="cal-save" data-id="${esc(e.programId)}">${ctx.isSaved(e.programId)?L('Buka rencana','Open plan'):L('Simpan','Save')}</button>${!reference?`<button class="text-link" data-action="cal-export-one" data-event="${esc(e.id)}">${L('Unduh .ics','Download .ics')}</button>`:''}</div>${e.sourceUrl?`<a class="calendar-source" href="${esc(e.sourceUrl)}" target="_blank" rel="noopener noreferrer">${L('Periksa sumber resmi','Check official source')} ${ctx.icon('external')}<span class="sr-only">${L('(tab baru)','(new tab)')}</span></a>`:reference?`<p class="calendar-reference-source">${esc(languageText(e.sourceLabel,ctx.locale()))} · ${L('Tahun referensi tidak diperbarui otomatis.','The reference year is not rolled forward automatically.')}</p>`:''}</article>`;
    }
    function renderHTML(){
      const allFiltered=filtered(),visible=allFiltered.filter(e=>inMonth(e,year,month)),exact=visible.filter(e=>e.kind!=='reference'),references=visible.filter(e=>e.kind==='reference');
      const list=(selectedDate?markers(exact,selectedDate):exact).sort((a,b)=>a.start.localeCompare(b.start));
      const publishedList=[...list.filter(e=>e.kind==='official'),...references];
      const personalList=list.filter(e=>e.kind==='personal');
      const calendarTitle=`${monthName(month)} ${year}`,upcoming=nextDate(allFiltered);
      const days=new Date(year,month,0).getDate(),offset=(new Date(year,month-1,1).getDay()+6)%7;
      const dayNames=Array.from({length:7},(_,i)=>new Intl.DateTimeFormat(locale(),{weekday:'short'}).format(new Date(2026,5,1+i)));
      const eventProgramIds=new Set(all().map(e=>e.programId));
      const countryIds=[...new Set(programs().filter(p=>eventProgramIds.has(p.id)).map(p=>p.country).filter(Boolean))].sort((a,b)=>countryName(a).localeCompare(countryName(b)));
      const years=[...new Set([2026,2027,initial[0]-1,initial[0],initial[0]+1,initial[0]+2,year,...all().map(e=>e.year)])].filter(y=>y>=1900&&y<=2200).sort((a,b)=>a-b);
      const upcomingCount=all().filter(e=>e.kind==='official'&&e.end>=today()).length,personalCount=all().filter(e=>e.kind==='personal').length;
      const filterCount=Number(Boolean(country))+Number(savedOnly),hasExtraFilters=Boolean(country||savedOnly||search),hasFilters=hasExtraFilters||kind!=='all';
      const heading={title:L('Kalender','Calendar'),description:L('Beri ruang untuk tenggat, persiapan, dan tanggal pentingmu.','Make room for deadlines, preparation, and dates that matter.'),actions:`<button class="btn primary" data-action="cal-add-event">${ctx.icon('plus')}${L('Tambah acara','Add event')}</button>`,symbol:'calendar',context:[{value:upcomingCount,label:L('jadwal resmi aktif atau mendatang','active or upcoming official schedules')},{value:personalCount,label:L('jadwal pribadi',personalCount===1?'personal date':'personal dates')}]};
      const header=typeof ctx.pageHeaderHTML==='function'?ctx.pageHeaderHTML(heading):`<section class="calendar-header"><div><h1>${heading.title}</h1><p>${heading.description}</p></div>${heading.actions}</section>`;
      return `${header}
      <section class="calendar-controls" aria-label="${L('Filter kalender','Calendar filters')}">
        <div class="calendar-search-line"><div class="calendar-search-field"><label for="calendarSearch">${L('Cari di kalender','Search the calendar')}</label><div class="calendar-search-box">${ctx.icon('search')}<input type="search" id="calendarSearch" value="${esc(search)}" placeholder="${L('Peluang, tugas, atau acara','Opportunities, tasks, or events')}" autocomplete="off"></div></div><button type="button" class="btn secondary calendar-filter-trigger" id="calendarFilterButton" data-action="cal-filter-toggle" aria-expanded="${filtersOpen}" aria-controls="calendarFilterPanel">${ctx.icon('filter')}${L('Filter','Filters')}${filterCount?` <span class="calendar-filter-count">${filterCount}</span>`:''}</button></div>
        <form class="calendar-filter-panel" id="calendarFilterPanel"${filtersOpen?'':' hidden'}><div class="calendar-country-field"><label for="calendarCountry">${L('Negara tujuan','Destination')}</label><select id="calendarCountry" name="country" class="select-control"><option value="">${L('Semua negara','All destinations')}</option>${countryIds.map(id=>`<option value="${id}" ${country===id?'selected':''}>${esc(countryName(id))}</option>`).join('')}</select></div><label class="calendar-saved-check"><input type="checkbox" id="calendarSaved" name="saved" ${savedOnly?'checked':''}><span>${L('Hanya pilihan tersimpan','Saved opportunities only')}</span></label><div class="filter-panel-footer"><button type="button" class="btn ghost" data-action="cal-clear-filter-options">${L('Reset pilihan','Reset choices')}</button><button type="submit" class="btn primary">${L('Terapkan filter','Apply filters')}</button></div></form>
        <div class="calendar-source-filter-row"><div id="calendarKindStrip" class="calendar-kind-filters" role="group" aria-label="${L('Sumber tanggal, geser ke samping untuk pilihan lain','Date sources, scroll sideways for more choices')}">${[['all',L('Semua','All')],['official',L('Resmi','Official')],['personal',L('Pribadi','Personal')]].map(([value,label])=>`<button id="calendarKind-${value}" class="pill-button ${kind===value?'active':''}" data-action="cal-kind" data-kind="${value}" aria-pressed="${kind===value}">${esc(label)}</button>`).join('')}</div>${hasExtraFilters?`<button class="text-link calendar-reset" data-action="cal-reset">${L('Hapus filter','Clear filters')}</button>`:''}</div>
        ${filterCount?`<div class="applied-filters" aria-label="${L('Filter aktif','Applied filters')}">${country?`<button class="filter-chip" data-action="cal-remove-filter" data-filter="country" aria-label="${esc(L('Hapus filter ','Remove filter ')+countryName(country))}">${esc(countryName(country))}${ctx.icon('close')}</button>`:''}${savedOnly?`<button class="filter-chip" data-action="cal-remove-filter" data-filter="saved" aria-label="${L('Hapus filter pilihan tersimpan','Remove saved opportunities filter')}">${L('Pilihan tersimpan','Saved opportunities')}${ctx.icon('close')}</button>`:''}</div>`:''}
      </section>
      <section class="calendar-surface card"><div class="calendar-month-bar"><h2 id="calendarMonthTitle">${calendarTitle}</h2><div class="calendar-month-actions"><button class="icon-button" id="calendarPrevious" data-action="cal-prev" aria-label="${L('Bulan sebelumnya','Previous month')}"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></button><button class="icon-button" id="calendarNext" data-action="cal-next" aria-label="${L('Bulan berikutnya','Next month')}"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button></div></div>
      <div class="calendar-jump-row"><div class="calendar-jump-fields"><div><label for="calendarMonth">${L('Bulan','Month')}</label><select id="calendarMonth" class="select-control">${Array.from({length:12},(_,i)=>`<option value="${i+1}" ${month===i+1?'selected':''}>${monthName(i+1)}</option>`).join('')}</select></div><div><label for="calendarYear">${L('Tahun','Year')}</label><select id="calendarYear" class="select-control">${years.map(y=>`<option ${y===year?'selected':''}>${y}</option>`).join('')}</select></div></div><button class="text-link" id="calendarToday" data-action="cal-today">${L('Bulan ini','This month')}</button>${upcoming?`<button class="text-link" id="calendarUpcoming" data-action="cal-upcoming">${L('Tanggal terdekat','Next date')}: ${d(upcoming)}</button>`:''}</div>
      <div class="calendar-compact-picker"><label for="calendarSelectDate">${L('Pilih tanggal','Choose a date')}</label><input class="input" id="calendarSelectDate" type="date" value="${esc(selectedDate)}" min="1900-01-01" max="2200-12-31"><p>${L('Pilih hari untuk melihat jadwalnya, atau baca agenda bulan ini di bawah.','Choose a day to see its dates, or read this month’s agenda below.')}</p></div>
      <div class="calendar-grid" role="table" aria-labelledby="calendarMonthTitle"><div class="calendar-weekdays" role="row">${dayNames.map(name=>`<div role="columnheader">${esc(name)}</div>`).join('')}</div><div class="calendar-days" role="rowgroup">${Array.from({length:Math.ceil((days+offset)/7)},(_,week)=>`<div class="calendar-week" role="row">${Array.from({length:7},(_,weekday)=>{const number=week*7+weekday-offset+1;if(number<1||number>days)return'<div class="calendar-day calendar-blank" role="cell"></div>';const date=`${year}-${String(month).padStart(2,'0')}-${String(number).padStart(2,'0')}`,items=markers(exact,date);return `<div role="cell"><button class="calendar-day ${date===today()?'is-today':''} ${date===selectedDate?'selected':''}" data-action="cal-day" data-date="${date}" aria-pressed="${date===selectedDate}" aria-label="${esc(d(date))}, ${items.length} ${L('jadwal bertanggal','dated events')}"><span>${number}</span><div class="calendar-dots">${items.slice(0,3).map(e=>`<i class="calendar-dot ${e.kind}" aria-hidden="true"></i>`).join('')}${items.length>3?`<small>+${items.length-3}</small>`:''}</div></button></div>`;}).join('')}</div>`).join('')}</div></div><div class="calendar-legend"><span><i class="calendar-dot official" aria-hidden="true"></i>${L('Tanggal resmi','Official date')}</span><span><i class="calendar-dot personal" aria-hidden="true"></i>${L('Jadwal pribadi','Personal dates')}</span><p>${L('Titik menunjukkan hari pembukaan, penutupan, atau jadwal pribadi. Referensi bulan ada di agenda.','Dots show opening, closing, or personal dates. Month references are in the agenda.')}</p></div><div class="calendar-export-row"><button class="text-link" data-action="cal-export" ${exact.length?'':'disabled'}>${ctx.icon('download')}${L('Unduh jadwal bulan ini (.ics)','Download this month’s dates (.ics)')}</button></div></section>
      ${selectedDate?`<div class="calendar-selected-day"><div><strong>${d(selectedDate)}</strong><span>${L('Jadwal untuk hari pilihanmu','Dates for your selected day')}</span></div><div class="button-row"><button class="btn primary small" data-action="cal-add-event" data-date="${selectedDate}">${ctx.icon('plus')}${L('Tambah acara di tanggal ini','Add event on this date')}</button><button class="text-link" data-action="cal-clear-day">${L('Lihat sebulan','Show full month')}</button></div></div>`:''}
      ${kind==='all'||kind==='official'?`<section class="calendar-agenda"><div class="section-heading"><div><h2>${L('Jadwal resmi dan referensi','Official dates and references')}</h2><p>${selectedDate?L('Tanggal resmi untuk hari pilihanmu dan referensi untuk bulan yang sama.','Official dates for your selected day and references for the same month.'):L('Lihat jadwal bulan ini. Referensi arsip mencatat bulan perkiraan.','See this month’s schedules. Archived references show approximate months.')}</p></div></div><div class="calendar-event-grid">${publishedList.length?publishedList.map(eventHTML).join(''):`<div class="calendar-empty"><h3>${L('Belum ada jadwal atau referensi di pilihan ini.','No official dates or references for this selection.')}</h3><p>${L('Coba bulan atau sumber lain. Kamu tetap bisa menambahkan acara pribadi di bawah.','Try another month or source. You can also add your own personal event below.')}</p>${hasFilters?`<button class="btn secondary small" data-action="cal-reset">${L('Reset filter','Reset filters')}</button>`:upcoming?`<button class="btn secondary small" data-action="cal-upcoming">${L('Ke tanggal terdekat','Go to the next date')}</button>`:`<button class="btn secondary small" data-action="cal-add-event">${L('Tambah acara pribadi','Add a personal event')}</button>`}</div>`}</div></section>`:''}
      ${kind==='all'||kind==='personal'?`<section class="calendar-personal-section" aria-labelledby="calendarPersonalTitle"><div class="section-heading"><div><h2 id="calendarPersonalTitle">${L('Jadwal pribadimu','Your personal dates')}</h2><p>${L('Acara yang kamu tambahkan, tugas yang belum selesai, dan target rencana.','Events you add, unfinished tasks, and plan targets.')}</p></div><button class="btn secondary small" data-action="cal-add-event"${selectedDate?` data-date="${selectedDate}"`:''}>${ctx.icon('plus')}${L('Tambah acara','Add event')}</button></div><div class="calendar-event-grid">${personalList.length?personalList.map(eventHTML).join(''):`<div class="calendar-empty calendar-personal-empty"><span class="calendar-empty-symbol" aria-hidden="true">${ctx.icon('calendar')}</span><h3>${L('Belum ada jadwal pribadi di pilihan ini.','No personal dates for this selection.')}</h3><p>${L('Tambahkan wawancara, sesi belajar, atau acara lain yang ingin kamu ingat.','Add an interview, study session, or another event you want to remember.')}</p><button class="btn primary small" data-action="cal-add-event"${selectedDate?` data-date="${selectedDate}"`:''}>${ctx.icon('plus')}${L('Tambah acara pribadi','Add a personal event')}</button></div>`}</div></section>`:''}
      <div class="footnote calendar-footnote">${ctx.icon('shield')}<p>${L('File .ics memuat tanggal resmi, target, tugas, dan acara pribadi. Referensi bulan tidak diekspor sebagai tenggat. Tidak ada sinkronisasi atau pengingat otomatis dari NextMajor.','ICS files contain official dates, personal targets, tasks, and events. Month references are never exported as deadlines. NextMajor does not automatically sync calendars or send reminders.')}</p></div>`;
    }
    function redraw(focus){
      const doc=typeof document==='undefined'?null:document;
      const current=doc?.activeElement;
      const activeId=current?.id;
      const activeData=current?.dataset?{...current.dataset}:null;
      const stripScroll=doc?.getElementById('calendarKindStrip')?.scrollLeft||0;
      ctx.render();
      if(!doc)return;
      const strip=doc.getElementById('calendarKindStrip');
      if(strip)strip.scrollLeft=stripScroll;
      let target=doc.getElementById(focus||activeId||'');
      if(!target&&activeData?.action?.startsWith('cal-'))target=[...doc.querySelectorAll('[data-action]')].find(el=>el.dataset.action===activeData.action&&['date','kind','id','event'].every(key=>!activeData[key]||el.dataset[key]===activeData[key]));
      if(!target){target=doc.getElementById('calendarMonthTitle')||doc.getElementById('main');if(target?.id==='calendarMonthTitle')target.tabIndex=-1;}
      target?.focus({preventScroll:true});
      if(strip&&target?.dataset?.action==='cal-kind'&&strip.getBoundingClientRect&&target.getBoundingClientRect){
        const rail=strip.getBoundingClientRect(),item=target.getBoundingClientRect();
        if(item.left<rail.left+4)strip.scrollLeft+=item.left-rail.left-4;
        else if(item.right>rail.right-4)strip.scrollLeft+=item.right-rail.right+4;
      }
    }
    function onAction(action,button){
      if(!action.startsWith('cal-'))return false;
      if(action==='cal-filter-toggle'){filtersOpen=!filtersOpen;redraw('calendarFilterButton');return true;}
      if(action==='cal-clear-filter-options'){
        if(typeof document!=='undefined'){const c=document.getElementById('calendarCountry'),s=document.getElementById('calendarSaved');if(c)c.value='';if(s)s.checked=false;c?.focus();}
        return true;
      }
      if(action==='cal-remove-filter'){if(button.dataset.filter==='country')country='';if(button.dataset.filter==='saved')savedOnly=false;redraw('calendarFilterButton');return true;}
      if(action==='cal-add-event'){
        const date=validDate(button.dataset.date)?button.dataset.date:selectedDate||(`${year}-${String(month).padStart(2,'0')}`===today().slice(0,7)?today():`${year}-${String(month).padStart(2,'0')}-01`);
        ctx.onAddEvent?.(date);return true;
      }
      if(action==='cal-edit-event'){ctx.onEditEvent?.(button.dataset.id);return true;}
      if(action==='cal-delete-event'){ctx.onDeleteEvent?.(button.dataset.id);return true;}
      if(action==='cal-edit-task'){ctx.onEditTask?.(button.dataset.id);return true;}
      if(action==='cal-detail'){ctx.onDetail(button.dataset.id);return true;}
      if(action==='cal-save'){ctx.isSaved(button.dataset.id)?ctx.onPlan(button.dataset.id):ctx.onSave(button.dataset.id);return true;}
      if(action==='cal-export-one'||action==='cal-export'){
        const events=action==='cal-export-one'?all().filter(e=>e.id===button.dataset.event):filtered().filter(e=>inMonth(e,year,month)&&e.kind!=='reference');
        if(!events.length){ctx.toast(L('Belum ada tanggal pasti untuk diunduh.','There are no exact dates to download.'));return true;}
        ctx.download(`NextMajor_${ctx.locale()==='en'?'Calendar':'Kalender'}_${year}-${String(month).padStart(2,'0')}.ics`,toICS(events,programs(),ctx.locale()),'text/calendar;charset=utf-8');ctx.toast(L('File kalender siap diimpor ke aplikasi kalendermu.','The calendar file is ready to import into your calendar app.'));return true;
      }
      if(action==='cal-prev'||action==='cal-next'){const date=new Date(year,month-1+(action==='cal-next'?1:-1),1);if(date.getFullYear()<1900||date.getFullYear()>2200)return true;year=date.getFullYear();month=date.getMonth()+1;selectedDate='';}
      else if(action==='cal-day'){if(!validDate(button.dataset.date))return true;selectedDate=selectedDate===button.dataset.date?'':button.dataset.date;}
      else if(action==='cal-clear-day')selectedDate='';
      else if(action==='cal-kind'){if(!['all','official','personal'].includes(button.dataset.kind))return true;kind=button.dataset.kind;selectedDate='';}
      else if(action==='cal-today'){const n=today().split('-').map(Number);year=n[0];month=n[1];selectedDate='';}
      else if(action==='cal-upcoming'){const next=nextDate(filtered());if(next){[year,month]=next.split('-').map(Number);selectedDate=next;}}
      else if(action==='cal-reset'){kind='all';country='';savedOnly=false;selectedDate='';search='';}
      else return false;
      redraw(action==='cal-kind'?`calendarKind-${kind}`:undefined);return true;
    }
    function onChange(input){
      if(input.id==='calendarMonth'){month=Math.max(1,Math.min(12,Number(input.value)));selectedDate='';}
      else if(input.id==='calendarYear'){year=Math.max(1900,Math.min(2200,Number(input.value)));selectedDate='';}
      else if(input.id==='calendarSelectDate'){
        if(input.value&&!validDate(input.value)){input.setCustomValidity?.(L('Pilih tanggal yang valid.','Choose a valid date.'));input.reportValidity?.();return true;}
        input.setCustomValidity?.('');selectedDate=input.value;
        if(selectedDate)[year,month]=selectedDate.split('-').map(Number);
      }
      else if(input.id==='calendarCountry'||input.id==='calendarSaved')return true;
      else if(input.id==='calendarSearch')search=input.value.slice(0,200);
      else return false;
      redraw(input.id);return true;
    }
    function onSubmit(event){
      if(event.target.id!=='calendarFilterPanel')return false;
      event.preventDefault();const data=new FormData(event.target),nextCountry=String(data.get('country')||'');
      country=programs().some(p=>p.country===nextCountry)?nextCountry:'';savedOnly=data.get('saved')!==null;filtersOpen=false;
      redraw('calendarFilterButton');ctx.toast(L('Filter diterapkan.','Filters applied.'));return true;
    }
    return {renderHTML,onAction,onChange,onSubmit,onInput(input){if(input.id!=='calendarSearch')return false;search=input.value.slice(0,200);clearTimeout(searchTimer);const cursor=input.selectionStart;searchTimer=setTimeout(()=>{if(document.getElementById('calendarSearch')){redraw('calendarSearch');const fresh=document.getElementById('calendarSearch');if(fresh&&cursor!==null)fresh.setSelectionRange(cursor,cursor);}},220);return true;},goToDate(date){if(!validDate(date))return false;[year,month]=date.split('-').map(Number);selectedDate=date;kind='all';country='';savedOnly=false;search='';ctx.navigate('calendar');return true;},goToProgram(id){const list=all().filter(e=>e.programId===id),next=nextDate(list);if(next){[year,month]=next.split('-').map(Number);selectedDate=next;}else if(list[0]){year=list[0].year;month=list[0].months?.[0]||Number(list[0].start.slice(5,7));selectedDate='';}else{year=initial[0];month=initial[1];selectedDate='';}kind='all';country='';savedOnly=false;search=programs().find(p=>p.id===id)?.name||'';ctx.navigate('calendar');}};
  }
  return {validDate,normalizeEvents,withPersonal,status,inMonth,markers,nextDate,toICS,createController};
});
