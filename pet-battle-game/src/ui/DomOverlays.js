// DOM Overlays ONLY for real <input> forms & Parent-Gated FSRS Lab (Locked Plan §4.3, §9.13, §9.14)
import { PetBattleAPI } from '../core/api.js';
import { gameStore } from '../core/store.js';
import { gameAudio } from '../core/audio.js';
import { listAnalyticsEvents, exportAnalyticsCsv, clearLocalAnalytics } from '../core/analytics.js';
import { computeHonestyReport } from '../logic/selector.js';

function ensureOverlayRoot() {
  let root = document.getElementById('pb-dom-overlay');
  if (!root) {
    root = document.createElement('div');
    root.id = 'pb-dom-overlay';
    document.body.appendChild(root);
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
          <button type="button" class="toon-close-btn" id="pb-auth-close" aria-label="Tutup">✕</button>
        </div>
        <div class="toon-tabs">
          <button type="button" id="pb-tab-login" class="toon-tab is-active">Masuk</button>
          <button type="button" id="pb-tab-register" class="toon-tab">Daftar Baru</button>
        </div>
        <div id="pb-auth-alert" class="toon-alert is-hidden"></div>
        <form id="pb-auth-form" class="toon-form">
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
    const btn = document.getElementById('pb-auth-submit');
    btn.disabled = true;
    try {
      const name = document.getElementById('pb-inp-name').value.trim();
      const email = document.getElementById('pb-inp-email').value.trim().toLowerCase();
      const password = document.getElementById('pb-inp-pass').value;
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
  const events = await listAnalyticsEvents(gameStore.state.userId);
  const honesty = computeHonestyReport(events);
  const root = ensureOverlayRoot();
  root.classList.add('is-open');

  const dojoRows = events.filter((e) => e.kind === 'dojo_review').slice(-25).reverse();
  const quizRows = events.filter((e) => e.kind === 'battle_quiz').slice(-25).reverse();

  const honestyStr = honesty.honestyIndexPct !== null
    ? `${honesty.honestyIndexPct}% (${honesty.provenCount}/${honesty.totalSpotChecks} terbukti | EASY: ${honesty.byClaim.EASY.proven}/${honesty.byClaim.EASY.total}, GOOD: ${honesty.byClaim.GOOD.proven}/${honesty.byClaim.GOOD.total})`
    : 'Belum ada spot-check (kelompok V)';

  const dojoTableHtml = dojoRows.length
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
    : '<tr><td colspan="8">Belum ada log review Dojo.</td></tr>';

  const quizTableHtml = quizRows.length
    ? quizRows.map((q) => `<tr>
        <td><b>${esc(q.group)}</b>${q.fallbackFlag ? ` (${esc(q.fallbackFlag)})` : ''}</td>
        <td>${esc(q.lastClaim || '-')}</td>
        <td>${q.timeout ? '⏰ Timeout' : q.isCorrect ? '✅ Benar' : '❌ Salah'}</td>
        <td>${esc(q.hitZone || '-')}</td>
        <td>${Math.round(q.responseTimeMs || 0)}ms / ${Math.round((q.budgetMs || 0) / 1000)}s</td>
      </tr>`).join('')
    : '<tr><td colspan="5">Belum ada log kuis Battle.</td></tr>';

  root.innerHTML = `
    <div class="toon-modal-backdrop">
      <div class="toon-modal-card is-lab">
        <div class="toon-modal-header">
          <h2>⚙️ Pengaturan &amp; FSRS Lab Penguji</h2>
          <button type="button" class="toon-close-btn" id="pb-cfg-close">✕</button>
        </div>
        <div class="toon-tabs">
          <button type="button" id="pb-subtab-api" class="toon-tab ${initialTab === 'api' ? 'is-active' : ''}">⚙️ Koneksi API &amp; Opsi</button>
          <button type="button" id="pb-subtab-lab" class="toon-tab ${initialTab === 'lab' ? 'is-active' : ''}">📊 FSRS Lab (${events.length})</button>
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
            <label for="pb-cfg-key">X-API-Key Aplikasi</label>
            <input id="pb-cfg-key" type="text" value="${esc(cfg.apiKey)}" />
          </div>
          <div class="toon-preset-row">
            <button type="button" id="pb-opt-motion" class="toon-chip">${gameStore.state.client.settings?.reduceMotion ? '✨ Kurangi Gerakan: ON' : '✨ Kurangi Gerakan: OFF'}</button>
            <button type="button" id="pb-opt-tour" class="toon-chip">🥚 Ulangi Tutorial Telur</button>
          </div>
          <button type="button" id="pb-cfg-save" class="toon-submit-btn">💾 Simpan Pengaturan</button>
        </div>

        <div id="pb-pane-lab" class="${initialTab === 'lab' ? '' : 'is-hidden'} toon-form">
          <div class="toon-lab-box">
            <div><strong>🎯 Klaim vs Bukti (Indeks Kejujuran):</strong> ${honestyStr}</div>
            <div class="toon-preset-row" style="margin-top:8px">
              <button type="button" id="pb-export-csv" class="toon-chip">⬇ Ekspor CSV</button>
              <button type="button" id="pb-export-json" class="toon-chip">⬇ Ekspor JSON</button>
              <button type="button" id="pb-clear-log" class="toon-chip">🗑 Hapus Log Lokal</button>
              <button type="button" id="pb-reset-server" class="toon-chip is-danger">⚠️ Reset Data Uji Server</button>
            </div>
            <div id="pb-lab-msg" style="margin-top:6px;font-weight:800;color:#0F766E;"></div>
          </div>

          <div class="toon-table-wrap">
            <div class="toon-table-title">Log Review Dojo (FSRS-5)</div>
            <table class="toon-table">
              <thead><tr><th>Kartu</th><th>Rate</th><th>R</th><th>S (B→A)</th><th>D (B→A)</th><th>Penalti</th><th>Intv</th><th>Resp</th></tr></thead>
              <tbody>${dojoTableHtml}</tbody>
            </table>
          </div>

          <div class="toon-table-wrap">
            <div class="toon-table-title">Log Kuis Battle (Penguji Cerdas P/V/F)</div>
            <table class="toon-table">
              <thead><tr><th>Kelompok</th><th>Klaim</th><th>Hasil</th><th>Zona</th><th>Resp / Budget</th></tr></thead>
              <tbody>${quizTableHtml}</tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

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
  document.getElementById('pb-export-csv').onclick = async () => dl(exportAnalyticsCsv(await listAnalyticsEvents()), `pet-battle-fsrs-${Date.now()}.csv`, 'text/csv;charset=utf-8');
  document.getElementById('pb-export-json').onclick = async () => dl(JSON.stringify(await listAnalyticsEvents(), null, 2), `pet-battle-fsrs-${Date.now()}.json`, 'application/json');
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
    if (gameStore.state.userId) {
      await gameStore.loadDecksAndProfile().catch(() => null);
    }
    closeDomOverlay();
    if (onSaved) onSaved();
  };
}
