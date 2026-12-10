'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=name=>JSON.parse(fs.readFileSync(path.join(__dirname,'..','assets',name),'utf8'));
const programs=read('programs.json');
const original=read('programs_v7.json');
const universities=read('universities.json');
const logos=read('logos_embedded.json');
const countries=read('countries.json');
const calendarEvents=read('calendar_events.json');
const Calendar=require('../src/calendar.js');

test('the merged catalog adds at least100 universities and20 scholarships while retaining existing plan IDs',()=>{
  const byType=(rows,type)=>rows.filter(p=>p.type===type);
  const originalIds=new Set(original.map(p=>p.id));
  assert.ok(byType(programs,'university').filter(p=>!originalIds.has(p.id)).length>=100,'At least100 new university IDs required');
  assert.ok(byType(programs,'scholarship').filter(p=>!originalIds.has(p.id)).length>=20,'At least20 new scholarship IDs required');
  const ids=new Set(programs.map(p=>p.id));for(const p of original)assert.ok(ids.has(p.id),'Existing saved plans must remain resolvable: '+p.id);
});

test('universities identify both 2027 ranking sources, preserve ties and rank formats, and include Indonesian campuses',()=>{
  assert.equal(universities.length,378);assert.ok(universities.filter(p=>p.country==='indonesia').length>=14);
  assert.equal(new Set(universities.map(p=>p.ror)).size,universities.length);
  assert.equal(universities.filter(p=>p.qsRankNumber>=101&&p.qsRankNumber<=300).length,199);
  assert.equal(universities.filter(p=>p.theRankNumber>=1&&p.theRankNumber<=300).length,302);
  for(const p of universities){
    assert.equal(p.type,'university',p.id);assert.ok(p.qsRank||p.theRank,p.id);assert.ok(p.city,p.id);
    for(const source of ['qs','the']){
      const rank=p[source+'Rank'];if(!rank)continue;
      assert.equal(p[source+'Year'],2027,p.id);assert.match(rank,/^=?\d+(?:[-–]\d+)?$/,p.id);
      assert.equal(p[source+'RankNumber'],Number(rank.match(/\d+/)[0]),p.id);
      assert.equal(new URL(p[source+'Source']).hostname,source==='qs'?'www.topuniversities.com':'www.timeshighereducation.com');
    }
  }
  assert.equal(universities.find(p=>p.name==='Imperial College London').qsRank,'=2');
  assert.equal(universities.find(p=>p.name==='Telkom University').qsRank,'1201-1400');
  assert.equal(universities.find(p=>p.name==='Universitas Indonesia').qsRank,'=191');
  assert.equal(universities.find(p=>p.name==='Institute of Science Tokyo').qsRank,'=97');
});

test('all merged catalog IDs are unique and all country, logo and HTTPS references resolve',()=>{
  assert.equal(new Set(programs.map(p=>p.id)).size,programs.length);
  for(const p of programs){
    assert.match(p.id,/^[a-z0-9-]+$/,p.id);assert.ok(countries[p.country],'Unknown country for '+p.id);assert.ok(logos[p.logo],'Missing logo for '+p.id);assert.match(logos[p.logo].data_uri,/^data:image\//,p.id);
    const url=new URL(p.url);assert.equal(url.protocol,'https:',p.id);assert.ok(url.hostname,p.id);assert.ok(p.name,p.id);assert.ok(Array.isArray(p.levels),p.id);assert.ok(p.levels.every(d=>['S1','S2','S3'].includes(d)),p.id);
    if(p.type==='scholarship')assert.ok(p.levels.length,p.id);
  }
});

test('every merged opportunity contains complete Indonesian and English guidance',()=>{
  for(const p of programs){
    for(const key of ['provider','funding','fundingTag','summary','cardSummary']){assert.equal(typeof p[key],'string',`${p.id}.${key}`);assert.ok(p[key].trim(),`${p.id}.${key}`);assert.equal(typeof p.en?.[key],'string',`${p.id}.en.${key}`);assert.ok(p.en[key].trim(),`${p.id}.en.${key}`);}
    assert.ok(Array.isArray(p.requirements)&&p.requirements.length,`${p.id}.requirements`);assert.ok(Array.isArray(p.en?.requirements)&&p.en.requirements.length,`${p.id}.en.requirements`);assert.ok(p.en.requirements.every(s=>typeof s==='string'&&s.trim()),p.id);
  }
});

test('merged university details retain the reviewed ranking metadata and original four identities',()=>{
  for(const p of universities){const merged=programs.find(x=>x.id===p.id);assert.ok(merged,'Missing university '+p.id);assert.equal(merged.qsRank,p.qsRank,p.id);assert.equal(merged.theRank,p.theRank,p.id);}
  for(const id of ['tokyo-university','melbourne-university','oxford-university','ntu-university'])assert.ok(universities.some(p=>p.id===id),id);
});

test('every published calendar entry survives validation and links to an existing scholarship',()=>{
  const normalized=Calendar.normalizeEvents(calendarEvents,programs);
  assert.equal(normalized.length,calendarEvents.length,'A published event must not disappear during normalization');
  assert.ok(normalized.some(e=>e.kind==='official'));assert.ok(normalized.some(e=>e.kind==='reference'));
  for(const e of normalized){
    assert.equal(programs.find(p=>p.id===e.programId)?.type,'scholarship',e.id);
    for(const field of ['title','note','sourceLabel'])for(const language of ['id','en'])assert.ok(e[field][language].trim(),`${e.id}.${field}.${language}`);
    if(e.kind==='official'){
      assert.ok(Calendar.validDate(e.start)&&Calendar.validDate(e.end),e.id);assert.ok(e.start<=e.end,e.id);assert.ok(Calendar.validDate(e.checkedAt),e.id);assert.equal(new URL(e.sourceUrl).protocol,'https:',e.id);
    }else{
      assert.equal(e.year,2026,e.id);assert.equal(e.datePrecision,'month',e.id);assert.equal(e.start,'',e.id);assert.equal(e.end,'',e.id);assert.ok(Number.isInteger(e.sourcePage)&&e.sourcePage>0,e.id);
    }
  }
});

test('the published calendar exports official dates only and never turns PDF months into invented deadlines',()=>{
  const normalized=Calendar.normalizeEvents(calendarEvents,programs);
  const official=normalized.filter(e=>e.kind==='official');
  const ics=Calendar.toICS(normalized,programs,'en',new Date('2026-12-03T12:00:00Z')).replace(/\r\n[ \t]/g,'');
  assert.equal((ics.match(/^BEGIN:VEVENT\r?$/gm)||[]).length,official.length);
  for(const e of normalized.filter(e=>e.kind==='reference'))assert.ok(!ics.includes(`UID:nextmajor-calendar-${e.id}@nextmajor.local`),e.id);
});
