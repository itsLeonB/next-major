  // Personal planning UI lives inside the main application closure.
  const L = (id, en) => language() === 'en' ? en : id;
  let taskFilter = 'open';
  let supportAmount = 25000;
  const NEXTMAJOR_SHARE_URL = 'https://nextmajor-journey-v7-84fc.ellion-bless-2935.chatgpt.site/';
  const shareIcon = () => '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4m-6.8 7 6.8 4"/></svg>';
  // Platform marks from Simple Icons (https://github.com/simple-icons/simple-icons).
  const shareLogoPaths = {
    whatsapp: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z',
    telegram: 'M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z',
    x: 'M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z',
    threads: 'M18.263 11.097c-.03-3.486-1.92-5.586-5.111-5.586-2.13 0-3.922.963-4.863 2.499l2.062 1.438c.535-.843 1.272-1.543 2.628-1.543 1.528 0 2.318.85 2.544 2.431a15 15 0 0 0-2.236-.173c-4.125 0-6.068 1.867-6.068 4.336s1.943 3.99 4.804 3.99c3.139 0 5.013-2.115 5.781-4.735.798.361 1.348 1.204 1.348 2.47 0 3.387-3.907 5.232-7.22 5.232-4.885 0-8.077-3.207-8.077-8.424 0-6.392 4.223-10.487 9.9-10.487 3.808 0 5.69 1.671 6.97 3.914l2.108-1.475C21.44 2.078 18.331 0 13.663 0 6.227 0 1.168 5.277 1.168 12.934c0 7 4.953 11.066 10.856 11.066 4.878 0 9.809-2.846 9.809-7.716 0-2.545-1.46-4.231-3.569-5.187m-6.33 4.855c-1.077 0-2.026-.512-2.026-1.453 0-1.483 1.822-1.934 3.606-1.934.678 0 1.34.045 1.927.173-.422 1.927-1.671 3.215-3.508 3.214Z'
  };
  const sharePlatformLogo = name => `<svg class="share-logo share-logo-${name}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${shareLogoPaths[name]}"/></svg>`;
  let deviceSharePending = false;
  function nextmajorShareData() {
    return { title:'NextMajor', text:L('Cari beasiswa dan kampus, lalu siapkan langkahmu bersama NextMajor.','Find scholarships and universities, then plan your next step with NextMajor.'), url:NEXTMAJOR_SHARE_URL };
  }
  function canShareNextmajor(data=nextmajorShareData()) {
    if(typeof navigator.share!=='function')return false;
    try { return typeof navigator.canShare!=='function'||navigator.canShare(data); }
    catch (_) { return false; }
  }
  function shareNextmajorDialog() {
    const data=nextmajorShareData(), text=encodeURIComponent(data.text), url=encodeURIComponent(data.url);
    const destinations=[
      ['whatsapp','WhatsApp',`https://wa.me/?text=${encodeURIComponent(data.text+'\n'+data.url)}`],
      ['telegram','Telegram',`https://t.me/share/url?url=${url}&text=${text}`],
      ['x','X',`https://x.com/intent/tweet?url=${url}&text=${text}`],
      ['threads','Threads',`https://www.threads.com/intent/post?url=${url}&text=${text}`]
    ];
    const links=destinations.map(([name,label,href])=>`<a class="share-destination" href="${esc(href)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(L('Bagikan melalui '+label+' (tab baru)','Share on '+label+' (new tab)'))}">${sharePlatformLogo(name)}<span>${label}</span></a>`).join('');
    const moreLabel = L('Aplikasi lain','More apps');
    const email = `mailto:?subject=${encodeURIComponent(data.title)}&body=${encodeURIComponent(data.text+'\r\n\r\n'+data.url)}`;
    const more = canShareNextmajor(data)
      ? `<button type="button" class="share-destination share-more-button" id="shareDeviceButton" data-action="share-device"${deviceSharePending?' disabled aria-busy="true"':''}>${shareIcon()}${moreLabel}</button>`
      : `<details class="share-more-options"><summary class="share-destination share-more-button">${shareIcon()}${moreLabel}</summary><a class="share-destination" href="${esc(email)}">${icon('mail')}${L('Email','Email')}</a></details>`;
    showDialog('share',L('Bagikan NextMajor','Share NextMajor'),'',`<div class="share-sheet"><div class="share-destinations">${links}</div>${more}<p id="shareDialogStatus" class="share-link-status" role="status" aria-live="polite" aria-atomic="true"></p></div>`);
  }
  async function shareWithDevice() {
    if(deviceSharePending||dialogType!=='share')return;
    const data=nextmajorShareData(), status=$('shareDialogStatus'), button=$('shareDeviceButton');
    const report=message=>{if(dialogType==='share'&&status?.isConnected)status.textContent=message;};
    if(!canShareNextmajor(data)){
      report(L('Pilih salah satu aplikasi di atas.','Choose one of the apps above.'));
      return;
    }
    deviceSharePending=true;
    if(button){button.disabled=true;button.setAttribute('aria-busy','true');}
    report('');
    try {
      // Call from the user's click before awaiting anything, preserving activation.
      await navigator.share(data);
      report(L('Periksa aplikasi pilihanmu untuk menyelesaikan berbagi.','Check your selected app to finish sharing.'));
    } catch(error) {
      report(error?.name==='AbortError'
        ?L('Berbagi dihentikan. Kamu masih bisa memilih aplikasi di atas.','Sharing stopped. You can choose an app above.')
        :L('Berbagi lewat perangkat belum selesai. Pilih salah satu aplikasi di atas.','Device sharing could not finish. Choose an app above.'));
    } finally {
      deviceSharePending=false;
      const activeButton=dialogType==='share'?$('shareDeviceButton'):button;
      if(activeButton?.isConnected){activeButton.disabled=false;activeButton.removeAttribute('aria-busy');}
    }
  }
  function supportScene(amount=supportAmount) {
    if(amount>=50000)return {key:'rendang',icon:'meal',label:L('Nasi rendang','Nasi rendang'),caption:L('Rendang emang beda level.','Rendang hits different.'),alt:L('Majo menikmati nasi rendang','Majo enjoying rice and rendang')};
    if(amount>=25000)return {key:'coffee',icon:'coffee',label:'Coffee Latte',caption:L('Latte dulu, baru gas.','Latte now, lock in later.'),alt:L('Majo menikmati latte','Majo enjoying a latte')};
    return {key:'noodles',icon:'bowl',label:L('Indomie telur','Indomie with egg'),caption:L('Mi instan, mood langsung naik.','Instant noodles. Instant mood boost.'),alt:L('Majo makan mi instan dengan telur ceplok','Majo eating instant noodles with a fried egg')};
  }
  function updateSupportScene() {
    const scene=supportScene(), image=$('supportMajo');
    if(image && ASSETS.majoMeals?.[scene.key] && image.dataset.motionStyle!==scene.key){
      image.src=ASSETS.majoMeals[scene.key];image.alt=scene.alt;image.dataset.motionStyle=scene.key;
      image.classList.remove('is-animated');void image.offsetWidth;image.classList.add('is-animated');
    }
    const title=$('supportSceneTitle'),caption=$('supportSceneCaption');
    if(title && title.textContent!==scene.label)title.textContent=scene.label;
    if(caption && caption.textContent!==scene.caption)caption.textContent=scene.caption;
  }
  async function copyShareLink() {
    const field=$('nextmajorShareLink'),status=$('shareLinkStatus');
    const manual=()=>{
      if(field?.isConnected){field.focus();field.select?.();if(status?.isConnected)status.textContent=L('Tautan dipilih. Salin dengan menu browser atau Ctrl/Cmd+C.','Link selected. Copy from your browser menu or press Ctrl/Cmd+C.');}
      else showDialog('share',L('Bagikan tautan','Share link'),'',`<label for="manualShareLink">${L('Tautan NextMajor','NextMajor link')}</label><input id="manualShareLink" class="input" readonly value="${NEXTMAJOR_SHARE_URL}">`,`<button class="btn secondary" data-action="close">${L('Selesai','Done')}</button>`);
    };
    if(!navigator.clipboard?.writeText){manual();return;}
    try {
      await navigator.clipboard.writeText(NEXTMAJOR_SHARE_URL);
      if(status?.isConnected)status.textContent=L('Tautan disalin. Siap dibagikan ke teman.','Link copied. Ready to share with a friend.');
      toast(L('Tautan NextMajor disalin.','NextMajor link copied.'));
    } catch (_) { manual(); }
  }
  const currency = value => new Intl.NumberFormat('id-ID', {style:'currency', currency:'IDR', maximumFractionDigits:0}).format(value);
  const safeURL = value => { try { const u = new URL(String(value || '')); return ['https:','http:'].includes(u.protocol) && !u.username && !u.password ? u.href : ''; } catch (_) { return ''; } };
  function planOptions(selected='') {
    return `<option value="">${L('Tidak terhubung ke rencana','Not linked to a plan')}</option>` + Object.entries(state.plans).filter(([id,p])=>!p.archived || id===selected).map(([id])=>`<option value="${esc(id)}" ${selected===id?'selected':''}>${esc(program(id)?.name || id)}</option>`).join('');
  }
  function personalSource(item) {
    const url=safeURL(item.url);
    if (!url) return `<div class="info-box"><span>${icon('info')}</span><p>${L('Belum ada tautan sumber. Kamu bisa menambahkannya melalui Ubah informasi.','No source link yet. You can add one using Edit information.')}</p></div>`;
    return `<a class="source-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer"><span>${item.custom?L('Buka tautan yang kamu tambahkan','Open your source link'):t('Periksa persyaratan resmi')}<small>${esc(new URL(url).hostname)} · ${L('Tab baru','New tab')}</small></span>${icon('external')}</a>`;
  }
  function addPlanDialog() {
    const choices = [
      ['compass','view','explore',L('Cari di katalog','Find in the catalog'),L('Jelajahi beasiswa dan kampus yang sudah tersedia.','Explore scholarships and universities already available.')],
      ['plus','personal-program','',L('Tambahkan peluang sendiri','Add your own opportunity'),L('Simpan beasiswa atau kampus yang belum ada di katalog.','Plan for a scholarship or university outside the catalog.')],
      ['check','personal-task','',L('Buat tugas pribadi','Create a personal task'),L('Dari tes bahasa hingga menghubungi pemberi rekomendasi.','From a language test to contacting a referee.')]
    ];
    showDialog('add-plan',L('Mau mulai dari mana?','Where would you like to start?'),L('Rencanamu boleh lebih luas dari katalog kami.','Your plans can go beyond our catalog.'),`<div class="add-options">${choices.map(([ic,action,dest,title,copy])=>`<button class="add-option" data-action="${action}" ${dest?`data-view="${dest}"`:''}><span class="add-option-icon">${icon(ic)}</span><span><strong>${title}</strong><small>${copy}</small></span></button>`).join('')}</div>`,`<button class="btn secondary" data-action="close">${L('Batal','Cancel')}</button>`);
  }
  function personalProgramDialog(id='') {
    const item=id?state.customPrograms[id]:null;
    if(id&&!item)return;
    const plan=item?state.plans[id]:null;
    const body=`<div class="personal-notice">${icon('user')}<p>${L('Ditambahkan olehmu. Peluang ini tersimpan di Rencanaku dan tidak dipublikasikan ke katalog.','Added by you. This opportunity stays in My plans and is not published to the catalog.')}</p></div><form id="personalProgramForm" data-id="${esc(id)}" novalidate>
      <div id="personalProgramError" class="form-error" role="alert" hidden></div>
      <div class="field"><label for="personalProgramName">${L('Nama beasiswa atau kampus','Scholarship or university name')} <span class="required">*</span></label><input class="input" id="personalProgramName" name="name" maxlength="180" required value="${esc(item?.name||'')}" placeholder="${L('Contoh: Beasiswa komunitas kotaku','e.g. My community scholarship')}"></div>
      <div class="field-grid"><div class="field"><label for="personalProgramType">${L('Jenis peluang','Opportunity type')} <span class="required">*</span></label><select class="input select-control" id="personalProgramType" name="type"><option value="scholarship" ${item?.type!=='university'?'selected':''}>${L('Beasiswa','Scholarship')}</option><option value="university" ${item?.type==='university'?'selected':''}>${L('Kampus','University')}</option></select></div><div class="field"><label for="personalProgramProvider">${L('Penyelenggara · opsional','Provider · optional')}</label><input class="input" id="personalProgramProvider" name="provider" maxlength="200" value="${esc(item?.provider||'')}"></div></div>
      <div class="field-grid"><div class="field"><label for="personalProgramCountry">${L('Negara tujuan · opsional','Destination · optional')}</label><select class="input select-control" id="personalProgramCountry" name="country"><option value="international">${L('Belum ditentukan / beberapa negara','Undecided / multiple destinations')}</option>${Object.entries(COUNTRY).filter(([key])=>key!=='international').sort((a,b)=>a[1].name.localeCompare(b[1].name)).map(([key,c])=>`<option value="${key}" ${item?.country===key?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div><div class="field"><label for="personalProgramDegree">${L('Jenjang · opsional','Degree level · optional')}</label><select class="input select-control" id="personalProgramDegree" name="degree"><option value="">${L('Semua / belum ditentukan','All / undecided')}</option>${item?.levels?.length===2?`<option value="${item.levels.join(',')}" selected>${item.levels.map(degreeLabel).join(' / ')}</option>`:''}${['S1','S2','S3'].map(level=>`<option value="${level}" ${item?.levels?.length===1&&item.levels[0]===level?'selected':''}>${degreeLabel(level)}</option>`).join('')}</select></div></div>
      <div class="field"><label for="personalProgramURL">${L('Tautan sumber · opsional','Source link · optional')}</label><input class="input" id="personalProgramURL" name="url" type="url" inputmode="url" maxlength="2000" placeholder="https://" value="${esc(item?.url||'')}"><small>${L('Gunakan tautan pengumuman atau situs penyelenggara.','Use the announcement or provider website.')}</small></div>
      <div class="field"><label for="personalProgramTarget">${L('Target persiapan pribadi · opsional','Personal preparation target · optional')}</label><input class="input" id="personalProgramTarget" name="targetDate" type="date" min="1900-01-01" max="2200-12-31" value="${esc(plan?.targetDate||'')}"><small>${L('Targetmu muncul di Kalender. Tanggal ini bukan tenggat resmi terverifikasi.','Your target appears in Calendar. This is not a verified official deadline.')}</small></div>
      <div class="field"><label for="personalProgramNotes">${L('Catatan · opsional','Notes · optional')}</label><textarea class="input" id="personalProgramNotes" name="notes" maxlength="5000" rows="3">${esc(plan?.notes||'')}</textarea></div></form>`;
    showDialog('personal-program',item?L('Ubah peluangmu','Edit your opportunity'):L('Tambahkan peluang sendiri','Add your own opportunity'),L('Cukup nama dan jenisnya. Detail lain bisa menyusul.','A name and type are enough. Add other details when you know them.'),body,`<button class="btn secondary" data-action="${item?(plan?.archived?'detail':'plan'):'close'}" ${item?`data-id="${esc(id)}"`:''}>${L('Batal','Cancel')}</button><button class="btn primary" type="submit" form="personalProgramForm">${L('Simpan rencana','Save plan')}</button>`);
  }
  function personalDetailDialog(item) {
    const plan=state.plans[item.id];
    const body=`<div class="detail-brand">${logo(item)}<div><span class="tag personal-tag">${L('Ditambahkan olehmu','Added by you')}</span><p>${esc(item.provider||L('Peluang pribadi','Personal opportunity'))}</p></div></div><div class="detail-facts"><div class="fact"><small>${L('Jenis','Type')}</small><strong>${item.type==='university'?L('Kampus','University'):L('Beasiswa','Scholarship')}</strong></div><div class="fact"><small>${L('Negara','Destination')}</small><strong>${esc(COUNTRY[item.country]?.name||item.country)}</strong></div></div><section class="detail-section"><h3>${L('Sumber yang kamu tambahkan','Your source')}</h3>${personalSource(item)}</section>${plan?.notes?`<section class="detail-section"><h3>${L('Catatan','Notes')}</h3><p class="preserve-lines">${esc(plan.notes)}</p></section>`:''}`;
    showDialog('detail',item.name,L('Informasi pribadi, belum ditinjau oleh NextMajor.','Personal information, not reviewed by NextMajor.'),body,`<button class="btn secondary" data-action="personal-program" data-id="${esc(item.id)}">${L('Ubah informasi','Edit information')}</button><button class="btn primary" data-action="${plan?.archived?'restore':'plan'}" data-id="${esc(item.id)}">${plan?.archived?L('Pulihkan rencana','Restore plan'):L('Buka rencana','Open plan')}</button>`);
  }
  function taskRows(tasks) {
    return tasks.map(task=>`<div class="personal-task-row ${task.completed?'completed':''}"><label class="personal-task-check"><input type="checkbox" data-personal-check="${esc(task.id)}" ${task.completed?'checked':''} aria-label="${esc(L('Selesaikan tugas: ','Complete task: ')+task.title)}"><span><strong>${esc(task.title)}</strong><small class="${task.dueDate&&!task.completed&&task.dueDate<NM.localToday()?'overdue':''}">${task.completed?L('Selesai','Completed'):task.dueDate?fmtDate(task.dueDate):L('Tanpa tanggal','No date')}${task.planId?' · '+esc(program(task.planId)?.name||''):''}</small></span></label><div class="personal-task-actions"><button class="text-link" data-action="personal-task" data-id="${esc(task.id)}" aria-label="${esc(L('Ubah tugas: ','Edit task: ')+task.title)}">${L('Ubah','Edit')}</button><button class="icon-button delete-small" data-action="delete-task" data-id="${esc(task.id)}" aria-label="${esc(L('Hapus tugas: ','Delete task: ')+task.title)}">${icon('close')}</button></div></div>`).join('');
  }
  function personalTasksHTML(planId='') {
    const all=state.tasks.filter(x=>!planId||x.planId===planId);
    const list=all.filter(x=>planId||taskFilter==='all'||(taskFilter==='done'?x.completed:!x.completed)).sort((a,b)=>Number(a.completed)-Number(b.completed)||(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));
    const done=all.filter(x=>x.completed).length;
    return `<section class="personal-tasks ${planId?'in-plan':'card'}" id="${planId?'linkedTasks':'personalTasks'}"><div class="section-heading"><div><h2>${L('Tugas pribadiku','My personal tasks')} <span class="count-pill">${all.length}</span></h2><p>${L('Tugas bertanggal ikut muncul di Kalender.','Dated tasks also appear in Calendar.')}</p></div><button class="btn primary" data-action="personal-task" ${planId?`data-plan-id="${esc(planId)}"`:''}>${icon('plus')}${L('Tambah tugas','Add task')}</button></div>${planId?'':`<div class="task-filter-row"><div class="segmented task-segments" role="group" aria-label="${L('Status tugas','Task status')}">${[['open',L('Belum selesai','To do')],['done',L('Selesai','Completed')],['all',L('Semua','All')]].map(([key,label])=>`<button class="segment ${taskFilter===key?'active':''}" data-action="task-filter" data-filter="${key}" aria-pressed="${taskFilter===key}">${label}</button>`).join('')}</div><span>${done}/${all.length} ${L('selesai','completed')}</span></div>`}<div class="personal-task-list">${list.length?taskRows(list):`<div class="task-empty"><span>${icon('check')}</span><div><strong>${taskFilter==='done'&&!planId?L('Belum ada tugas selesai.','No completed tasks yet.'):L('Satu tugas kecil untuk langkah berikutnya.','One small task for your next step.')}</strong><p>${L('Contoh: pesan tes bahasa, minta rekomendasi, atau riset biaya hidup.','Try booking a language test, asking for a reference, or researching living costs.')}</p></div></div>`}</div><p class="small-note task-footnote">${L('Tugas pribadi melengkapi checklist persiapan dan tidak mengubah XP.','Personal tasks complement your preparation checklist and do not change XP.')}</p></section>`;
  }
  function personalTaskDialog(id='',planId='') {
    const task=id?state.tasks.find(x=>x.id===id):null;if(id&&!task)return;
    const body=`<form id="personalTaskForm" data-id="${esc(id)}" data-return-plan="${esc(planId)}" novalidate><div class="form-error" id="personalTaskError" role="alert" hidden></div><div class="field"><label for="personalTaskTitle">${L('Nama tugas','Task title')} <span class="required">*</span></label><input class="input" id="personalTaskTitle" name="title" required maxlength="180" value="${esc(task?.title||'')}" placeholder="${L('Contoh: pesan tes IELTS','e.g. Book my IELTS test')}"></div><div class="field"><label for="personalTaskDate">${L('Tanggal target · opsional','Due date · optional')}</label><input class="input" id="personalTaskDate" name="dueDate" type="date" min="1900-01-01" max="2200-12-31" value="${esc(task?.dueDate||'')}"><small>${L('Tugas yang belum selesai akan muncul di Kalender pada tanggal ini.','Incomplete tasks appear in Calendar on this date.')}</small></div><div class="field"><label for="personalTaskPlan">${L('Hubungkan ke rencana · opsional','Link to a plan · optional')}</label><select class="input select-control" id="personalTaskPlan" name="planId">${planOptions(task?.planId||planId)}</select></div><div class="field"><label for="personalTaskNotes">${L('Catatan · opsional','Notes · optional')}</label><textarea class="input" id="personalTaskNotes" name="notes" maxlength="2000" rows="3">${esc(task?.notes||'')}</textarea></div>${task?`<label class="inline-check"><input type="checkbox" name="completed" ${task.completed?'checked':''}>${L('Tugas ini sudah selesai','This task is complete')}</label>`:''}</form>`;
    showDialog('personal-task',task?L('Ubah tugas','Edit task'):L('Tambah tugas pribadi','Add a personal task'),L('Tidak harus terkait dengan beasiswa tertentu.','It does not have to belong to a particular scholarship.'),body,`<button class="btn secondary" data-action="${planId?'plan':'close'}" ${planId?`data-id="${esc(planId)}"`:''}>${L('Batal','Cancel')}</button><button class="btn primary" type="submit" form="personalTaskForm">${L('Simpan tugas','Save task')}</button>`);
  }
  function personalEventDialog(id='',date='') {
    const event=id?state.events.find(x=>x.id===id):null;if(id&&!event)return;
    const body=`<div class="personal-notice">${icon('calendar')}<p>${L('Acara pribadi · sepanjang hari. Acara ini tidak dianggap sebagai jadwal resmi beasiswa.','Personal event · all day. This is not treated as an official scholarship schedule.')}</p></div><form id="personalEventForm" data-id="${esc(id)}" novalidate><div class="form-error" id="personalEventError" role="alert" hidden></div><div class="field"><label for="personalEventTitle">${L('Nama acara','Event title')} <span class="required">*</span></label><input class="input" id="personalEventTitle" name="title" required maxlength="180" value="${esc(event?.title||'')}" placeholder="${L('Contoh: pameran pendidikan','e.g. University open day')}"></div><div class="field-grid"><div class="field"><label for="personalEventDate">${L('Tanggal mulai','Start date')} <span class="required">*</span></label><input class="input" id="personalEventDate" name="date" type="date" min="1900-01-01" max="2200-12-31" required value="${esc(event?.date||date||NM.localToday())}"></div><div class="field"><label for="personalEventEnd">${L('Tanggal selesai · opsional','End date · optional')}</label><input class="input" id="personalEventEnd" name="endDate" type="date" min="1900-01-01" max="2200-12-31" value="${esc(event?.endDate&&event.endDate!==event.date?event.endDate:'')}"><small>${L('Kosongkan untuk acara satu hari.','Leave empty for a one-day event.')}</small></div></div><div class="field"><label for="personalEventPlan">${L('Hubungkan ke rencana · opsional','Link to a plan · optional')}</label><select class="input select-control" id="personalEventPlan" name="planId">${planOptions(event?.planId||'')}</select></div><div class="field"><label for="personalEventLocation">${L('Lokasi · opsional','Location · optional')}</label><input class="input" id="personalEventLocation" name="location" maxlength="200" value="${esc(event?.location||'')}" placeholder="${L('Online atau nama tempat','Online or a venue name')}"></div><div class="field"><label for="personalEventURL">${L('Tautan acara · opsional','Event link · optional')}</label><input class="input" id="personalEventURL" name="url" type="url" inputmode="url" maxlength="2000" value="${esc(event?.url||'')}" placeholder="https://"></div><div class="field"><label for="personalEventNotes">${L('Catatan · opsional','Notes · optional')}</label><textarea class="input" id="personalEventNotes" name="notes" maxlength="2000" rows="3">${esc(event?.notes||'')}</textarea></div><p class="small-note">${L('Simpan acara, lalu unduh .ics untuk menambahkannya ke aplikasi kalendermu. NextMajor belum mengirim pengingat otomatis.','Save the event, then download an ICS file to add it to your calendar app. NextMajor does not send automatic reminders.')}</p></form>`;
    showDialog('personal-event',event?L('Ubah acara pribadi','Edit personal event'):L('Tambah acara pribadi','Add a personal event'),L('Beri ruang untuk hal penting dalam perjalananmu.','Make room for what matters in your journey.'),body,`<button class="btn secondary" data-action="close">${L('Batal','Cancel')}</button><button class="btn primary" type="submit" form="personalEventForm">${L('Simpan acara','Save event')}</button>`);
  }
  function removePersonalDialog(kind,id) {
    const item=(kind==='task'?state.tasks:state.events).find(x=>x.id===id);if(!item)return;
    showDialog('delete-personal',kind==='task'?L('Hapus tugas ini?','Delete this task?'):L('Hapus acara ini?','Delete this event?'),item.title,`<p>${L('Hanya item pribadi ini yang dihapus. Rencana dan progres lainnya tetap tersimpan.','Only this personal item will be removed. Your other plans and progress stay saved.')}</p>`,`<button class="btn secondary" data-action="close">${L('Batal','Cancel')}</button><button class="btn danger" data-action="confirm-personal-delete" data-kind="${kind}" data-id="${esc(id)}">${L('Hapus','Delete')}</button>`);
  }
  function supportHTML() {
    const config=typeof SUPPORT_CONFIG==='object'?SUPPORT_CONFIG:{};
    const ready=typeof config.qrisImage==='string'&&/^data:image\/(png|jpeg|webp);base64,/.test(config.qrisImage)&&!!config.recipientName;
    const scene=supportScene();
    const illustration=ASSETS.majoMeals?.[scene.key]||ASSETS.majo?.support;
    return `<div class="coffee-layout">
      <section class="coffee-counter" aria-labelledby="coffeeTitle">
        <div class="coffee-banner">
          <div class="coffee-intro">
            <h1 id="coffeeTitle">${L('Traktir <em>Majo.</em>','A little treat for <em>Majo.</em>')}</h1>
            <p class="coffee-description">${L('Bantu kami memperbarui informasi beasiswa dan mempermudah persiapan studimu.','Help us keep scholarship information up to date and make study planning easier.')}</p>
            <div class="coffee-note" aria-live="polite"><strong id="supportSceneTitle">${scene.label}</strong><p id="supportSceneCaption">${scene.caption}</p></div>
          </div>
          <div class="coffee-scene">${illustration?`<img id="supportMajo" class="coffee-majo majo-animated is-animated" data-motion-style="${scene.key}" src="${illustration}" alt="${scene.alt}" width="180" height="180" fetchpriority="high">`:majo('wave','coffee')}</div>
        </div>
        <div class="coffee-choices"><h2>${L('Pilih traktiranmu','Choose your treat')}</h2><div class="coffee-options" role="group" aria-label="${L('Pilihan nominal','Suggested amounts')}">${[15000,25000,50000].map(value=>{const option=supportScene(value);return `<button class="support-tier ${supportAmount===value?'selected':''}" data-action="support-amount" data-amount="${value}" aria-pressed="${supportAmount===value}">${icon(option.icon)}<span><strong>${currency(value)}</strong><small>${option.label}</small></span></button>`;}).join('')}</div>
          <div class="field"><label for="supportCustomAmount">${L('Atau nominal pilihanmu','Or choose your amount')}</label><div class="currency-input"><span>Rp</span><input class="input" id="supportCustomAmount" type="number" inputmode="numeric" min="1000" max="10000000" step="1" value="${supportAmount}" aria-describedby="supportAmountHint supportAmountFeedback"></div><small id="supportAmountHint">Rp1.000–Rp10.000.000. ${ready?L('Masukkan nominal ini kembali di aplikasi pembayaranmu.','Enter this amount again in your payment app.'):L('Ubah nominal untuk mencoba pratinjau. Tidak ada uang yang dikirim.','Change the amount to try the preview. No money is sent.')}</small><small id="supportAmountFeedback" role="status" hidden></small></div>
        </div>
      </section>
      <aside class="coffee-ticket" aria-labelledby="qrisPreviewTitle"><div class="coffee-ticket-head"><h2 id="qrisPreviewTitle">${ready?'QRIS NextMajor':L('Pratinjau QRIS','QRIS preview')}</h2>${ready?icon('coffee'):'<span class="demo-stamp">DEMO</span>'}</div><div class="support-total"><span>${ready?L('Traktiranmu','Your contribution'):L('Nominal contoh','Example amount')}</span><strong id="supportAmountLabel" aria-live="polite">${currency(supportAmount)}</strong></div>
        ${ready?`<div class="qris-ready"><img class="qris-image" src="${config.qrisImage}" alt="${esc('QRIS · '+config.recipientName)}" width="300" height="300"><strong>${esc(config.recipientName)}</strong>${config.providerName?`<p>${esc(config.providerName)}</p>`:''}<a class="btn primary full" href="${config.qrisImage}" download="NextMajor_QRIS.png">${icon('download')}${L('Simpan gambar QRIS','Save QRIS image')}</a><p>${L('Pindai kode, periksa nama penerima, lalu masukkan nominal di aplikasi pembayaranmu.','Scan the code, check the recipient name, and enter the amount in your payment app.')}</p></div>`:`<div class="qr-preview">${ASSETS.qrisDemo?`<img class="qris-demo-image" src="${ASSETS.qrisDemo}" alt="${L('Contoh QRIS NextMajor. DEMO, bukan kode pembayaran.','NextMajor QRIS example. DEMO, not a payment code.')}" width="360" height="420">`:''}<p><strong>${L('Contoh tampilan. Bukan untuk pembayaran.','Design preview. Not for payment.')}</strong><br>${L('Kode ini hanya berisi pesan demo. QRIS resmi belum dihubungkan.','This code contains only a demo message. An issued QRIS is not connected yet.')}</p><button class="btn secondary" data-action="support-demo">${icon('info')}${L('Tentang QR demo ini','About this demo QR')}</button></div>`}
        <p class="coffee-fineprint">${L('Sukarela. Semua fitur dan XP tetap sama, dengan atau tanpa traktiran.','Optional. Every feature and XP reward stays the same, with or without a contribution.')}${ready?'<br>'+L('Status pembayaran mengikuti aplikasi bank atau dompet digitalmu. NextMajor belum mengonfirmasi pembayaran secara otomatis.','Check payment status in your bank or wallet app. NextMajor does not automatically confirm payments.'):''}</p>
      </aside>
    </div>
    <div class="support-work">
      <section class="support-impact" aria-labelledby="supportImpactTitle">
        <h2 id="supportImpactTitle">${L('Yang kamu bantu','What your support helps with')}</h2>
        <ul>
          <li><span class="support-impact-icon">${icon('search')}</span><div><h3>${L('Riset beasiswa','Scholarship research')}</h3><p>${L('Memeriksa sumber dan pembaruan beasiswa.','Checking scholarship sources and updates.')}</p></div></li>
          <li><span class="support-impact-icon">${icon('calendar')}</span><div><h3>${L('Alat perencanaan studi','Study planning tools')}</h3><p>${L('Merawat kalender, checklist, dan rencana studi.','Maintaining the calendar, checklists, and study plans.')}</p></div></li>
          <li><span class="support-impact-icon">${icon('settings')}</span><div><h3>${L('Pemeliharaan situs','Site maintenance')}</h3><p>${L('Menjaga NextMajor tetap mudah digunakan di ponsel dan komputer.','Keeping NextMajor easy to use on phones and computers.')}</p></div></li>
        </ul>
      </section>
      <section class="support-share" aria-labelledby="supportShareTitle">
        <div class="support-share-intro"><h2 id="supportShareTitle">${L('Ajak temanmu.','There’s room for a friend.')}</h2><p>${L('Bagikan tempat untuk mencari peluang dan menyusun rencana.','Share a place to find opportunities and make a plan.')}</p></div>
        <div class="support-share-controls">
          <input id="nextmajorShareLink" class="input" type="url" readonly value="${NEXTMAJOR_SHARE_URL}" aria-label="${L('Tautan NextMajor','NextMajor link')}" aria-describedby="shareLinkStatus">
          <div class="share-actions"><button class="btn primary" data-action="open-share" aria-haspopup="dialog">${shareIcon()}${L('Bagikan','Share')}</button><button class="btn secondary" data-action="share-nextmajor">${icon('copy')}${L('Salin tautan','Copy link')}</button></div>
          <p class="share-link-status" id="shareLinkStatus" role="status" aria-live="polite"></p>
        </div>
      </section>
    </div>${footerHTML()}`;
  }
  function personalAction(action,button) {
    const id=button.dataset.id||'';
    if(action==='add-plan')addPlanDialog();
    else if(action==='personal-program')personalProgramDialog(id);
    else if(action==='personal-task')personalTaskDialog(id,button.dataset.planId||(dialogType==='plan'?currentPlan:''));
    else if(action==='personal-event')personalEventDialog(id,button.dataset.date||'');
    else if(action==='delete-task'||action==='delete-event')removePersonalDialog(action==='delete-task'?'task':'event',id);
    else if(action==='confirm-personal-delete'){
      const removed=button.dataset.kind==='task'?NM.deleteTask(state,id):NM.deleteEvent(state,id);
      if(removed){save();closeDialog();render();toast(L('Item pribadi dihapus.','Personal item deleted.'));}
    }
    else if(action==='task-filter'){taskFilter=button.dataset.filter;const top=window.scrollY;render();window.scrollTo({top,behavior:'instant'});document.querySelector(`[data-action="task-filter"][data-filter="${taskFilter}"]`)?.focus({preventScroll:true});}
    else if(action==='support-amount'){supportAmount=Number(button.dataset.amount);render();document.querySelector(`[data-action="support-amount"][data-amount="${supportAmount}"]`)?.focus({preventScroll:true});}
    else if(action==='support-demo')showDialog('support-demo',L('QR demo, tanpa transaksi','Demo QR, no transaction'),L('Pratinjau untuk desain Traktir.','A preview of the Traktir design.'),`<div class="info-box orange">${icon('info')}<p>${L('Kode ini berisi teks “NEXTMAJOR DEMO - NO PAYMENT”. Tidak ada rekening penerima, instruksi pembayaran, atau nominal transaksi di dalamnya.','This code contains the text “NEXTMAJOR DEMO - NO PAYMENT”. It has no recipient account, payment instruction, or transaction amount.')}</p></div><p class="small-note" style="margin-top:16px">${L('Nominal pilihanmu hanya mengubah pratinjau halaman. QRIS resmi akan ditampilkan setelah pemilik menambahkan kode dari penyedia pembayaran.','The amount you choose only changes this page’s preview. An issued QRIS will appear once the owner adds a code from a payment provider.')}</p>`,`<button class="btn primary" data-action="close">${L('Mengerti','Got it')}</button>`);
    else if(action==='share-nextmajor')copyShareLink();
    else if(action==='open-share')shareNextmajorDialog();
    else if(action==='share-device')shareWithDevice();
    else return false;
    return true;
  }
  function personalInput(input) {
    if(input.id!=='supportCustomAmount')return false;
    const amount=Number(input.value);supportAmount=Number.isFinite(amount)?Math.max(0,Math.min(10000000,Math.floor(amount))):0;
    $('supportAmountLabel').textContent=currency(supportAmount);
    document.querySelectorAll('.support-tier').forEach(el=>{const selected=Number(el.dataset.amount)===supportAmount;el.classList.toggle('selected',selected);el.setAttribute('aria-pressed',String(selected));});
    updateSupportScene();
    return true;
  }
  function personalChange(input) {
    if(input.id==='supportCustomAmount'){
      const amount=Number(input.value);supportAmount=Math.max(1000,Math.min(10000000,Math.floor(Number.isFinite(amount)?amount:25000)));
      const corrected=!Number.isFinite(amount)||amount!==supportAmount;
      input.value=String(supportAmount);personalInput(input);
      const feedback=$('supportAmountFeedback');if(feedback){feedback.hidden=!corrected;feedback.textContent=corrected?L(`Nominal disesuaikan menjadi ${currency(supportAmount)}. Pilih antara Rp1.000 dan Rp10.000.000.`,`Amount adjusted to ${currency(supportAmount)}. Choose between Rp1.000 and Rp10.000.000.`):'';}
      return true;
    }
    if(!input.dataset.personalCheck)return false;
    const id=input.dataset.personalCheck,task=state.tasks.find(x=>x.id===id);if(!task)return true;
    NM.upsertTask(state,{...task,completed:input.checked},id);save();
    const inPlan=$('modal').open&&dialogType==='plan'?currentPlan:'';
    render();if(inPlan)planDialog(inPlan);
    const scope=inPlan?$('modal'):document;
    const nextFocus=scope.querySelector(`[data-personal-check="${id}"]`)||scope.querySelector(`[data-action="task-filter"][data-filter="${taskFilter}"]`)||scope.querySelector('[data-action="personal-task"]');
    nextFocus?.focus({preventScroll:true});
    announce(input.checked?L('Tugas selesai.','Task complete.'):L('Tugas dibuka kembali.','Task reopened.'));
    return true;
  }
  function handlePersonalSubmit(event) {
    const form=event.target;
    if(!['personalProgramForm','personalTaskForm','personalEventForm'].includes(form.id))return false;
    event.preventDefault();const data=Object.fromEntries(new FormData(form));const id=form.dataset.id||undefined;
    const report=(errorId,text,focus)=>{setFormError(errorId,text,focus);return true;};
    form.querySelectorAll('[aria-invalid]').forEach(el=>el.removeAttribute('aria-invalid'));
    if(form.id==='personalProgramForm'){
      if(!data.name.trim())return report('personalProgramError',L('Tulis nama peluang terlebih dahulu.','Enter an opportunity name.'),'personalProgramName');
      if(data.url&&!safeURL(data.url))return report('personalProgramError',L('Gunakan tautan http:// atau https:// yang valid.','Use a valid http:// or https:// link.'),'personalProgramURL');
      if(data.targetDate&&!NM.isValidDate(data.targetDate))return report('personalProgramError',L('Pilih tanggal target yang valid.','Choose a valid target date.'),'personalProgramTarget');
      const record=NM.upsertCustomProgram(state,{name:data.name,type:data.type,provider:data.provider,country:data.country,levels:data.degree?data.degree.split(','):['S1','S2','S3'],url:data.url?safeURL(data.url):''},id);
      if(!record)return report('personalProgramError',L('Rencana belum bisa disimpan. Periksa isian atau batas 200 peluang pribadi.','Unable to save. Check the fields or the limit of 200 personal opportunities.'),'personalProgramName');
      state.plans[record.id].targetDate=data.targetDate;state.plans[record.id].notes=data.notes.slice(0,5000);save();navigate('plans',{planFilter:'all'});if(state.plans[record.id].archived)personalDetailDialog(record);else planDialog(record.id);toast(L('Peluang pribadimu tersimpan.','Your personal opportunity is saved.'));
    }else if(form.id==='personalTaskForm'){
      if(!data.title.trim())return report('personalTaskError',L('Tulis nama tugas terlebih dahulu.','Enter a task title.'),'personalTaskTitle');
      if(data.dueDate&&!NM.isValidDate(data.dueDate))return report('personalTaskError',L('Pilih tanggal yang valid.','Choose a valid date.'),'personalTaskDate');
      const record=NM.upsertTask(state,{...data,completed:data.completed==='on'},id);
      if(!record)return report('personalTaskError',L('Tugas belum bisa disimpan. Periksa isian atau batas 500 tugas.','Unable to save. Check the fields or the limit of 500 tasks.'),'personalTaskTitle');
      save();const returnPlan=form.dataset.returnPlan;closeDialog();taskFilter=record.completed?'done':'open';
      if(returnPlan){render();planDialog(returnPlan);}else if(view==='calendar'){if(record.dueDate&&!record.completed)calendarController.goToDate(record.dueDate);else render();}else{navigate('plans');$('personalTasks')?.scrollIntoView({block:'start',behavior:'instant'});}
      toast(L('Tugas tersimpan.','Task saved.'));
    }else{
      if(!data.title.trim())return report('personalEventError',L('Tulis nama acara terlebih dahulu.','Enter an event title.'),'personalEventTitle');
      if(!NM.isValidDate(data.date))return report('personalEventError',L('Pilih tanggal mulai yang valid.','Choose a valid start date.'),'personalEventDate');
      if(data.endDate&&(!NM.isValidDate(data.endDate)||data.endDate<data.date))return report('personalEventError',L('Tanggal selesai harus sama atau setelah tanggal mulai.','The end date must be on or after the start date.'),'personalEventEnd');
      if(data.url&&!safeURL(data.url))return report('personalEventError',L('Gunakan tautan http:// atau https:// yang valid.','Use a valid http:// or https:// link.'),'personalEventURL');
      const record=NM.upsertEvent(state,{...data,url:data.url?safeURL(data.url):'',allDay:true},id);
      if(!record)return report('personalEventError',L('Acara belum bisa disimpan. Periksa isian atau batas 500 acara.','Unable to save. Check the fields or the limit of 500 events.'),'personalEventTitle');
      save();closeDialog();calendarController.goToDate(record.date);toast(L('Acara pribadimu tersimpan di Kalender.','Your personal event is saved in Calendar.'));
    }
    return true;
  }
