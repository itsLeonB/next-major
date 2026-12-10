const {test}=require('node:test');
test('bilingual rendering translates every feature while preserving canonical and user content',()=>{
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ROOT=require('node:path').resolve(__dirname,'..');
const I=require(ROOT+'/src/i18n.js');
const t=I.createTranslator('en');
assert.equal(t('Perjalananku'),'My journey');
assert.equal(t('Selamat datang, Raka.'),'Welcome, Raka.');
assert.equal(t('{count} peluang',{count:151}),'151 opportunities');
assert.equal(t('Tambah peluang'),'Add opportunity');
assert.equal(t('12 peluang'),'12 opportunities');
assert.equal(t('__NM_SLOT_0__ peluang'),'__NM_SLOT_0__ opportunities');
assert.equal(t('Pilihan baru peluang'),'Pilihan baru peluang');
assert.equal(t('__NM_SLOT_0__Tambah peluang'),'__NM_SLOT_0__Tambah peluang');
assert.equal(t('Harvard: 2 dari 5 langkah persiapan selesai. Pilih satu tugas berikutnya.'),'Harvard: 2 of 5 preparation steps complete. Choose your next task.');
const h=(s,...v)=>I.template('en',s,v);
assert.equal(h`<textarea>${'Jepang'}</textarea>`,'<textarea>Jepang</textarea>');
assert.equal(h`<input value="${'Jepang'}" placeholder="Pilih bidang">`,'<input value="Jepang" placeholder="Choose a field">');
assert.equal(h`<strong>${12} peluang</strong>`,'<strong>12 opportunities</strong>');
assert.equal(h`<button>${'<svg aria-hidden="true"></svg>'}Tambah peluang</button>`,'<button><svg aria-hidden="true"></svg>Add opportunity</button>');
assert.equal(h`<p>Selamat datang, ${'Jepang'}.</p>`,'<p>Welcome, Jepang.</p>');
assert.equal(h`<button aria-label="Bandingkan ${'MEXT'}">Bandingkan</button>`,'<button aria-label="Compare MEXT">Compare</button>');
assert.match(t(I.essay.id),/^STUDY ESSAY OUTLINE/);
const nodes={};
const el=id=>nodes[id]||(nodes[id]={innerHTML:'',textContent:'',dataset:{},open:false,classList:{toggle(){},add(){}},focus(){},setAttribute(){},removeAttribute(){},showModal(){this.open=true},querySelector(){return null},getBoundingClientRect(){return {left:0,top:0,right:1,bottom:1}}});
const NM=require(ROOT+'/src/model.js');
let programs=JSON.parse(fs.readFileSync(ROOT+'/assets/programs.json'));

const countries=JSON.parse(fs.readFileSync(ROOT+'/assets/countries.json'));
const sandbox={NM,NMCalendar:require(ROOT+'/src/calendar.js'),NMI18N:I,PROGRAMS:programs,COUNTRY_DATA:countries,ASSETS:{countries:{japan:'x',global:'x',indonesia:'x'},logos:{}},localStorage:{getItem(){return null}},location:{hash:''},document:{getElementById:el,querySelectorAll(){return []},querySelector(){return null},body:{style:{}},documentElement:{}},window:{},Intl,Date,Set,Map,Proxy,URL,console,TextEncoder,setTimeout(){},clearTimeout(){},matchMedia(){return {matches:false}},majoSVG(pose){return '<svg><title>Majo membaca buku</title></svg>'}};
sandbox.globalThis=sandbox;
let source=fs.readFileSync(ROOT+'/src/app.js','utf8');
source=source.replace('/*PERSONAL_UI*/',fs.readFileSync(ROOT+'/src/personal-ui.js','utf8'));
source=source.slice(0,source.indexOf('  const calendarController='));
source+='\n globalThis.TEST={state,filters,comparing,homeHTML,exploreHTML,plansHTML,profileDialog,detailDialog,compareDialog,planDialog,submissionDialog,passportDialog,countriesDialog,helpDialog,mascotGallery,settingsDialog,templateDialog,archiveDialog,planSummary,program,filteredPrograms};})();';
vm.runInNewContext(source,sandbox);
const a=sandbox.TEST;a.state.settings.language='en';a.state.profile={name:'Jepang',degree:'S2',field:'Teknologi & data',countries:['japan']};
NM.savePlan(a.state,programs[0].id);a.state.plans[programs[0].id].notes='Jepang <b>personal notes</b>';
const outputs={home:a.homeHTML(),explore:a.exploreHTML(),plans:a.plansHTML()};
for(const name of ['profileDialog','detailDialog','compareDialog','planDialog','submissionDialog','passportDialog','countriesDialog','helpDialog','mascotGallery','settingsDialog','templateDialog','archiveDialog']){
 a.comparing.add(programs[0].id);a.comparing.add(programs[1].id);
 a[name](programs[0].id);outputs[name]=el('modal').innerHTML;
}
outputs.planSummary=a.planSummary(programs[0].id);
assert.match(outputs.home,/Welcome, Jepang\./);
assert.match(outputs.plans,/Add plan<\/button>/);
assert.match(outputs.plans,/Add task<\/button>/);
assert.doesNotMatch(outputs.plans,/Tambah opportunities/);
assert.match(outputs.explore,/Degree level Master’s/);
assert.doesNotMatch(outputs.explore,/Degree level S[123]/);
assert.match(outputs.profileDialog,/Technology &amp; data/);
assert.match(outputs.profileDialog,/value="Teknologi &amp; data"/);
assert.match(outputs.planDialog,/Jepang &lt;b&gt;personal notes&lt;\/b&gt;/);
assert.match(outputs.planSummary,/Jepang <b>personal notes<\/b>/);
assert.match(outputs.templateDialog,/STUDY ESSAY OUTLINE/);
assert.match(outputs.planSummary,/NEXTMAJOR · STUDY PLAN/);
assert.equal(a.filteredPrograms().length,programs.length);



});
