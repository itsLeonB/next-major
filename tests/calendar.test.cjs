'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../src/calendar.js');
const programs=[
  {id:'mext',name:'MEXT Scholarship',provider:'MEXT',type:'scholarship',country:'japan',url:'https://www.studyinjapan.go.jp/'},
  {id:'swiss-university',name:'Swiss University',provider:'Swiss University',type:'university',country:'switzerland',url:'https://example.edu/'},
  {id:'awards',name:'Australia Awards',provider:'Government of Australia',type:'scholarship',country:'australia',url:'https://example.edu/awards'}
];
const official=(patch={})=>({id:'mext-2026',programId:'mext',kind:'official',title:{id:'Pendaftaran beasiswa',en:'Scholarship applications'},note:{id:'Periksa panduan terbaru.',en:'Check the latest guidance.'},sourceLabel:{id:'Penyelenggara',en:'Provider'},sourceUrl:'https://www.studyinjapan.go.jp/',checkedAt:'2026-12-03',start:'2026-12-01',end:'2026-12-31',...patch});
const reference=(patch={})=>({id:'mext-reference-2026',programId:'mext',kind:'reference',title:{id:'Referensi bulan',en:'Reference month'},note:{id:'Bulan perkiraan.',en:'Planning month only.'},sourceLabel:{id:'Kalender Beasiswa 2026.pdf',en:'Kalender Beasiswa 2026.pdf'},sourcePage:4,year:2026,months:[4,5],...patch});
const normalize=rows=>C.normalizeEvents(rows,programs);
const unfold=s=>s.replace(/\r\n[ \t]/g,'');
const frozenNow=new Date('2026-12-03T12:34:56Z');
const eventCount=ics=>(ics.match(/^BEGIN:VEVENT\r?$/gm)||[]).length;

test('calendar date validation rejects impossible days and respects leap years',()=>{
  for(const date of ['2026-12-03','2028-02-29','2000-02-29','2200-12-31'])assert.equal(C.validDate(date),true,date);
  for(const date of ['',null,20261203,'2026-2-03','2026-02-29','1900-02-29','2026-04-31','2026-13-01','2026-01-00','2026-12-03T00:00:00Z','1899-12-31','2201-01-01'])assert.equal(C.validDate(date),false,String(date));
});

test('normalization rejects unknown programs, unsupported types, invalid ranges and duplicate identities',()=>{
  const source=[official(),official({title:'Duplicate'}),official({id:'bad-start',start:'2026-02-30'}),official({id:'bad-end',end:'2026-12-32'}),official({id:'reverse',start:'2026-12-31',end:'2026-12-01'}),official({id:'unknown',programId:'missing'}),official({id:'no-source',sourceUrl:''}),official({id:'unsafe-source',sourceUrl:'javascript:alert(1)'}),official({id:'unsupported',kind:'estimated'}),official({id:'unsafe\nUID:injected'}),null,[]];
  const before=JSON.stringify(source),result=normalize(source);
  assert.equal(result.length,1);assert.equal(result[0].id,'mext-2026');assert.equal(JSON.stringify(source),before);
  assert.deepEqual(C.normalizeEvents(null,programs),[]);
});

test('an invalid duplicate does not suppress a later valid event and missing end becomes one day',()=>{
  const result=normalize([official({start:'bad'}),official({start:'2026-12-15',end:''})]);
  assert.equal(result.length,1);assert.equal(result[0].start,'2026-12-15');assert.equal(result[0].end,'2026-12-15');assert.equal(result[0].datePrecision,'day');
});

test('PDF references keep month precision and never roll a 2026 cycle into 2027',()=>{
  const [event]=normalize([reference({months:[5,4,5,0,13,'6',null],start:'2026-04-01',end:'2026-05-31'})]);
  assert.deepEqual(event.months,[4,5]);assert.equal(event.start,'');assert.equal(event.end,'');assert.equal(event.year,2026);assert.equal(event.datePrecision,'month');
  assert.equal(C.inMonth(event,2026,4),true);assert.equal(C.inMonth(event,2026,5),true);assert.equal(C.inMonth(event,2026,6),false);assert.equal(C.inMonth(event,2027,4),false);assert.equal(C.status(event,'2028-01-01'),'reference');
  assert.deepEqual(normalize([reference({year:'2026'}),reference({id:'empty',months:[0,13]}),reference({id:'invalid-year',year:2201})]),[]);
});

test('personal targets include universities but exclude archived, submitted, unknown and invalid plans',()=>{
  const base=normalize([official()]);const state={plans:{mext:{targetDate:'2026-12-10'},'swiss-university':{targetDate:'2026-12-20'},awards:{targetDate:'2026-12-15',archived:true},missing:{targetDate:'2026-12-01'}}};
  const before=JSON.stringify(state),result=C.withPersonal(base,state,programs);
  assert.deepEqual(result.filter(e=>e.kind==='personal').map(e=>e.programId),['mext','swiss-university']);
  assert.equal(base.length,1);assert.equal(JSON.stringify(state),before);assert.equal(result[1].start,result[1].end);
  state.plans.mext.stage='submitted';state.plans['swiss-university'].targetDate='2026-02-29';
  assert.deepEqual(C.withPersonal(base,state,programs),base);assert.deepEqual(C.withPersonal([],null,programs),[]);
});

test('official windows remain open through their closing day and become closed afterward',()=>{
  const [event]=normalize([official()]);
  assert.equal(C.status(event,'2026-11-30'),'upcoming');assert.equal(C.status(event,'2026-12-01'),'open');assert.equal(C.status(event,'2026-12-31'),'open');assert.equal(C.status(event,'2027-01-01'),'closed');
  const [single]=normalize([official({start:'2026-12-03',end:'2026-12-03'})]);
  assert.equal(C.status(single,'2026-12-02'),'upcoming');assert.equal(C.status(single,'2026-12-03'),'deadline');assert.equal(C.status(single,'2026-12-04'),'closed');
});

test('personal targets distinguish overdue, today and planned without changing the date',()=>{
  const [event]=C.withPersonal([],{plans:{mext:{targetDate:'2026-12-03'}}},programs);
  assert.equal(C.status(event,'2026-12-02'),'planned');assert.equal(C.status(event,'2026-12-03'),'today');assert.equal(C.status(event,'2026-12-04'),'overdue');assert.equal(event.start,'2026-12-03');
});

test('month inclusion handles overlapping windows, single dates and year boundaries',()=>{
  const [event]=normalize([official({start:'2026-12-31',end:'2027-01-01'})]);
  assert.equal(C.inMonth(event,2026,11),false);assert.equal(C.inMonth(event,2026,12),true);assert.equal(C.inMonth(event,2027,1),true);assert.equal(C.inMonth(event,2027,2),false);
  const [day]=normalize([official({start:'2028-02-29',end:'2028-02-29'})]);
  assert.equal(C.inMonth(day,2028,2),true);assert.equal(C.inMonth(day,2028,3),false);
});

test('day markers show actual opening and closing dates without inventing PDF days',()=>{
  const events=normalize([official(),official({id:'one-day',start:'2026-12-03',end:'2026-12-03'}),reference({months:[12]})]);
  assert.deepEqual(C.markers(events,'2026-12-01').map(e=>e.id),['mext-2026']);
  assert.deepEqual(C.markers(events,'2026-12-03').map(e=>e.id),['one-day']);
  assert.deepEqual(C.markers(events,'2026-12-15'),[]);
  assert.deepEqual(C.markers(events,'2026-12-31').map(e=>e.id),['mext-2026']);
});

test('next date uses remaining real boundaries and ignores historical and month-only references',()=>{
  const events=normalize([official(),official({id:'later',start:'2027-01-05',end:'2027-01-10'}),reference({year:2027,months:[1]})]);
  assert.equal(C.nextDate(events,'2026-12-03'),'2026-12-31');assert.equal(C.nextDate(events,'2026-12-31'),'2026-12-31');assert.equal(C.nextDate(events,'2027-01-01'),'2027-01-05');assert.equal(C.nextDate(events,'2027-01-11'),'');assert.equal(C.nextDate([reference()],'2026-01-01'),'');
});

test('ICS excludes all reference months, unknown programs, reversed ranges and duplicate event IDs',()=>{
  const events=normalize([official(),reference()]);
  const ics=C.toICS([...events,events[0],official({id:'unknown',programId:'unknown'}),official({id:'reverse',start:'2027-02-10',end:'2027-01-10'}),official({id:'impossible',start:'2027-02-30'}),reference({start:'2026-04-01',end:'2026-04-30'})],programs,'en',frozenNow);
  assert.equal(eventCount(ics),1);assert.match(ics,/DTSTAMP:20261203T123456Z/);assert.doesNotMatch(ics,/mext-reference/);assert.equal(eventCount(C.toICS(normalize([reference()]),programs,'en',frozenNow)),0);
});

test('ICS all-day ends are exclusive across month, leap-day and year boundaries',()=>{
  for(const [start,end,exclusive] of [['2026-12-01','2026-12-31','20270101'],['2028-02-01','2028-02-29','20280301'],['2026-04-30','2026-04-30','20260501']]){
    const ics=C.toICS(normalize([official({start,end})]),programs,'en',frozenNow);
    assert.match(ics,new RegExp('DTSTART;VALUE=DATE:'+start.replaceAll('-','')));assert.match(ics,new RegExp('DTEND;VALUE=DATE:'+exclusive));
  }
});

test('calendar exports localize titles, labels and descriptions in both languages',()=>{
  const events=C.withPersonal(normalize([official()]),{plans:{'swiss-university':{targetDate:'2026-12-20'}}},programs);
  const en=unfold(C.toICS(events,programs,'en',frozenNow)),id=unfold(C.toICS(events,programs,'id',frozenNow));
  assert.match(en,/X-WR-CALNAME:NextMajor scholarship calendar/);assert.match(en,/SUMMARY:Official schedule: MEXT Scholarship/);assert.match(en,/SUMMARY:Personal target: Swiss University/);assert.match(en,/Scholarship applications/);assert.match(en,/A date you set yourself/);assert.doesNotMatch(en,/Pendaftaran beasiswa|Target pribadi|Tanggal yang kamu/);
  assert.match(id,/X-WR-CALNAME:Kalender beasiswa NextMajor/);assert.match(id,/SUMMARY:Jadwal resmi: MEXT Scholarship/);assert.match(id,/SUMMARY:Target pribadi: Swiss University/);assert.match(id,/Pendaftaran beasiswa/);assert.match(id,/Tanggal yang kamu tentukan sendiri/);
});

test('exporting historical official dates does not silently shift their cycle',()=>{
  const ics=C.toICS(normalize([official({start:'2026-01-01',end:'2026-02-01'})]),programs,'en',new Date('2027-12-03T00:00:00Z'));
  assert.match(ics,/DTSTART;VALUE=DATE:20260101/);assert.match(ics,/DTEND;VALUE=DATE:20260202/);assert.doesNotMatch(ics,/DTSTART;VALUE=DATE:2027/);
});

test('ICS text safely escapes delimiters and newlines and folds UTF-8 lines within the limit',()=>{
  const note='日本語 🌸 '.repeat(30)+'\nOne, two; path\\file\nEND:VEVENT\nBEGIN:VEVENT';
  const ics=C.toICS(normalize([official({note:{id:note,en:note}})]),programs,'en',frozenNow),text=unfold(ics);
  assert.ok(text.includes('One\\, two\\; path\\\\file'));assert.ok(text.includes('\\nEND:VEVENT\\nBEGIN:VEVENT'));assert.equal(eventCount(ics),1);
  for(const line of ics.split('\r\n'))assert.ok(Buffer.byteLength(line,'utf8')<=75);
  assert.equal(ics.replaceAll('\r\n','').includes('\n'),false);assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
});

test('stable event identifiers prevent duplicate calendar imports after language or date changes',()=>{
  const a=unfold(C.toICS(normalize([official()]),programs,'id',frozenNow));
  const b=unfold(C.toICS(normalize([official({end:'2027-01-10'})]),programs,'en',new Date('2026-12-04T00:00:00Z')));
  assert.equal(a.match(/^UID:(.+)$/m)[1],b.match(/^UID:(.+)$/m)[1]);
});

const htmlEscape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function controller(language='en',additional={}){
  const year=new Date().getFullYear(),month=String(new Date().getMonth()+1).padStart(2,'0');
  const state={plans:{'swiss-university':{targetDate:`${year}-${month}-15`}}};
  return C.createController({locale:()=>language,escape:htmlEscape,countries:()=>({japan:{name:'Jepang',english:'Japan'},switzerland:{name:'Swiss',english:'Switzerland'},australia:{name:'Australia',english:'Australia'}}),events:[],rawPrograms:programs,programs:()=>programs,state:()=>state,isSaved:id=>Boolean(state.plans[id]),logo:()=>'',majo:()=>'',icon:()=>'',render:()=>{},navigate:()=>{},...additional});
}

test('calendar country filters include countries used by university personal targets',()=>{
  const html=controller().renderHTML();
  assert.match(html,/<option value="switzerland"[^>]*>Switzerland<\/option>/);
});

test('university personal targets are not mislabeled as scholarship details',()=>{
  const html=controller().renderHTML();
  assert.match(html,/Swiss University/);assert.doesNotMatch(html,/data-action="cal-detail" data-id="swiss-university">Scholarship details/);
});
