// DOM Overlays ONLY for real <input> forms & Parent-Gated FSRS Lab (Locked Plan §4.3, §9.13, §9.14)
import { PetBattleAPI } from '../core/api.js';
import { gameStore } from '../core/store.js';
import { gameAudio } from '../core/audio.js';
import {
  listAnalyticsEvents,
  exportAnalyticsCsv,
  clearLocalAnalytics,
  filterAnalyticsEvents,
  collectAnalyticsCards,
  getCardTimeline,
} from '../core/analytics.js';
import { computeHonestyReport } from '../logic/selector.js';

function ensureOverlayRoot() {
  let root = document.getElementById('pb-dom-overlay');
  if (!root) {
    root = document.createElement('div');
    root.id = 'pb-dom-overlay';
    document.body.appendChild(root);
  }
  if (!root._guardBound) {
    root._guardBound = true;
    ['pointerdown', 'mousedown', 'touchstart', 'click'].forEach((evt) => {
      root.addEventListener(evt, (e) => e.stopPropagation());
    });
  }
  return root;
}

export function closeDomOverlay() {
  const root = document.getElementById('pb-dom-overlay');
  if (root) {
    root.innerHTML = '';
    root.classList.remove('is-open');
  }
}

export function openAuthOverlay({ onAuthenticated }) {
  const root = ensureOverlayRoot();
  root.classList.add('is-open');
  let mode = 'login';

  root.innerHTML = `
    <div class="toon-modal-backdrop">
      <div class="toon-modal-card">
        <div class="toon-modal-header">
          <h2>🏝️ Masuk ke Pulau Monster</h2>
          <button type="button" class="toon-close-btn" id="pb-auth-close" aria-label="Tutup">&times;</button>
        </div>
        <div class="toon-tabs">
          <button type="button" id="pb-tab-login" class="toon-tab is-active">Masuk</button>
          <button type="button" id="pb-tab-register" class="toon-tab">Daftar Baru</button>
        </div>
        <div id="pb-auth-alert" class="toon-alert is-hidden"></div>
        <form id="pb-auth-form" class="toon-form" novalidate>
          <div id="pb-name-row" class="toon-field is-hidden">
            <label id="pb-name-lbl" for="pb-inp-name">Nama Petualang</label>
            <input id="pb-inp-name" type="text" placeholder="Contoh: Budi Santoso" autocomplete="name" />
          </div>
          <div class="toon-field">
            <label for="pb-inp-email">Alamat Email</label>
            <input id="pb-inp-email" type="email" required placeholder="nama@email.com" autocomplete="email" value="${gameStore.state.email || ''}" />
          </div>
          <div class="toon-field">
            <label id="pb-pass-lbl" for="pb-inp-pass">Kata Sandi</label>
            <div class="toon-pass-wrap">
              <input id="pb-inp-pass" type="password" required minlength="4" placeholder="Minimal 4 karakter" autocomplete="current-password" />
              <button type="button" id="pb-toggle-pass" class="toon-eye-btn">👁 Lihat</button>
            </div>
          </div>
          <button type="submit" id="pb-auth-submit" class="toon-submit-btn">🚀 Mulai Petualangan!</button>
        </form>
        <div class="toon-modal-footer">
          <button type="button" id="pb-forgot-btn" class="toon-link-btn">Lupa kata sandi?</button>
          <button type="button" id="pb-demo-quick-btn" class="toon-link-btn">🧪 Coba Mode Demo Lab</button>
        </div>
      </div>
    </div>
  `;

  const setAlert = (msg, ok = false) => {
    const el = document.getElementById('pb-auth-alert');
    if (!msg) return el.classList.add('is-hidden');
    el.textContent = msg;
    el.className = `toon-alert ${ok ? 'is-ok' : 'is-err'}`;
  };

  const syncMode = (nextMode) => {
    mode = nextMode;
    setAlert('');
    document.getElementById('pb-tab-login').classList.toggle('is-active', mode === 'login');
    document.getElementById('pb-tab-register').classList.toggle('is-active', mode === 'register');
    const needName = mode === 'register' || mode === 'reset';
    document.getElementById('pb-name-row').classList.toggle('is-hidden', !needName);
    document.getElementById('pb-inp-name').required = needName;
    document.getElementById('pb-name-lbl').textContent = mode === 'reset' ? 'Nama Lengkap (sesuai saat daftar)' : 'Nama Petualang';
    document.getElementById('pb-pass-lbl').textContent = mode === 'reset' ? 'Kata Sandi Baru (min. 4 karakter)' : 'Kata Sandi';
    document.getElementById('pb-auth-submit').textContent =
      mode === 'login' ? '🚀 Masuk ke Pulau Monster' : mode === 'register' ? '🥚 Daftar & Pilih Telur!' : '🔑 Simpan Sandi Baru';
    document.getElementById('pb-forgot-btn').textContent = mode === 'reset' ? '← Kembali ke Masuk' : 'Lupa kata sandi?';
  };

  document.getElementById('pb-auth-close').onclick = () => { gameAudio.playClick(); closeDomOverlay(); };
  document.getElementById('pb-tab-login').onclick = () => { gameAudio.playClick(); syncMode('login'); };
  document.getElementById('pb-tab-register').onclick = () => { gameAudio.playClick(); syncMode('register'); };
  document.getElementById('pb-forgot-btn').onclick = () => { gameAudio.playClick(); syncMode(mode === 'reset' ? 'login' : 'reset'); };
  document.getElementById('pb-toggle-pass').onclick = (e) => {
    const inp = document.getElementById('pb-inp-pass');
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    e.currentTarget.textContent = show ? '🙈 Sembunyi' : '👁 Lihat';
  };

  document.getElementById('pb-demo-quick-btn').onclick = async () => {
    gameAudio.playClick();
    PetBattleAPI.saveConfig({ mode: 'mock' });
    const player = await PetBattleAPI.loginPlayer({ email: 'siswa@demo.local', name: 'Siswa Demo' });
    gameStore.setSession({ userId: player.externalUserId, displayName: player.displayName, email: player.email });
    await gameStore.loadDecksAndProfile();
    closeDomOverlay();
    if (onAuthenticated) onAuthenticated();
  };

  document.getElementById('pb-auth-form').onsubmit = async (e) => {
    e.preventDefault();
    setAlert('');
    const name = document.getElementById('pb-inp-name').value.trim();
    const email = document.getElementById('pb-inp-email').value.trim().toLowerCase();
    const password = document.getElementById('pb-inp-pass').value;
    if ((mode === 'register' || mode === 'reset') && !name) {
      setAlert('Isi nama lengkap dulu ya!');
      document.getElementById('pb-inp-name').focus();
      return;
    }
    if (!email || !email.includes('@')) {
      setAlert('Masukkan alamat email yang valid dulu ya!');
      document.getElementById('pb-inp-email').focus();
      return;
    }
    if (!password || password.length < 4) {
      setAlert('Kata sandi minimal 4 karakter ya!');
      document.getElementById('pb-inp-pass').focus();
      return;
    }

    const btn = document.getElementById('pb-auth-submit');
    btn.disabled = true;
    try {
      const player = mode === 'register'
        ? await PetBattleAPI.registerPlayer({ name, email, password })
        : mode === 'reset'
          ? await PetBattleAPI.resetPlayerPassword({ email, name, newPassword: password })
          : await PetBattleAPI.loginPlayer({ email, password });

      gameStore.setSession({
        userId: player.externalUserId || email,
        displayName: player.displayName || name || email.split('@')[0],
        email: player.email || email,
      });
      await gameStore.loadDecksAndProfile();
      closeDomOverlay();
      if (onAuthenticated) onAuthenticated();
    } catch (err) {
      setAlert(err.message || 'Email atau kata sandi belum cocok, coba lagi ya!');
    } finally {
      btn.disabled = false;
    }
  };
}

function fmtNum(v, digits = 2) {
  return typeof v === 'number' && Number.isFinite(v) ? v.toFixed(digits) : '-';
}

function esc(v) {
  return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export async function openParentSettingsOverlay({ onSaved, initialTab = 'api' }) {
  const cfg = PetBattleAPI.getConfig();
  const root = ensureOverlayRoot();
  root.classList.add('is-open');
  const allEvents = await listAnalyticsEvents();

  const uniqueUsers = Array.from(new Set(allEvents.map((e) => e.userId).filter(Boolean)));
  if (gameStore.state.userId && !uniqueUsers.includes(gameStore.state.userId)) {
    uniqueUsers.unshift(gameStore.state.userId);
  }
  const labState = {
    userId: gameStore.state.userId || 'ALL',
    fromDate: '',
    toDate: '',
    cardKey: '',
  };

  root.innerHTML = `
    <div class="toon-modal-backdrop">
      <div class="toon-modal-card is-lab">
        <div class="toon-modal-header">
          <h2>⚙️ Pengaturan &amp; FSRS Lab Penguji</h2>
          <button type="button" class="toon-close-btn" id="pb-cfg-close" aria-label="Tutup">&times;</button>
        </div>
        <div class="toon-tabs">
          <button type="button" id="pb-subtab-api" class="toon-tab ${initialTab === 'api' ? 'is-active' : ''}">⚙️ Koneksi API &amp; Opsi</button>
          <button type="button" id="pb-subtab-lab" class="toon-tab ${initialTab === 'lab' ? 'is-active' : ''}">📊 FSRS Lab (${allEvents.length})</button>
        </div>

        <div id="pb-pane-api" class="${initialTab === 'api' ? '' : 'is-hidden'} toon-form">
          <div class="toon-field">
            <label>Mode Koneksi Server</label>
            <div class="toon-tabs">
              <button type="button" data-mode="live" class="toon-tab ${cfg.mode === 'live' ? 'is-active' : ''}">🌐 Server REST API Asli</button>
              <button type="button" data-mode="mock" class="toon-tab ${cfg.mode === 'mock' ? 'is-active' : ''}">🧪 Mode Demo Lab</button>
            </div>
          </div>
          <div class="toon-field">
            <label for="pb-cfg-url">Base URL Backend</label>
            <input id="pb-cfg-url" type="url" value="${esc(cfg.baseUrl)}" />
            <div class="toon-preset-row">
              <button type="button" id="pb-preset-local" class="toon-chip">Localhost :3000</button>
              <button type="button" id="pb-preset-cloud" class="toon-chip">Cloud Vercel</button>
            </div>
          </div>
          <div class="toon-field">
            <label for="pb-cfg-key">X-API-Key (Publishable Client Key)</label>
            <div class="toon-pass-wrap">
              <input id="pb-cfg-key" type="password" value="${esc(cfg.apiKey)}" autocomplete="off" />
              <button type="button" id="pb-toggle-key" class="toon-eye-btn">👁 Lihat</button>
            </div>
          </div>
          <div class="toon-field">
            <label for="pb-cfg-lang">Bahasa Suara (TTS) Topik Aktif</label>
            <select id="pb-cfg-lang">
              <option value="auto" ${(PetBattleAPI.getDeckLangOverrides()[gameStore.state.selectedDeckId] || 'auto') === 'auto' ? 'selected' : ''}>Otomatis (Tag / Deteksi: ${esc(gameStore.state.deckLangs?.front || 'id-ID')})</option>
              <option value="id-ID" ${PetBattleAPI.getDeckLangOverrides()[gameStore.state.selectedDeckId] === 'id-ID' ? 'selected' : ''}>Bahasa Indonesia (id-ID)</option>
              <option value="en-US" ${PetBattleAPI.getDeckLangOverrides()[gameStore.state.selectedDeckId] === 'en-US' ? 'selected' : ''}>English (en-US)</option>
            </select>
          </div>
          <div class="toon-preset-row">
            <button type="button" id="pb-opt-motion" class="toon-chip">${gameStore.state.client.settings?.reduceMotion ? '✨ Kurangi Gerakan: ON' : '✨ Kurangi Gerakan: OFF'}</button>
            <button type="button" id="pb-opt-tour" class="toon-chip">🥚 Ulangi Tutorial Telur</button>
          </div>
          <button type="button" id="pb-cfg-save" class="toon-submit-btn">💾 Simpan Pengaturan</button>
        </div>

        <div id="pb-pane-lab" class="${initialTab === 'lab' ? '' : 'is-hidden'} toon-form">
          <div class="toon-lab-box">
            <div id="pb-honesty-summary"></div>
            <div class="toon-lab-filters">
              <label>Pemain
                <select id="pb-filter-user">
                  <option value="ALL">Semua Pemain (${allEvents.length})</option>
                  ${uniqueUsers.map((u) => `<option value="${esc(u)}" ${labState.userId === u ? 'selected' : ''}>${esc(u)}</option>`).join('')}
                </select>
              </label>
              <label>Dari Tanggal
                <input id="pb-filter-from" type="date" value="" />
              </label>
              <label>Sampai Tanggal
                <input id="pb-filter-to" type="date" value="" />
              </label>
            </div>
            <div class="toon-preset-row" style="margin-top:8px">
              <button type="button" id="pb-export-csv" class="toon-chip">⬇ Ekspor CSV</button>
              <button type="button" id="pb-export-json" class="toon-chip">⬇ Ekspor JSON</button>
              <button type="button" id="pb-clear-log" class="toon-chip">🗑 Hapus Log Lokal</button>
              <button type="button" id="pb-reset-server" class="toon-chip is-danger">⚠️ Reset Data Uji Server</button>
            </div>
            <div id="pb-lab-msg" style="margin-top:6px;font-weight:800;color:#0F766E;"></div>
          </div>

          <div class="toon-lab-box" style="background:#EFF6FF">
            <div class="toon-table-title">🔍 Pemantau Satu Kartu (Histori FSRS + Spot-Check)</div>
            <div class="toon-lab-filters" style="margin-top:4px;margin-bottom:6px">
              <label>Pilih Kartu Flashcard
                <select id="pb-card-select"></select>
              </label>
            </div>
            <div class="toon-table-wrap" style="max-height:140px">
              <table class="toon-table">
                <thead><tr><th>Waktu</th><th>Sumber</th><th>Rate/Grup</th><th>Detail</th><th>Resp</th></tr></thead>
                <tbody id="pb-card-tbody"></tbody>
              </table>
            </div>
          </div>

          <div class="toon-table-wrap">
            <div class="toon-table-title">Log Review Dojo (FSRS-5)</div>
            <table class="toon-table">
              <thead><tr><th>Kartu</th><th>Rate</th><th>R</th><th>S (B→A)</th><th>D (B→A)</th><th>Penalti</th><th>Intv</th><th>Resp</th></tr></thead>
              <tbody id="pb-dojo-tbody"></tbody>
            </table>
          </div>

          <div class="toon-table-wrap">
            <div class="toon-table-title">Log Kuis Battle (Penguji Cerdas P/V/F)</div>
            <table class="toon-table">
              <thead><tr><th>Kelompok</th><th>Klaim</th><th>Hasil</th><th>Zona</th><th>Resp / Budget</th></tr></thead>
              <tbody id="pb-quiz-tbody"></tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

  const getFiltered = () => filterAnalyticsEvents(allEvents, labState);

  const renderLabTables = () => {
    const filtered = getFiltered();
    const honesty = computeHonestyReport(filtered);
    const quizAll = filtered.filter((e) => e.kind === 'battle_quiz');
    document.getElementById('pb-subtab-lab').textContent = `📊 FSRS Lab (${filtered.length})`;
    const unlinkedCnt = quizAll.filter((q) => !q.flashcardId).length;
    document.getElementById('pb-honesty-summary').innerHTML = (honesty.honestyIndexPct !== null
      ? `<strong>🎯 Klaim vs Bukti (Indeks Kejujuran):</strong> ${honesty.honestyIndexPct}% (${honesty.provenCount}/${honesty.totalSpotChecks} terbukti | EASY: ${honesty.byClaim.EASY.proven}/${honesty.byClaim.EASY.total}, GOOD: ${honesty.byClaim.GOOD.proven}/${honesty.byClaim.GOOD.total})`
      : '<strong>🎯 Klaim vs Bukti (Indeks Kejujuran):</strong> Belum ada spot-check (kelompok V)')
      + (unlinkedCnt > 0 ? `<div style="font-size:12px;color:#B45309;margin-top:3px">ℹ️ ${unlinkedCnt} soal kuis tanpa kartu sumber (grup F)</div>` : '');

    const dojoRows = filtered.filter((e) => e.kind === 'dojo_review').slice(-25).reverse();
    document.getElementById('pb-dojo-tbody').innerHTML = dojoRows.length
      ? dojoRows.map((r) => {
          const iv = r.scheduledDays > 0 ? `${r.scheduledDays}h` : `${r.scheduledMinutes || 1}m`;
          return `<tr>
            <td>${esc(r.cardFront || r.itemId)}</td>
            <td><b>${esc(r.lastClaim)}</b>${r.retry ? ' <span class="toon-badge-retry">retry</span>' : ''}</td>
            <td>${fmtNum(r.retrievability)}</td>
            <td>${fmtNum(r.stabilityBefore)}→${fmtNum(r.stabilityAfter)}</td>
            <td>${fmtNum(r.difficultyBefore, 1)}→${fmtNum(r.difficultyAfter, 1)}</td>
            <td>${fmtNum(r.difficultyPenalty)}</td>
            <td>${iv}</td>
            <td>${Math.round(r.responseTimeMs || 0)}ms</td>
          </tr>`;
        }).join('')
      : '<tr><td colspan="8">Belum ada log review Dojo pada filter ini.</td></tr>';

    const quizRows = quizAll.slice(-25).reverse();
    document.getElementById('pb-quiz-tbody').innerHTML = quizRows.length
      ? quizRows.map((q) => `<tr>
          <td><b>${esc(q.group)}</b>${q.fallbackFlag ? ` (${esc(q.fallbackFlag)})` : ''}${!q.flashcardId ? ' <span style="font-size:10px;color:#B45309">(tanpa sumber)</span>' : ''}</td>
          <td>${esc(q.lastClaim || '-')}</td>
          <td>${q.timeout ? '⏰ Timeout' : q.isCorrect ? '✅ Benar' : '❌ Salah'}</td>
          <td>${esc(q.hitZone || '-')}</td>
          <td>${Math.round(q.responseTimeMs || 0)}ms / ${Math.round((q.budgetMs || 0) / 1000)}s</td>
        </tr>`).join('')
      : '<tr><td colspan="5">Belum ada log kuis Battle pada filter ini.</td></tr>';

    const cards = collectAnalyticsCards(filtered);
    if (!cards.some((c) => c.key === labState.cardKey)) {
      labState.cardKey = cards[0]?.key || '';
    }
    const selEl = document.getElementById('pb-card-select');
    selEl.innerHTML = cards.length
      ? cards.map((c) => `<option value="${esc(c.key)}" ${c.key === labState.cardKey ? 'selected' : ''}>${esc(c.label)} (${c.count}×)</option>`).join('')
      : '<option value="">Belum ada histori kartu</option>';

    const timeline = getCardTimeline(filtered, labState.cardKey).slice().reverse();
    document.getElementById('pb-card-tbody').innerHTML = timeline.length
      ? timeline.map((ev) => {
          const timeStr = (ev.ts || '').replace('T', ' ').slice(5, 19);
          const isDojo = ev.kind === 'dojo_review';
          const detail = isDojo
            ? `R=${fmtNum(ev.retrievability)} S=${fmtNum(ev.stabilityBefore)}→${fmtNum(ev.stabilityAfter)}`
            : `${ev.timeout ? '⏰ Timeout' : ev.isCorrect ? '✅ Benar' : '❌ Salah'} (${ev.hitZone || '-'})`;
          return `<tr>
            <td>${esc(timeStr)}</td>
            <td>${isDojo ? '⚡ Dojo' : '⚔️ Quiz'}</td>
            <td><b>${esc(isDojo ? ev.lastClaim : `${ev.group}/${ev.lastClaim || '-'}`)}</b></td>
            <td>${detail}</td>
            <td>${Math.round(ev.responseTimeMs || 0)}ms</td>
          </tr>`;
        }).join('')
      : '<tr><td colspan="5">Pilih kartu untuk melihat histori review &amp; quiz.</td></tr>';
  };

  renderLabTables();

  document.getElementById('pb-filter-user').onchange = (e) => { labState.userId = e.target.value; renderLabTables(); };
  document.getElementById('pb-filter-from').onchange = (e) => { labState.fromDate = e.target.value; renderLabTables(); };
  document.getElementById('pb-filter-to').onchange = (e) => { labState.toDate = e.target.value; renderLabTables(); };
  document.getElementById('pb-card-select').onchange = (e) => { labState.cardKey = e.target.value; renderLabTables(); };

  document.getElementById('pb-subtab-api').onclick = () => {
    document.getElementById('pb-subtab-api').classList.add('is-active');
    document.getElementById('pb-subtab-lab').classList.remove('is-active');
    document.getElementById('pb-pane-api').classList.remove('is-hidden');
    document.getElementById('pb-pane-lab').classList.add('is-hidden');
  };
  document.getElementById('pb-subtab-lab').onclick = () => {
    document.getElementById('pb-subtab-lab').classList.add('is-active');
    document.getElementById('pb-subtab-api').classList.remove('is-active');
    document.getElementById('pb-pane-lab').classList.remove('is-hidden');
    document.getElementById('pb-pane-api').classList.add('is-hidden');
  };

  let selectedMode = cfg.mode;
  root.querySelectorAll('button[data-mode]').forEach((b) => {
    b.onclick = () => {
      selectedMode = b.getAttribute('data-mode');
      root.querySelectorAll('button[data-mode]').forEach((x) => x.classList.toggle('is-active', x === b));
    };
  });
  document.getElementById('pb-preset-local').onclick = () => { document.getElementById('pb-cfg-url').value = 'http://localhost:3000'; };
  document.getElementById('pb-preset-cloud').onclick = () => { document.getElementById('pb-cfg-url').value = PetBattleAPI.DEFAULT_CLOUD_URL; };
  document.getElementById('pb-toggle-key').onclick = (e) => {
    const inp = document.getElementById('pb-cfg-key');
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    e.currentTarget.textContent = show ? '🙈 Sembunyi' : '👁 Lihat';
  };
  document.getElementById('pb-cfg-close').onclick = () => closeDomOverlay();

  document.getElementById('pb-opt-motion').onclick = (e) => {
    const nextVal = gameStore.state.client.settings?.reduceMotion ? 0 : 1;
    gameStore.patchClient({ settings: { ...gameStore.state.client.settings, reduceMotion: nextVal } });
    gameStore.persistProgress();
    e.currentTarget.textContent = nextVal ? '✨ Kurangi Gerakan: ON' : '✨ Kurangi Gerakan: OFF';
  };
  document.getElementById('pb-opt-tour').onclick = () => {
    closeDomOverlay();
    window.__PET_BATTLE_GAME__?.scene.start('OnboardingScene');
  };

  const dl = (content, filename, mime) => {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
  };
  document.getElementById('pb-export-csv').onclick = () => dl(exportAnalyticsCsv(getFiltered()), `pet-battle-fsrs-${Date.now()}.csv`, 'text/csv;charset=utf-8');
  document.getElementById('pb-export-json').onclick = () => dl(JSON.stringify(getFiltered(), null, 2), `pet-battle-fsrs-${Date.now()}.json`, 'application/json');
  document.getElementById('pb-clear-log').onclick = async () => {
    await clearLocalAnalytics();
    openParentSettingsOverlay({ onSaved, initialTab: 'lab' });
  };

  let resetArmed = false;
  document.getElementById('pb-reset-server').onclick = async (e) => {
    const msgEl = document.getElementById('pb-lab-msg');
    if (!gameStore.state.userId) {
      msgEl.textContent = 'Masuk akun dulu sebelum mereset data uji.';
      return;
    }
    if (!resetArmed) {
      resetArmed = true;
      e.currentTarget.textContent = '⚠️ Klik Sekali Lagi untuk KONFIRMASI RESET!';
      return;
    }
    await PetBattleAPI.resetProgress(gameStore.state.userId, gameStore.state.selectedDeckId).catch((err) => {
      msgEl.textContent = err.message;
    });
    await clearLocalAnalytics();
    await gameStore.refreshDeckData().catch(() => null);
    msgEl.textContent = 'Data FSRS & progress uji berhasil di-reset!';
    if (onSaved) onSaved();
  };

  document.getElementById('pb-cfg-save').onclick = async () => {
    PetBattleAPI.saveConfig({
      mode: selectedMode,
      baseUrl: document.getElementById('pb-cfg-url').value.trim(),
      apiKey: document.getElementById('pb-cfg-key').value.trim(),
    });
    const langSel = document.getElementById('pb-cfg-lang');
    if (langSel && gameStore.state.selectedDeckId) {
      PetBattleAPI.setDeckLangOverride(gameStore.state.selectedDeckId, langSel.value);
      gameStore.refreshDeckLanguages();
    }
    if (gameStore.state.userId) {
      await gameStore.loadDecksAndProfile().catch(() => null);
    }
    closeDomOverlay();
    if (onSaved) onSaved();
  };
}
