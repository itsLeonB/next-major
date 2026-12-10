  /* Account access uses the site's ChatGPT sign-in. This module never creates
     a session or stores credentials. Study profiles remain browser-local.
     Design: V6 red-orange, ink blue and white; Energy 2, Rhythm 2, Motion 2. */
  const ACCOUNT_SITE_ORIGIN = 'https://nextmajor-journey-v7-84fc.ellion-bless-2935.chatgpt.site';
  let accountProfileDraft = null;
  let accountDraftSource = null;

  function accountL(id, en) { return language() === 'en' ? en : id; }

  function accountProviderLink(action = 'signin') {
    const hosted = location.protocol === 'https:' && location.origin === ACCOUNT_SITE_ORIGIN;
    const signout = action === 'signout';
    const returnTo = signout ? '/#home' : '/#profile';
    return {
      hosted,
      href: (hosted ? '' : ACCOUNT_SITE_ORIGIN) + (signout ? '/signout-with-chatgpt' : '/signin-with-chatgpt') + '?return_to=' + encodeURIComponent(returnTo),
      attributes: hosted ? 'target="_top"' : 'target="_blank" rel="noopener noreferrer"'
    };
  }

  function accountRouteLink(where, label, className = 'btn secondary') {
    return `<a href="#${where}" data-action="view" data-view="${where}" class="${className}">${esc(label)}</a>`;
  }

  function accountHTML(mode = 'profile') {
    if (mode === 'profile') return accountProfileHTML();
    if (mode === 'settings') return accountSettingsHTML();
    accountProfileDraft = null;
    accountDraftSource = null;
    const signup = mode === 'signup';
    const provider = accountProviderLink();
    const title = signup ? accountL('Buat akun', 'Create an account') : accountL('Masuk ke NextMajor', 'Sign in to NextMajor');
    const description = signup
      ? accountL('Pilih cara memulai perjalanan studimu.', 'Choose how to start your study journey.')
      : accountL('Lanjutkan menyiapkan langkah studimu.', 'Continue preparing your next study step.');
    const providerLabel = provider.hosted
      ? accountL('Lanjutkan dengan ChatGPT', 'Continue with ChatGPT')
      : accountL('Buka NextMajor untuk masuk', 'Open NextMajor to sign in');
    return `${pageHeaderHTML({ title, description, symbol: 'user' })}
      <div class="account-entry">
        <section class="account-access" aria-labelledby="accountAccessTitle">
          <h2 id="accountAccessTitle">${signup ? accountL('Mulai dengan akun ChatGPT', 'Start with your ChatGPT account') : accountL('Gunakan akun ChatGPT', 'Use your ChatGPT account')}</h2>
          <p>${signup
            ? accountL('Lanjutkan ke halaman ChatGPT untuk masuk atau membuat akun. Setelah selesai, kamu kembali ke profil NextMajor.', 'Continue to ChatGPT to sign in or create an account. When you finish, you return to your NextMajor profile.')
            : accountL('Masuk melalui ChatGPT, lalu kembali ke profil NextMajor.', 'Sign in through ChatGPT, then return to your NextMajor profile.')}</p>
          <a class="btn primary account-provider" href="${esc(provider.href)}" ${provider.attributes}>${providerLabel}</a>
          ${provider.hosted ? '' : `<p class="account-link-note">${accountL('Situs NextMajor dibuka di tab baru. Profil dalam file HTML ini tetap tersimpan terpisah.', 'The NextMajor website opens in a new tab. The profile in this HTML file stays separate.')}</p>`}
          <p class="account-switch">${signup ? accountL('Sudah punya akun?', 'Already have an account?') : accountL('Baru di NextMajor?', 'New to NextMajor?')}
            ${accountRouteLink(signup ? 'login' : 'signup', signup ? accountL('Masuk', 'Sign in') : accountL('Buat akun', 'Create an account'), 'account-inline-link')}
          </p>
          <div class="account-access-bottom">${accountRouteLink('explore', accountL('Jelajahi sebagai tamu', 'Browse as a guest'), 'account-inline-link')}</div>
        </section>
        <aside class="account-local-option" aria-labelledby="accountLocalTitle">
          <h2 id="accountLocalTitle">${accountL('Mulai dari profil studimu', 'Start with your study profile')}</h2>
          <p>${accountL('Isi nama panggilan, jenjang, dan negara tujuan. Kamu bisa menyiapkan rencana tanpa membuat akun.', 'Add your preferred name, degree level, and destinations. You can prepare your plans without creating an account.')}</p>
          ${accountRouteLink('profile', accountL('Siapkan profil di browser ini', 'Set up a profile in this browser'))}
          <p class="account-storage-note">${accountL('Profil, rencana, tugas, dan acara disimpan di browser ini. Masuk dengan ChatGPT belum menyinkronkan data tersebut ke perangkat lain. Gunakan cadangan untuk memindahkannya.', 'Your profile, plans, tasks, and events are saved in this browser. Signing in with ChatGPT does not yet sync this data to other devices. Use a backup to move it.')}</p>
        </aside>
      </div>`;
  }

  function accountProfileHTML() {
    if (accountDraftSource !== state.profile) accountProfileDraft = null;
    const p = accountProfileDraft || state.profile;
    const storedName = String(state.profile.name || '').trim();
    const initials = storedName.split(/\s+/).filter(Boolean).slice(0, 2).map(part => Array.from(part)[0]).join('').toUpperCase();
    const selectedCountries = p.countries.filter(id => COUNTRY[id]);
    const countrySummary = selectedCountries.length
      ? selectedCountries.map(id => COUNTRY[id].name).join(', ')
      : accountL('Terbuka untuk semua negara.', 'Open to all destinations.');
    const title = accountL('Akun saya', 'My account');
    const description = accountL('Kenalkan dirimu dan tentukan arah studimu.', 'Make this space yours and set your study goals.');
    const actions = accountRouteLink('settings', accountL('Pengaturan', 'Settings'));
    const identityName = storedName || accountL('Profil studimu', 'Your study profile');
    const fieldOptions = fieldChoices.map(field => `<option value="${esc(field)}"${p.field === field ? ' selected' : ''}>${esc(t(field))}</option>`).join('');
    const extraField = p.field && !fieldChoices.includes(p.field)
      ? `<option value="${esc(p.field)}" selected>${esc(p.field)}</option>` : '';
    return `${pageHeaderHTML({ title, description, actions, symbol: 'user' })}
      <div class="account-profile-layout">
        <div class="account-profile-main">
          <section class="account-profile-panel" aria-labelledby="accountProfileHeading">
            <div class="account-identity">
              <span class="account-initials" aria-hidden="true">${initials ? esc(initials) : icon('user')}</span>
              <div><h2 id="accountProfileHeading">${esc(identityName)}</h2><p>${accountL('Profil di browser ini', 'Profile in this browser')}</p></div>
            </div>
            <form id="accountProfileForm" class="account-profile-form" novalidate>
              <p id="accountProfileError" class="form-error" role="alert" hidden></p>
              <div class="field account-name-field">
                <label for="accountName">${accountL('Nama panggilan', 'Preferred name')}</label>
                <input class="input" id="accountName" name="name" required value="${esc(p.name)}" maxlength="60" autocomplete="nickname" placeholder="${accountL('Nama yang ingin kamu gunakan', 'The name you would like to use')}">
              </div>
              <div class="account-form-heading"><h3>${accountL('Tujuan studi', 'Study goals')}</h3><p>${accountL('Pilihan ini membantu mengurutkan peluang. Kamu bisa mengubahnya kapan saja.', 'These choices help order your opportunities. You can change them anytime.')}</p></div>
              <div class="account-field-pair">
                <div class="field">
                  <label for="accountDegree">${accountL('Jenjang tujuan', 'Degree level')}</label>
                  <select class="input select-control" id="accountDegree" name="degree">
                    <option value="">${accountL('Belum ditentukan', 'Not decided yet')}</option>
                    ${[['S1', accountL('S1 · Sarjana', 'Bachelor’s')], ['S2', accountL('S2 · Magister', 'Master’s')], ['S3', accountL('S3 · Doktor', 'PhD')]].map(([value, label]) => `<option value="${value}"${p.degree === value ? ' selected' : ''}>${label}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="accountField">${accountL('Bidang minat', 'Field of interest')}</label>
                  <select class="input select-control" id="accountField" name="field">
                    <option value="">${accountL('Pilih bidang', 'Choose a field')}</option>${fieldOptions}${extraField}
                  </select>
                </div>
              </div>
              <fieldset class="account-country-fieldset">
                <legend>${accountL('Negara tujuan', 'Destinations')} <span class="account-optional">${accountL('(opsional)', '(optional)')}</span></legend>
                <p id="accountCountrySummary" class="account-country-summary">${esc(countrySummary)}</p>
                <details class="account-country-disclosure">
                  <summary>${accountL('Pilih negara tujuan', 'Choose destinations')}<span id="accountCountryCount">${selectedCountries.length ? accountL(`${selectedCountries.length} dipilih`, `${selectedCountries.length} selected`) : accountL('Semua terbuka', 'Open to all')}</span></summary>
                  <div class="account-country-options">
                    ${Object.entries(COUNTRY).map(([id, country]) => `<label class="account-country-option"><input type="checkbox" name="countries" value="${id}"${selectedCountries.includes(id) ? ' checked' : ''}><span>${esc(country.name)}</span></label>`).join('')}
                  </div>
                  <button type="button" class="account-inline-button" data-action="account-clear-countries"${selectedCountries.length ? '' : ' disabled'}>${accountL('Hapus pilihan negara', 'Clear destination choices')}</button>
                </details>
              </fieldset>
              <p class="account-field-note">${accountL('Preferensi bukan penilaian kelayakan. Selalu periksa persyaratan resmi program.', 'Preferences do not determine eligibility. Always check the program’s official requirements.')}</p>
              <div class="account-save-row">
                <button type="submit" class="btn primary">${accountL('Simpan profil', 'Save profile')}</button>
                <button type="button" class="account-inline-button" data-action="account-reset-profile">${accountL('Batalkan perubahan', 'Discard changes')}</button>
              </div>
              <p id="accountSaveStatus" class="account-save-status" role="status" tabindex="-1">${accountL('Perubahan profil tersimpan setelah kamu menekan Simpan.', 'Profile changes are saved when you press Save.')}</p>
            </form>
          </section>
        </div>
        <div class="account-profile-side">
          <section class="account-access account-profile-access" aria-labelledby="accountAccessTitle">
            <h2 id="accountAccessTitle">${accountL('Akses akun', 'Account access')}</h2>
            <p>${accountL('Gunakan akun ChatGPT untuk masuk ke situs NextMajor.', 'Use your ChatGPT account to sign in to the NextMajor website.')}</p>
            <div class="account-access-actions">${accountRouteLink('login', accountL('Masuk', 'Sign in'), 'btn primary')}${accountRouteLink('signup', accountL('Buat akun', 'Create an account'))}</div>
            <div class="account-profile-storage">
              <h3>${accountL('Rencanamu ada di browser ini', 'Your plans are in this browser')}</h3>
              <p class="account-storage-note${storageAvailable ? '' : ' account-storage-error'}">${accountStorageMessage()}</p>
              ${accountRouteLink('settings', accountL('Buka pengaturan & cadangan', 'Open settings & backups'), 'account-inline-link')}
            </div>
          </section>
        </div>
      </div>`;
  }

  function accountStorageMessage() {
    return storageAvailable
      ? accountL('Profil, rencana, tugas, dan acara disimpan di browser ini. Belum ada sinkronisasi antarperangkat, termasuk setelah masuk dengan ChatGPT.', 'Your profile, plans, tasks, and events are saved in this browser. Cross-device sync is not available yet, including after signing in with ChatGPT.')
      : accountL('Browser tidak dapat menyimpan perubahan. Unduh cadangan sebelum menutup halaman ini.', 'This browser cannot save changes. Download a backup before closing this page.');
  }

  function accountSettingsHTML() {
    const title = accountL('Pengaturan', 'Settings');
    const description = accountL('Atur kenyamanan tampilan dan simpan cadangan rencanamu.', 'Adjust your display preferences and keep a backup of your plans.');
    const actions = accountRouteLink('profile', accountL('Akun saya', 'My account'));
    return `${pageHeaderHTML({ title, description, actions, symbol: 'settings' })}
      <div class="account-settings-layout">
          <section class="account-preferences" aria-labelledby="accountPreferencesHeading">
            <h2 id="accountPreferencesHeading">${accountL('Kenyamanan', 'Preferences')}</h2>
            <div class="field">
              <label for="languageSelect">${accountL('Bahasa tampilan', 'Display language')}</label>
              <select id="languageSelect" class="input select-control"><option value="id"${language() === 'id' ? ' selected' : ''}>Bahasa Indonesia</option><option value="en"${language() === 'en' ? ' selected' : ''}>English</option></select>
            </div>
            <label class="account-motion-control" for="reduceMotion"><input type="checkbox" id="reduceMotion"${state.settings.reducedMotion ? ' checked' : ''}><span><strong>${accountL('Kurangi animasi', 'Reduce motion')}</strong><small>${accountL('Pengaturan gerak perangkat juga dihormati.', 'Your device’s motion preference is also respected.')}</small></span></label>
            <p class="account-setting-note">${accountL('Pengaturan ini tersimpan langsung.', 'These preferences save immediately.')}</p>
          </section>
          <section class="account-data" aria-labelledby="accountDataHeading">
            <h2 id="accountDataHeading">${accountL('Data & cadangan', 'Data & backups')}</h2>
            <p class="account-storage-note${storageAvailable ? '' : ' account-storage-error'}">${accountStorageMessage()}</p>
            <div class="account-data-item"><h3>${accountL('Pindahkan atau cadangkan rencana', 'Move or back up your plans')}</h3><p>${accountL('Unduh file JSON, lalu impor di browser lain. File ini memuat profil dan catatan pribadimu.', 'Download a JSON file, then import it in another browser. It includes your profile and personal notes.')}</p><div class="account-backup-actions"><button class="btn secondary" data-action="export-backup">${accountL('Unduh cadangan', 'Download backup')}</button><button class="btn secondary" data-action="import-backup">${accountL('Impor cadangan', 'Import backup')}</button></div></div>
            <div class="account-data-item"><h3>${accountL('Bawa tanggal ke kalendermu', 'Take dates to your calendar')}</h3><p>${accountL('Ekspor target, tugas bertanggal, dan acara pribadi sebagai file .ics.', 'Export targets, dated tasks, and personal events as an .ics file.')}</p><button class="account-inline-button" data-action="export-calendar">${accountL('Unduh kalender .ics', 'Download calendar .ics')}</button></div>
          </section>
      </div>`;
  }

  function accountReadDraft(form) {
    const data = new FormData(form);
    return {
      name: String(data.get('name') || ''),
      degree: String(data.get('degree') || ''),
      field: String(data.get('field') || ''),
      countries: [...new Set(data.getAll('countries').filter(id => COUNTRY[id]))]
    };
  }

  function accountRememberDraft() {
    const form = $('accountProfileForm');
    if (!form) return;
    accountProfileDraft = accountReadDraft(form);
    accountDraftSource = state.profile;
  }

  function accountUpdateCountrySummary() {
    const form = $('accountProfileForm');
    if (!form) return;
    const selected = [...form.querySelectorAll('input[name="countries"]:checked')].map(input => input.value).filter(id => COUNTRY[id]);
    $('accountCountrySummary').textContent = selected.length
      ? selected.map(id => COUNTRY[id].name).join(', ')
      : accountL('Terbuka untuk semua negara.', 'Open to all destinations.');
    $('accountCountryCount').textContent = selected.length
      ? accountL(`${selected.length} dipilih`, `${selected.length} selected`)
      : accountL('Semua terbuka', 'Open to all');
    form.querySelector('[data-action="account-clear-countries"]').disabled = !selected.length;
  }

  function accountAction(action, el) {
    if (action === 'account-menu-close') {
      closeAccountMenu(true);
      return true;
    }
    if (action === 'account-reset-profile') {
      accountProfileDraft = null;
      accountDraftSource = null;
      render();
      const status = $('accountSaveStatus');
      if (status) {
        status.textContent = accountL('Perubahan dibatalkan. Profil tersimpan ditampilkan kembali.', 'Changes discarded. Your saved profile is shown again.');
        status.focus({ preventScroll: true });
      }
      return true;
    }
    if (action === 'account-clear-countries') {
      const form = $('accountProfileForm');
      if (form) {
        form.querySelectorAll('input[name="countries"]').forEach(input => { input.checked = false; });
        accountRememberDraft();
        accountUpdateCountrySummary();
        accountMarkUnsaved();
        form.querySelector('.account-country-disclosure summary').focus();
      }
      return true;
    }
    return false;
  }

  function accountMarkUnsaved() {
    const status = $('accountSaveStatus');
    if (status) {
      status.textContent = accountL('Ada perubahan yang belum disimpan.', 'You have unsaved changes.');
      status.classList.remove('account-save-error', 'account-save-success');
    }
    const error = $('accountProfileError');
    if (error) error.hidden = true;
  }

  function accountChange(event) {
    const input = event?.target || event;
    if (!input?.closest) return false;
    if (input.closest('#accountProfileForm')) {
      input.removeAttribute('aria-invalid');
      accountRememberDraft();
      if (input.name === 'countries') accountUpdateCountrySummary();
      accountMarkUnsaved();
      return true;
    }
    if (input.id === 'languageSelect' || input.id === 'reduceMotion') accountRememberDraft();
    return false;
  }

  function accountSubmit(event) {
    if (event.target?.id !== 'accountProfileForm') return false;
    event.preventDefault();
    const form = event.target;
    const next = accountReadDraft(form);
    next.name = next.name.trim();
    next.field = next.field.trim();
    const nameError = !next.name
      ? accountL('Isi nama panggilanmu.', 'Enter your preferred name.')
      : next.name.length > 60
        ? accountL('Gunakan nama maksimal 60 karakter.', 'Use a name with no more than 60 characters.')
        : '';
    const invalid = nameError
      ? ['accountName', nameError]
      : !['', 'S1', 'S2', 'S3'].includes(next.degree)
        ? ['accountDegree', accountL('Pilih jenjang yang tersedia.', 'Choose one of the available degree levels.')]
        : next.field.length > 100
          ? ['accountField', accountL('Gunakan bidang minat maksimal 100 karakter.', 'Use a field of interest with no more than 100 characters.')]
          : null;
    if (invalid) {
      const error = $('accountProfileError');
      error.textContent = invalid[1];
      error.hidden = false;
      const input = $(invalid[0]);
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', 'accountProfileError');
      input.focus();
      return true;
    }
    const previousXP = NM.totalXP(state);
    state.profile = { ...state.profile, ...next };
    if (NM.profileComplete(state)) NM.award(state, 'profile', 30, t('Arah studi ditentukan'));
    accountProfileDraft = null;
    accountDraftSource = null;
    save();
    render();
    const status = $('accountSaveStatus');
    if (status) {
      status.classList.add(storageAvailable ? 'account-save-success' : 'account-save-error');
      status.textContent = storageAvailable
        ? accountL('Profil tersimpan di browser ini. Preferensi peluang sudah diperbarui.', 'Profile saved in this browser. Your opportunity preferences are updated.')
        : accountL('Profil diperbarui untuk sesi ini, tetapi belum tersimpan. Unduh cadangan sebelum menutup halaman.', 'Profile updated for this session, but it could not be saved. Download a backup before closing the page.');
      status.focus({ preventScroll: true });
    }
    if (NM.totalXP(state) > previousXP) rewardDelta(previousXP, accountL('Arah studimu sudah terisi', 'Your study goals are set'));
    return true;
  }

  function accountMenuHTML() {
    const level = levelInfo();
    const name = String(state.profile.name || '').trim();
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => Array.from(part)[0]).join('').toUpperCase();
    const note = storageAvailable
      ? accountL('Tersimpan di browser ini', 'Saved in this browser')
      : accountL('Hanya tersimpan untuk sesi ini', 'Saved for this session only');
    const gained = level.next ? level.xp - level.current.xp : 1;
    const needed = level.next ? level.next.xp - level.current.xp : 1;
    const nextText = level.next
      ? accountL(`${level.next.xp - level.xp} XP lagi menuju ${level.next.name}`, `${level.next.xp - level.xp} XP to ${level.next.name}`)
      : accountL('Level tertinggi tercapai. Perjalananmu terus berlanjut.', 'Highest level reached. Your journey continues.');
    const earned = NM.milestones(state);
    const stampDefs = [
      ['compass', accountL('Tujuan', 'Goals'), accountL('Tujuan studi terisi', 'Study goals set')],
      ['book', accountL('Pilihan', 'Choice'), accountL('Syarat peluang dipelajari', 'Opportunity requirements reviewed')],
      ['document', accountL('Siap', 'Ready'), accountL('Persiapan ditinjau', 'Preparation reviewed')],
      ['flag', accountL('Terkirim', 'Sent'), accountL('Pengiriman dicatat', 'Submission recorded')]
    ];
    const login = accountProviderLink();
    const logout = accountProviderLink('signout');
    const newTab = login.hosted ? '' : `<span class="sr-only">${accountL(' (tab baru)', ' (new tab)')}</span>`;
    const authNote = accountL('Rencanamu tetap tersimpan di browser ini.', 'Your plans stay saved in this browser.');
    return `<div class="profile-menu-header">
        <span class="profile-menu-avatar" aria-hidden="true">${initials ? esc(initials) : icon('user')}</span>
        <div class="profile-menu-identity"><strong id="accountMenuName">${esc(name || accountL('Profil studimu', 'Your study profile'))}</strong><span id="accountMenuNote">${note}</span></div>
        <div class="profile-menu-tools"><button type="button" class="btn secondary language-switch" id="languageButton" data-action="language" aria-label="${language()==='id'?'Switch to English':'Ganti ke Bahasa Indonesia'}">${language()==='id'?'EN':'ID'}</button><button type="button" class="profile-menu-close" data-action="account-menu-close" aria-label="${accountL('Tutup menu akun', 'Close account menu')}">${icon('close')}</button></div>
      </div>
      <section class="profile-passport" aria-labelledby="accountPassportHeading">
        <div class="profile-passport-top">
          <div class="profile-passport-copy"><div class="profile-xp-heading"><span class="profile-level-label" id="accountPassportHeading">${accountL('Level', 'Level')} <span class="profile-level-number">${level.level + 1}</span></span><strong id="xpLabel">${level.xp} <span>XP</span></strong></div><span id="accountMenuLevel">${esc(level.current.name)}</span></div>
          ${ASSETS.majo?.account ? `<img class="profile-passport-majo" src="${esc(ASSETS.majo.account)}" alt="" width="68" height="68">` : `<span class="profile-passport-majo profile-passport-fallback" aria-hidden="true">${icon('passport')}</span>`}
        </div>
        <progress class="profile-xp-progress" value="${gained}" max="${needed}" aria-label="${accountL('Progres level', 'Level progress')}" aria-valuetext="${esc(nextText)}">${level.percent}%</progress>
        <div class="profile-xp-caption"><span>${level.next ? esc(nextText) : accountL('Level tertinggi', 'Highest level')}</span>${level.next ? '' : icon('check')}</div>
        <ol class="profile-stamps" aria-label="${accountL('Pencapaian perjalanan', 'Journey milestones')}">${stampDefs.map(([symbol, label, description], index) => `<li class="profile-stamp${earned[index] ? ' is-earned' : ''}" aria-label="${esc(description)}: ${earned[index] ? accountL('tercapai', 'completed') : accountL('belum tercapai', 'not yet completed')}"><span class="profile-stamp-icon" aria-hidden="true">${icon(symbol)}${earned[index] ? `<span class="profile-stamp-check">${icon('check')}</span>` : ''}</span><span class="profile-stamp-label">${label}</span></li>`).join('')}</ol>
        <button type="button" class="profile-achievements" data-action="passport">${icon('passport')}<span id="accountMenuProgress">${accountL('Pencapaian', 'Achievements')}</span><span class="profile-earned-count" aria-label="${accountL(`${earned.filter(Boolean).length} dari 4 pencapaian diraih`, `${earned.filter(Boolean).length} of 4 milestones earned`)}">${earned.filter(Boolean).length}/4</span></button>
      </section>
      <nav id="accountMenuNav" aria-label="${accountL('Menu akun', 'Account menu')}">
        <a class="profile-menu-link" href="#profile" data-action="view" data-view="profile"${view === 'profile' ? ' aria-current="page"' : ''}>${icon('user')}<span id="accountMenuProfile">${accountL('Akun saya', 'My account')}</span></a>
        <a class="profile-menu-link" href="#settings" data-action="view" data-view="settings"${view === 'settings' ? ' aria-current="page"' : ''}>${icon('settings')}<span id="accountMenuSettings">${accountL('Pengaturan', 'Settings')}</span></a>
      </nav>
      <footer class="profile-menu-access">
        <div class="profile-auth-actions"><a class="profile-login" href="${esc(login.href)}" ${login.attributes}>${icon('login')}<span>${accountL('Masuk', 'Log in')}</span>${newTab}</a><a class="profile-logout" href="${esc(logout.href)}" ${logout.attributes}>${icon('logout')}<span>${accountL('Keluar', 'Log out')}</span>${newTab}</a></div>
        <p class="profile-auth-note">${authNote}${login.hosted ? '' : ` ${accountL('Akses situs dibuka di tab baru.', 'Website access opens in a new tab.')}`}</p>
      </footer>`;
  }

  function initAccountChrome() {
    if (view !== 'profile') {
      accountProfileDraft = null;
      accountDraftSource = null;
    }
    const profileButton = $('profileButton');
    const label = accountL('Menu akun', 'Account menu');
    if (profileButton) profileButton.setAttribute('aria-label', label);
    const dropdown = $('profileDropdown');
    if (dropdown) dropdown.innerHTML = `<div class="profile-menu-scroll">${accountMenuHTML()}</div>`;
    const menuNav = $('accountMenuNav');
    if (menuNav) menuNav.setAttribute('aria-label', label);
    const level = levelInfo();
    const labels = {
      accountMenuName: String(state.profile.name || '').trim() || accountL('Profil studimu', 'Your study profile'),
      accountMenuNote: storageAvailable ? accountL('Tersimpan di browser ini', 'Saved in this browser') : accountL('Hanya tersimpan untuk sesi ini', 'Saved for this session only'),
      accountMenuLevel: level.current.name,
      accountMenuProgress: accountL('Pencapaian', 'Achievements'),
      accountMenuProfile: accountL('Akun saya', 'My account'),
      accountMenuSettings: accountL('Pengaturan', 'Settings')
    };
    Object.entries(labels).forEach(([id, text]) => {
      const element = $(id);
      if (element) element.textContent = text;
    });
    menuNav?.querySelectorAll('a[data-view]').forEach(link => {
      if (link.dataset.view === view) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function toggleAccountMenu() {
    const dropdown = $('profileDropdown');
    const button = $('profileButton');
    if (!dropdown || !button) return;
    if (!dropdown.hidden) {
      closeAccountMenu();
      return;
    }
    dropdown.hidden = false;
    dropdown.inert = false;
    dropdown.querySelector('.profile-menu-scroll')?.scrollTo({ top: 0, behavior: 'instant' });
    button.setAttribute('aria-expanded', 'true');
  }

  function closeAccountMenu(restore = false) {
    const dropdown = $('profileDropdown');
    const button = $('profileButton');
    const wasOpen = dropdown && !dropdown.hidden;
    if (restore && wasOpen) button?.focus({ preventScroll: true });
    if (dropdown) {
      dropdown.inert = true;
      dropdown.hidden = true;
    }
    if (button) button.setAttribute('aria-expanded', 'false');
  }
