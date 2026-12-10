'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../src/calendar.js');

const programs=[{id:'scholarship',name:'Example Scholarship',provider:'Example Foundation',country:'japan',url:'https://example.edu/'}];
const custom={id:'custom-scholarship',name:'My local award',provider:'Local Foundation',country:'indonesia',url:''};
const task=(patch={})=>({id:'task-one',title:'Ask for a reference',planId:'',dueDate:'2028-02-29',completed:false,notes:'Ask the lecturer.',...patch});
const event=(patch={})=>({id:'event-one',title:'Practice interview',date:'2028-02-29',endDate:'',allDay:true,planId:'',location:'Study room',notes:'Bring the draft.',url:'',...patch});
const state=(patch={})=>({plans:{},customPrograms:{},tasks:[],events:[],...patch});
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const unfold=s=>s.replace(/\r\n[ \t]/g,'');
const count=ics=>(ics.match(/^BEGIN:VEVENT\r?$/gm)||[]).length;
const fixedNow=new Date('2027-01-01T00:00:00Z');

test('standalone personal events, incomplete tasks, and custom plan targets coexist without mutating state',()=>{
  const data=state({plans:{'custom-scholarship':{targetDate:'2028-02-28'}},customPrograms:{[custom.id]:custom},tasks:[task(),task({id:'done',completed:true}),task({id:'undated',dueDate:''})],events:[event()]});
  const before=JSON.stringify(data);
  const rows=C.withPersonal([],data,[...programs,custom]);
  assert.deepEqual(rows.map(e=>e.subtype),['target','task','event']);
  assert.equal(rows[0].programId,custom.id);
  assert.equal(rows[1].programId,'');assert.equal(rows[2].programId,'');
  assert.equal(rows[1].originalId,'task-one');assert.equal(rows[2].originalId,'event-one');
  assert.ok(rows.every(e=>e.kind==='personal'&&e.datePrecision==='day'&&!e.sourceUrl&&!e.checkedAt));
  assert.equal(JSON.stringify(data),before);
});

test('invalid or duplicate personal entries cannot create false dates or unsafe event identities',()=>{
  const data=state({tasks:[task(),task({title:'Duplicate'}),task({id:'bad-date',dueDate:'2027-02-29'}),task({id:'blank',title:'  '})],events:[event(),event({title:'Duplicate'}),event({id:'reverse',endDate:'2028-02-28'}),event({id:'invalid',date:'2028-02-30'}),event({id:'bad-end',endDate:'2028-02-30'}),event({id:'blank',title:' '}),event({id:'x\r\nBEGIN:VEVENT'}),null]});
  assert.deepEqual(C.withPersonal([],data,programs).map(e=>e.id),['personal-task-task-one','personal-event-event-one']);
  assert.deepEqual(C.withPersonal([],state({tasks:{},events:{}}),programs),[]);
});

test('an event whose linked program is unavailable remains a standalone personal event',()=>{
  const [row]=C.withPersonal([],state({events:[event({planId:'deleted-plan'})]}),programs);
  assert.equal(row.programId,'');
  assert.equal(count(C.toICS([row],programs,'en',fixedNow)),1);
});

test('multi-day personal events appear on every included day and use past-event status instead of overdue',()=>{
  const [row]=C.withPersonal([],state({events:[event({date:'2028-02-28',endDate:'2028-03-02'})]}),programs);
  for(const date of ['2028-02-28','2028-02-29','2028-03-01','2028-03-02'])assert.deepEqual(C.markers([row],date),[row]);
  assert.deepEqual(C.markers([row],'2028-03-03'),[]);
  assert.equal(C.status(row,'2028-02-27'),'planned');
  assert.equal(C.status(row,'2028-03-01'),'today');
  assert.equal(C.status(row,'2028-03-03'),'past');
  assert.equal(C.inMonth(row,2028,2),true);assert.equal(C.inMonth(row,2028,3),true);
});

test('ICS exports standalone events and tasks with inclusive input ends and personal provenance',()=>{
  const rows=C.withPersonal([],state({tasks:[task()],events:[event({endDate:'2028-03-02',planId:'scholarship',url:'https://example.edu/meeting'})]}),programs);
  const ics=unfold(C.toICS(rows,programs,'en',fixedNow));
  assert.equal(count(ics),2);
  assert.match(ics,/SUMMARY:Personal task: Ask for a reference/);
  assert.match(ics,/SUMMARY:Personal event: Practice interview/);
  assert.match(ics,/DTSTART;VALUE=DATE:20280229/);
  assert.match(ics,/DTEND;VALUE=DATE:20280301/);
  assert.match(ics,/DTEND;VALUE=DATE:20280303/);
  assert.match(ics,/LOCATION:Study room/);
  assert.match(ics,/Linked plan: Example Scholarship/);
  assert.match(ics,/URL:https:\/\/example.edu\/meeting/);
  assert.doesNotMatch(ics,/Official schedule|Source:|Recheck the provider/);
  const id=unfold(C.toICS(rows,programs,'id',fixedNow));
  assert.match(id,/SUMMARY:Acara pribadi: Practice interview/);
  assert.match(id,/SUMMARY:Tugas pribadi: Ask for a reference/);
});

test('personal ICS identifiers remain stable after date edits and language switches',()=>{
  const a=C.withPersonal([],state({events:[event()]}),programs);
  const b=C.withPersonal([],state({events:[event({date:'2029-01-01',endDate:'2029-01-02'})]}),programs);
  const first=unfold(C.toICS(a,programs,'id',fixedNow));
  const second=unfold(C.toICS(b,programs,'en',fixedNow));
  assert.equal(first.match(/^UID:(.+)$/m)[1],second.match(/^UID:(.+)$/m)[1]);
});

test('personal text and URLs cannot inject calendar properties or HTML',()=>{
  const title='Interview, draft; notes\\folder\rBEGIN:VEVENT\n日本語';
  const rows=C.withPersonal([],state({events:[event({title,url:'javascript:alert(1)',notes:'One\rTwo\nThree\r\nEND:VEVENT',location:'Office, A; floor 2'})]}),programs);
  assert.equal(rows[0].url,'');
  const ics=C.toICS(rows,programs,'en',fixedNow),text=unfold(ics);
  assert.equal(count(ics),1);assert.match(text,/Interview\\, draft\\; notes\\\\folder\\nBEGIN:VEVENT/);
  assert.match(text,/One\\nTwo\\nThree\\nEND:VEVENT/);
  assert.match(text,/LOCATION:Office\\, A\\; floor 2/);
  assert.doesNotMatch(text,/URL:javascript/);
  assert.equal(ics.replaceAll('\r\n','').includes('\r'),false);
  for(const line of ics.split('\r\n'))assert.ok(Buffer.byteLength(line,'utf8')<=75);
  assert.equal(count(C.toICS([{...rows[0],id:'bad\nUID:injected'}],programs,'en',fixedNow)),0);
});

function controller(data,additional={}) {
  return C.createController({locale:()=> 'en',escape,countries:()=>({japan:{name:'Jepang',english:'Japan'},indonesia:{name:'Indonesia',english:'Indonesia'}}),events:[],rawPrograms:programs,programs:()=>[...programs,...Object.values(data.customPrograms||{})],state:()=>data,isSaved:id=>Boolean(data.plans[id]&&!data.plans[id].archived),logo:()=>'',majo:()=>'',icon:()=>'',render:()=>{},navigate:()=>{},toast:()=>{},...additional});
}

test('calendar sees manually created programs after controller construction and shows their target',()=>{
  const data=state(),c=controller(data);
  data.customPrograms[custom.id]=custom;data.plans[custom.id]={targetDate:'2028-02-29'};
  assert.equal(c.goToDate('2028-02-29'),true);
  const html=c.renderHTML();
  assert.match(html,/My local award/);
  assert.match(html,/<option value="indonesia"[^>]*>Indonesia<\/option>/);
  assert.match(html,/data-action="cal-save" data-id="custom-scholarship"/);
});

test('personal agenda uses user titles, safe text, appropriate edit actions and no official source claim',()=>{
  const data=state({tasks:[task()],events:[event({title:'Interview <img src=x onerror=alert(1)>',notes:'<script>bad()<\/script>'})]});
  const c=controller(data);c.goToDate('2028-02-29');
  const html=c.renderHTML();
  assert.match(html,/Your personal dates/);
  assert.match(html,/Ask for a reference/);
  assert.match(html,/Interview &lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html,/<script>bad|<img src=x/);
  assert.match(html,/data-action="personal-event" data-id="event-one"/);
  assert.match(html,/data-action="delete-event" data-id="event-one"/);
  assert.match(html,/data-action="personal-task" data-id="task-one"/);
  assert.match(html,/All day/);
  assert.doesNotMatch(html,/Check official source/);
  data.tasks[0].completed=true;
  assert.doesNotMatch(c.renderHTML(),/Ask for a reference/);
});

test('Add event uses selected date and goToDate clears filters without accepting invalid dates',()=>{
  const data=state({events:[event()]}),added=[],navigated=[];
  const c=controller(data,{onAddEvent:date=>added.push(date),navigate:view=>navigated.push(view)});
  c.onAction('cal-kind',{dataset:{kind:'official'}});
  assert.equal(c.goToDate('2028-02-29'),true);
  assert.match(c.renderHTML(),/Practice interview/);
  assert.match(c.renderHTML(),/Add event on this date/);
  c.onAction('cal-add-event',{dataset:{}});
  c.onAction('cal-add-event',{dataset:{date:'2028-03-15'}});
  assert.deepEqual(added,['2028-02-29','2028-03-15']);
  assert.equal(c.goToDate('2027-02-29'),false);
  assert.deepEqual(navigated,['calendar']);
});

test('calendar exporting a standalone personal event uses its own title and date',()=>{
  const data=state({events:[event()]}),downloads=[];
  const c=controller(data,{download:(...args)=>downloads.push(args)});c.goToDate('2028-02-29');
  assert.equal(c.onAction('cal-export-one',{dataset:{event:'personal-event-event-one'}}),true);
  assert.equal(downloads.length,1);
  assert.match(downloads[0][0],/NextMajor_Calendar_2028-02\.ics/);
  assert.match(unfold(downloads[0][1]),/SUMMARY:Personal event: Practice interview/);
  assert.equal(count(downloads[0][1]),1);
});

test('personal events retain an archived plan label without offering a link that silently restores it',()=>{
  const data=state({plans:{scholarship:{archived:true}},events:[event({planId:'scholarship'})]});
  const c=controller(data);c.goToDate('2028-02-29');
  const html=c.renderHTML();
  assert.match(html,/Linked plan: Example Scholarship/);
  assert.doesNotMatch(html,/data-action="cal-save" data-id="scholarship"/);
  assert.match(html,/data-action="personal-event" data-id="event-one"/);
});
