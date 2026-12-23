import Phaser from 'phaser';
import { PALETTE, FONTS } from '../data/palette.js';
import { gameAudio } from '../core/audio.js';
import { ensureProceduralEnemyTextures } from '../ui/EnemyArt.js';

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super({ key: 'PreloadScene' });
  }

  preload() {
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;

    const bg = this.add.graphics();
    bg.fillGradientStyle(0x7dd3fc, 0x7dd3fc, 0xfde68a, 0xfda4af, 1);
    bg.fillRect(0, 0, width, height);

    const card = this.add.graphics();
    const bw = Math.min(460, width - 48);
    card.fillStyle(PALETTE.creamBg, 0.96);
    card.fillRoundedRect(cx - bw / 2, cy - 82, bw, 164, 24);
    card.lineStyle(5, PALETTE.toonBrown, 1);
    card.strokeRoundedRect(cx - bw / 2, cy - 82, bw, 164, 24);

    this.add.text(cx, cy - 36, '🏝️ Memuat Pulau Monster...', {
      fontFamily: FONTS.display,
      fontSize: '26px',
      fontStyle: 'bold',
      color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);

    const barBg = this.add.graphics();
    barBg.fillStyle(0xe2e8f0, 1);
    barBg.fillRoundedRect(cx - (bw - 64) / 2, cy + 12, bw - 64, 26, 13);
    barBg.lineStyle(3, PALETTE.toonBrown, 1);
    barBg.strokeRoundedRect(cx - (bw - 64) / 2, cy + 12, bw - 64, 26, 13);

    const barFill = this.add.graphics();
    this.load.on('progress', (val) => {
      barFill.clear();
      const fw = Math.max(24, (bw - 70) * val);
      barFill.fillStyle(PALETTE.actionOrange, 1);
      barFill.fillRoundedRect(cx - (bw - 64) / 2 + 3, cy + 15, fw, 20, 10);
    });

    const rawBase =
      (typeof window !== 'undefined' && window.PET_BATTLE_ASSET_BASE) ||
      import.meta.env.BASE_URL ||
      './';
    const assetBase = `${rawBase.endsWith('/') ? rawBase : `${rawBase}/`}assets`;

    // Core Kenney CC0 UI Sprites
    ['yellow', 'blue', 'green', 'red', 'grey'].forEach((col) => {
      this.load.image(`btn_${col}`, `${assetBase}/ui/btn_${col}.png`);
      this.load.image(`sq_${col}`, `${assetBase}/ui/sq_${col}.png`);
    });
    ['yellow', 'blue', 'green', 'red', 'grey'].forEach((col) => {
      this.load.image(`bar_${col}`, `${assetBase}/ui/bar_${col}.png`);
    });
    this.load.image('star_full', `${assetBase}/ui/star.png`);
    this.load.image('star_empty', `${assetBase}/ui/star_empty.png`);
    this.load.image('badge_check', `${assetBase}/ui/badge_check.png`);
    this.load.image('badge_cross', `${assetBase}/ui/badge_cross.png`);
    this.load.image('icon_play', `${assetBase}/ui/icon_play.png`);
    this.load.image('icon_repeat', `${assetBase}/ui/icon_repeat.png`);

    // Biome Backgrounds & Monsters (6 Biomes + 3 Species x 3 Evolution Stages)
    this.load.image('bg_hutan_zamrud', `${assetBase}/biomes/hutan_zamrud_bg.jpg`);
    this.load.image('bg_pantai_kristal', `${assetBase}/biomes/pantai_kristal_bg.jpg`);
    this.load.image('bg_gurun_emas', `${assetBase}/biomes/gurun_emas_bg.jpg`);
    this.load.image('bg_gunung_salju', `${assetBase}/biomes/gunung_salju_bg.jpg`);
    this.load.image('bg_tebing_senja', `${assetBase}/biomes/tebing_senja_bg.jpg`);
    this.load.image('bg_kastil_bintang', `${assetBase}/biomes/kastil_bintang_bg.jpg`);

    this.load.image('ignimon_lv1_idle', `${assetBase}/monsters/ignimon_lv1_idle.png`);
    this.load.image('ignimon_lv1_attack', `${assetBase}/monsters/ignimon_lv1_attack.png`);
    this.load.image('ignimon_lv1_hurt', `${assetBase}/monsters/ignimon_lv1_hurt.png`);
    this.load.image('ignimon_lv1_happy', `${assetBase}/monsters/ignimon_lv1_happy.png`);
    this.load.image('ignimon_lv2_idle', `${assetBase}/monsters/ignimon_lv2_idle.png`);
    this.load.image('ignimon_lv3_idle', `${assetBase}/monsters/ignimon_lv3_idle.png`);

    this.load.image('aquamon_lv1_idle', `${assetBase}/monsters/aquamon_lv1_idle.png`);
    this.load.image('aquamon_lv2_idle', `${assetBase}/monsters/aquamon_lv2_idle.png`);
    this.load.image('aquamon_lv3_idle', `${assetBase}/monsters/aquamon_lv3_idle.png`);

    this.load.image('leafmon_lv1_idle', `${assetBase}/monsters/leafmon_lv1_idle.png`);
    this.load.image('leafmon_lv2_idle', `${assetBase}/monsters/leafmon_lv2_idle.png`);
    this.load.image('leafmon_lv3_idle', `${assetBase}/monsters/leafmon_lv3_idle.png`);

    this.load.image('enemy_jamur_hutan', `${assetBase}/monsters/jamur_hutan_idle.png`);
    this.load.image('boss_raja_slime', `${assetBase}/monsters/raja_slime_idle.png`);

    // Kenney CC0 Interface SFX
    this.load.audio('sfx_click', `${assetBase}/audio/click-a.ogg`);
    this.load.audio('sfx_tap', `${assetBase}/audio/tap-a.ogg`);
    this.load.audio('sfx_switch', `${assetBase}/audio/switch-a.ogg`);
    this.load.on('loaderror', (file) => {
      console.warn('Asset gagal dimuat:', file?.key || file?.src);
    });
  }

  create() {
    ensureProceduralEnemyTextures(this);
    gameAudio.bindPhaserSound(this);
    this.scene.start('LauncherScene');
  }
}
