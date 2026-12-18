// DOM Overlays ONLY for real <input> text forms (Email/Password Auth & Parent-Gated API Settings — Plan §4.3 & §9.13)
// Styled in Candy-Fantasy Toon Warm Cream (#FFF7E6) + Toon Brown (#5B3A29) so it feels 100% part of the Phaser game.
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
    if (!msg) {
      el.classList.add('is-hidden');
      return;
    }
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
      mode === 'login' ? '🚀 Masuk ke Pulau Monster' : mode === 'register' ? '🥚 Daftar & Mulai!' : '🔑 Simpan Sandi Baru';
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

export async function openParentSettingsOverlay({ onSaved }) {
  const cfg = PetBattleAPI.getConfig();
  const events = await listAnalyticsEvents(gameStore.state.userId);
  const honesty = computeHonestyReport(events);
  const root = ensureOverlayRoot();
  root.classList.add('is-open');

  const honestyStr = honesty.honestyIndexPct !== null
    ? `${honesty.honestyIndexPct}% (${honesty.provenCount}/${honesty.totalSpotChecks} klaim GOOD/EASY terbukti)`
    : 'Belum ada data spot-check (V)';

  root.innerHTML = `
    <div class="toon-modal-backdrop">
      <div class="toon-modal-card is-wide">
        <div class="toon-modal-header">
          <h2>⚙️ Pengaturan API & Mini FSRS Lab</h2>
          <button type="button" class="toon-close-btn" id="pb-cfg-close">✕</button>
        </div>
        <div class="toon-form">
          <div class="toon-field">
            <label>Mode Koneksi Server</label>
            <div class="toon-tabs">
              <button type="button" data-mode="live" class="toon-tab ${cfg.mode === 'live' ? 'is-active' : ''}">🌐 Server REST API Asli</button>
              <button type="button" data-mode="mock" class="toon-tab ${cfg.mode === 'mock' ? 'is-active' : ''}">🧪 Mode Demo Lab (Offline)</button>
            </div>
          </div>
          <div class="toon-field">
            <label for="pb-cfg-url">Base URL Backend</label>
            <input id="pb-cfg-url" type="url" value="${cfg.baseUrl}" />
            <div class="toon-preset-row">
              <button type="button" id="pb-preset-local" class="toon-chip">Localhost :3000</button>
              <button type="button" id="pb-preset-cloud" class="toon-chip">Cloud Vercel</button>
            </div>
          </div>
          <div class="toon-field">
            <label for="pb-cfg-key">X-API-Key Aplikasi</label>
            <input id="pb-cfg-key" type="text" value="${cfg.apiKey}" />
          </div>
          <div class="toon-lab-box">
            <strong>📊 Ringkasan Penguji Cerdas (Lokal):</strong>
            <div>Total log lokal: <b>${events.length}</b> kejadian • Indeks Kejujuran: <b>${honestyStr}</b></div>
            <div class="toon-preset-row" style="margin-top:8px">
              <button type="button" id="pb-export-csv" class="toon-chip">⬇ Ekspor CSV Lokal</button>
              <button type="button" id="pb-clear-log" class="toon-chip">🗑 Bersihkan Log Lokal</button>
            </div>
          </div>
          <button type="button" id="pb-cfg-save" class="toon-submit-btn">💾 Simpan Pengaturan</button>
        </div>
      </div>
    </div>
  `;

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

  document.getElementById('pb-export-csv').onclick = async () => {
    const all = await listAnalyticsEvents();
    const csv = exportAnalyticsCsv(all);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `pet-battle-fsrs-analytics-${Date.now()}.csv`;
    a.click();
  };

  document.getElementById('pb-clear-log').onclick = async () => {
    await clearLocalAnalytics();
    closeDomOverlay();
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
