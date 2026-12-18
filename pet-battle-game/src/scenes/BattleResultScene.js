// Vertical Slice Post-Battle Result & Evolution Notice Scene (Supports 1280x720 & 720x1280)
import Phaser from 'phaser';
import { PALETTE, FONTS } from '../data/palette.js';
import { gameStore } from '../core/store.js';
import { createToonPanel, createGlossyButton } from '../ui/ToonWidgets.js';
import { burstParticles } from '../fx/BattleFX.js';

export class BattleResultScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BattleResultScene' });
  }

  init(data) {
    this._alive = true;
    this.result = data || {};
  }

  create() {
    this._alive = true;
    this.root = this.add.container(0, 0);
    this.scale.on('resize', this.renderResult, this);
    this.events.once('shutdown', () => {
      this._alive = false;
      this.scale.off('resize', this.renderResult, this);
    });
    this.renderResult();
  }

  resolvePetTex(won) {
    const sp = gameStore.state.client.speciesId;
    const prefix = sp === 'water' ? 'aquamon_lv1' : sp === 'leaf' ? 'leafmon_lv1' : 'ignimon_lv1';
    const wanted = `${prefix}_${won ? 'happy' : 'idle'}`;
    if (this.textures.exists(wanted)) return wanted;
    if (this.textures.exists(`${prefix}_idle`)) return `${prefix}_idle`;
    return won && this.textures.exists('ignimon_lv1_happy') ? 'ignimon_lv1_happy' : 'ignimon_lv1_idle';
  }

  renderResult() {
    if (!this.root || !this._alive) return;
    this.root.removeAll(true);

    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w;
    const r = this.result;
    const won = Boolean(r.won);
    const accPct = r.total > 0 ? Math.round((r.correct / r.total) * 100) : 0;

    const bg = this.add.image(w / 2, h / 2, 'bg_hutan_zamrud');
    bg.setScale(Math.max(w / bg.width, h / bg.height));
    const shade = this.add.rectangle(w / 2, h / 2, w, h, 0x0f172a, 0.45);
    this.root.add([bg, shade]);

    const cardW = isPortrait ? Math.min(640, w - 36) : 720;
    const cardH = isPortrait ? 780 : 600;
    const cx = w / 2;
    const cy = h / 2;
    const panel = createToonPanel(this, { x: cx, y: cy, w: cardW, h: cardH, radius: 28 });
    this.root.add(panel);

    // 1..3 Kenney CC0 Stars
    const starCount = Math.max(1, Math.min(3, Number(r.stars) || 1));
    for (let i = 0; i < 3; i++) {
      const sx = cx + (i - 1) * 78;
      const sy = cy - cardH / 2 + 64;
      const spr = this.add.image(sx, sy, i < starCount ? 'star_full' : 'star_empty').setDisplaySize(64, 64);
      if (i < starCount) {
        spr.setScale(0.2);
        this.tweens.add({ targets: spr, scale: 0.52, duration: 320, delay: i * 130, ease: 'Back.easeOut' });
      }
      this.root.add(spr);
    }

    const headline = r.evolved
      ? `✨ EVOLUSI TERBUKA: ${r.evoInfo?.name?.toUpperCase()}!`
      : won
        ? '🏆 Pertarungan Menang!'
        : '💪 Monstermu Istirahat Dulu!';
    const titleTxt = this.add.text(cx, cy - cardH / 2 + 124, headline, {
      fontFamily: FONTS.display,
      fontSize: isPortrait ? '28px' : '32px',
      fontStyle: 'bold',
      color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);

    const petSpr = this.add.image(cx, cy - 36, this.resolvePetTex(won));
    const pScale = Math.min(220 / petSpr.width, 220 / petSpr.height);
    petSpr.setScale(pScale);
    this.tweens.add({ targets: petSpr, y: cy - 48, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (won) burstParticles(this, cx, cy - 50, PALETTE.actionGold, 22, 140);

    const statsLine = `Akurasi: ${r.correct || 0}/${r.total || 0} (${accPct}%)  •  +${r.coinsEarned || 0} 🪙  •  +${r.expEarned || 0} EXP  •  Combo Maks: x${r.bestCombo || 0}`;
    const statsTxt = this.add.text(cx, cy + 104, statsLine, {
      fontFamily: FONTS.body,
      fontSize: isPortrait ? '17px' : '18px',
      fontStyle: 'bold',
      color: '#1E293B',
      wordWrap: { width: cardW - 48 },
      align: 'center',
    }).setOrigin(0.5);

    const sum = r.selectorSummary || { P: 0, V: 0, F: 0 };
    const vChecked = Array.isArray(r.spotCheckResults) ? r.spotCheckResults : [];
    const vProven = vChecked.filter((v) => v.proven).length;
    const labNote = vChecked.length > 0
      ? `Penguji Cerdas: P=${sum.P} • V=${sum.V} (${vProven}/${vChecked.length} klaim terbukti) • Pace m=${r.nextPaceM ?? 1.25}`
      : `Penguji Cerdas: P=${sum.P} • V=${sum.V} • F=${sum.F} • Pace m=${r.nextPaceM ?? 1.25}`;
    const labTxt = this.add.text(cx, cy + 148, labNote, {
      fontFamily: FONTS.body,
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#0F766E',
    }).setOrigin(0.5);

    const btnY = cy + cardH / 2 - 68;
    const btnW = isPortrait ? Math.floor((cardW - 64) / 2) : 250;
    const replayBtn = createGlossyButton(this, {
      x: cx - btnW / 2 - 12,
      y: btnY,
      w: btnW,
      h: 72,
      color: 'yellow',
      label: '⚔️ Main Lagi',
      fontSize: 22,
      onClick: () => this.scene.start('BattleScene', { biomeIdx: r.biomeIdx || 0 }),
    });
    const hubBtn = createGlossyButton(this, {
      x: cx + btnW / 2 + 12,
      y: btnY,
      w: btnW,
      h: 72,
      color: 'blue',
      label: '🏝️ Pulau Monster',
      fontSize: 22,
      onClick: () => this.scene.start('LauncherScene'),
    });

    this.root.add([titleTxt, petSpr, statsTxt, labTxt, replayBtn, hubBtn]);
  }
}
