// Pet Battle v2 — Full-Screen Dual-Orientation Phaser 3 Entry (Landscape 1280x720 & Portrait 720x1280)
import Phaser from 'phaser';
import './style.css';
import { PreloadScene } from './scenes/PreloadScene.js';
import { LauncherScene } from './scenes/LauncherScene.js';
import { OnboardingScene } from './scenes/OnboardingScene.js';
import { WorldMapScene } from './scenes/WorldMapScene.js';
import { MetaScene } from './scenes/MetaScene.js';
import { DojoScene } from './scenes/DojoScene.js';
import { BattleScene } from './scenes/BattleScene.js';
import { BattleResultScene } from './scenes/BattleResultScene.js';

function showBootError(msg) {
  const el = document.getElementById('boot-status');
  if (el) {
    el.textContent = `Gagal memuat game: ${msg}`;
    el.style.color = '#BE123C';
  }
}
window.addEventListener('error', (e) => showBootError(e.message || 'Kesalahan skrip'));
window.addEventListener('unhandledrejection', (e) => showBootError(e.reason?.message || String(e.reason || 'Promise gagal')));

function getLogicalResolution() {
  const vw = Math.max(320, window.innerWidth || 1280);
  const vh = Math.max(320, window.innerHeight || 720);
  const isPortrait = vh > vw;
  if (isPortrait) {
    const h = Math.max(1080, Math.min(1600, Math.round(720 * (vh / vw))));
    return { width: 720, height: h };
  }
  const w = Math.max(960, Math.min(1600, Math.round(720 * (vw / vh))));
  return { width: w, height: 720 };
}

const initial = getLogicalResolution();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-root',
  width: initial.width,
  height: initial.height,
  backgroundColor: '#14281d',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [
    PreloadScene,
    LauncherScene,
    OnboardingScene,
    WorldMapScene,
    MetaScene,
    DojoScene,
    BattleScene,
    BattleResultScene,
  ],
});

let resizeTimer = null;
function syncGameSize() {
  const next = getLogicalResolution();
  if (game.scale.width !== next.width || game.scale.height !== next.height) {
    game.scale.setGameSize(next.width, next.height);
  }
  game.scale.refresh();
  game.scale.updateBounds();
}
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(syncGameSize, 60);
});
window.addEventListener('orientationchange', () => setTimeout(syncGameSize, 120));

// Expose store/game reference for Playwright automated testing & FSRS debugging
window.__PET_BATTLE_GAME__ = game;

game.events.once('ready', () => {
  game.scale.updateBounds();
  // Keep pointer coordinates accurate even after scroll, zoom, font load, or iframe layout shifts.
  game.canvas?.addEventListener('pointerdown', () => game.scale.updateBounds(), true);
  if (typeof ResizeObserver !== 'undefined') {
    const rootEl = document.getElementById('game-root');
    if (rootEl) new ResizeObserver(() => game.scale.refresh()).observe(rootEl);
  }
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => game.scale.updateBounds()).catch(() => {});
  }
  game.canvas?.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault();
    const root = document.getElementById('game-root');
    if (root && !document.getElementById('boot-splash')) {
      const div = document.createElement('div');
      div.id = 'boot-splash';
      div.innerHTML = '<div class="boot-card"><div class="boot-title">🔄 Memuat Ulang Layar...</div><div class="boot-sub">Konteks grafis terhenti, ketuk F5/Muat Ulang bila tidak lanjut otomatis.</div></div>';
      document.body.appendChild(div);
    }
  });
});
