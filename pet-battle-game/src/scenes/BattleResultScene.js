// Fase 5: Post-Battle Result, Reward Chest, & Skippable Evolution Cinematic (2 Orientations)
import Phaser from 'phaser';
import { PALETTE, FONTS } from '../data/palette.js';
import { gameStore } from '../core/store.js';
import { gameAudio } from '../core/audio.js';
import { createToonPanel, createGlossyButton } from '../ui/ToonWidgets.js';
import { createPetAvatar } from '../ui/PetAvatar.js';
import { burstParticles } from '../fx/BattleFX.js';

export class BattleResultScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BattleResultScene' });
  }

  init(data) {
    this._alive = true;
    this.result = data || {};
    this.showingEvo = Boolean(this.result.evolved);
    this.evoUnlocked = false;
    this.chestOpened = false;
    this.chestCoins = 0;
    this._lastW = 0;
    this._lastH = 0;
  }

  create() {
    this._alive = true;
    this.root = this.add.container(0, 0);
    this.onResize = () => {
      if (!this._alive) return;
      if (this.scale.width === this._lastW && this.scale.height === this._lastH) return;
      this.renderScene();
    };
    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => {
      this._alive = false;
      this.scale.off('resize', this.onResize, this);
    });
    this.renderScene();
  }

  renderScene() {
    if (!this.root || !this._alive) return;
    this._lastW = this.scale.width;
    this._lastH = this.scale.height;
    this.root.removeAll(true);
    if (this.showingEvo) this.renderEvolutionCinematic();
    else this.renderResult();
  }

  renderEvolutionCinematic() {
    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w;
    const st = gameStore.state;
    const evo = this.result.evoInfo;

    const bg = this.add.rectangle(w / 2, h / 2, w, h, 0x0f172a, 1);
    const glow = this.add.circle(w / 2, h / 2 - 24, isPortrait ? 175 : 210, evo?.sparkHex || PALETTE.actionGold, 0.28);
    this.tweens.add({ targets: glow, scale: 1.28, alpha: 0.48, duration: 750, yoyo: true, repeat: -1 });

    const title = this.add.text(w / 2, isPortrait ? h * 0.16 : 74, '✨ EVOLUSI BARU TERBUKA! ✨', {
      fontFamily: FONTS.display, fontSize: isPortrait ? '30px' : '38px', fontStyle: 'bold', color: '#FEF08A',
      stroke: PALETTE.css.toonBrown, strokeThickness: 6,
    }).setOrigin(0.5);

    const avatar = createPetAvatar(this, {
      x: w / 2, y: h / 2 - 20, speciesId: st.client.speciesId, exp: st.exp,
      hatId: st.client.equipped?.hat || 'none', auraId: st.client.equipped?.aura || 'aura_none',
      pose: 'happy', maxSize: isPortrait ? 260 : 300,
    });
    avatar.setScale(0.25);
    this.tweens.add({
      targets: avatar,
      scaleX: 1,
      scaleY: 1,
      duration: 650,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (this._alive) burstParticles(this, w / 2, h / 2 - 20, evo?.sparkHex || PALETTE.actionGold, 32, 180);
      },
    });

    const sub = this.add.text(w / 2, h / 2 + (isPortrait ? 185 : 170),
      `Selamat! Monstermu berevolusi menjadi\n${evo?.name || 'Raja Evolusi'} (${evo?.title || ''})!`, {
        fontFamily: FONTS.display, fontSize: isPortrait ? '22px' : '26px', fontStyle: 'bold', color: '#FFFFFF', align: 'center',
      }).setOrigin(0.5);

    const contBtn = createGlossyButton(this, {
      x: w / 2, y: h - 78, w: 300, h: 72, color: 'yellow', label: '🎁 Lanjut ke Hadiah!', fontSize: 22,
      onClick: () => {
        this.showingEvo = false;
        this.renderScene();
      },
    });
    contBtn.setVisible(this.evoUnlocked);
    if (!this.evoUnlocked) {
      this.time.delayedCall(1500, () => {
        this.evoUnlocked = true;
        if (this._alive && contBtn.scene) contBtn.setVisible(true);
      });
    }

    this.root.add([bg, glow, title, avatar, sub, contBtn]);
  }

  renderResult() {
    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w;
    const r = this.result;
    const st = gameStore.state;
    const won = Boolean(r.won);
    const accPct = r.total > 0 ? Math.round((r.correct / r.total) * 100) : 0;

    const bg = this.add.image(w / 2, h / 2, 'bg_hutan_zamrud');
    bg.setScale(Math.max(w / bg.width, h / bg.height));
    const shade = this.add.rectangle(w / 2, h / 2, w, h, 0x0f172a, 0.45);
    this.root.add([bg, shade]);

    const cardW = isPortrait ? Math.min(640, w - 36) : Math.min(760, w - 48);
    const cardH = Math.min(isPortrait ? 820 : 610, h - 48);
    const cx = w / 2;
    const cy = h / 2;
    const panel = createToonPanel(this, { x: cx, y: cy, w: cardW, h: cardH, radius: 28 });
    this.root.add(panel);

    const starCount = Math.max(1, Math.min(3, Number(r.stars) || 1));
    for (let i = 0; i < 3; i++) {
      const sx = cx + (i - 1) * 78;
      const sy = cy - cardH / 2 + 60;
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
    const titleTxt = this.add.text(cx, cy - cardH / 2 + 118, headline, {
      fontFamily: FONTS.display, fontSize: isPortrait ? '24px' : '30px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
      wordWrap: { width: cardW - 44 }, align: 'center',
    }).setOrigin(0.5);

    const avatar = createPetAvatar(this, {
      x: cx, y: cy - 52, speciesId: st.client.speciesId, exp: st.exp,
      hatId: st.client.equipped?.hat || 'none', auraId: st.client.equipped?.aura || 'aura_none',
      pose: won ? 'happy' : 'idle', maxSize: 205,
    });
    this.tweens.add({ targets: avatar, y: cy - 64, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (won) burstParticles(this, cx, cy - 55, PALETTE.actionGold, 20, 130);

    const statsLine = `Akurasi: ${r.correct || 0}/${r.total || 0} (${accPct}%)  •  +${(r.coinsEarned || 0) + this.chestCoins} 🪙  •  +${r.expEarned || 0} EXP  •  Combo: x${r.bestCombo || 0}`;
    const statsTxt = this.add.text(cx, cy + 72, statsLine, {
      fontFamily: FONTS.body, fontSize: isPortrait ? '16px' : '18px', fontStyle: 'bold', color: '#1E293B',
      wordWrap: { width: cardW - 48 }, align: 'center',
    }).setOrigin(0.5);

    const sum = r.selectorSummary || { P: 0, V: 0, F: 0 };
    const vChecked = Array.isArray(r.spotCheckResults) ? r.spotCheckResults : [];
    const vProven = vChecked.filter((v) => v.proven).length;
    const labNote = vChecked.length > 0
      ? `Penguji Cerdas: P=${sum.P} • V=${sum.V} (${vProven}/${vChecked.length} klaim terbukti) • Pace m=${r.nextPaceM ?? 1.25}`
      : `Penguji Cerdas: P=${sum.P} • V=${sum.V} • F=${sum.F} • Pace m=${r.nextPaceM ?? 1.25}`;
    const labTxt = this.add.text(cx, cy + 112, labNote, {
      fontFamily: FONTS.body, fontSize: '14px', fontStyle: 'bold', color: '#0F766E',
    }).setOrigin(0.5);

    // Interactive Bonus Treasure Chest (§9.9)
    const chestBtn = createGlossyButton(this, {
      x: cx, y: cy + 166, w: Math.min(440, cardW - 48), h: 68,
      color: this.chestOpened ? 'grey' : 'green',
      disabled: this.chestOpened,
      label: this.chestOpened ? `🎁 Peti Dibuka: +${this.chestCoins} 🪙 Bonus!` : '🎁 KETUK UNTUK BUKA PETI HADIAH!',
      fontSize: 18,
      onClick: () => {
        if (this.chestOpened) return;
        this.chestOpened = true;
        this.chestCoins = won ? 25 : 15;
        gameStore.patchClient({ coins: (gameStore.state.client.coins || 0) + this.chestCoins });
        gameStore.persistProgress();
        gameAudio.playVictory();
        burstParticles(this, cx, cy + 172, PALETTE.actionGold, 24, 130);
        this.renderScene();
      },
    });

    const btnY = cy + cardH / 2 - 58;
    const btnGap = 10;
    const triW = Math.floor((cardW - 48 - btnGap * 2) / 3);
    const btnFont = triW < 185 ? 16 : 18;
    const replayBtn = createGlossyButton(this, {
      x: cx - triW - btnGap, y: btnY, w: triW, h: 68, color: 'yellow', label: '⚔️ Main Lagi', fontSize: btnFont,
      onClick: () => this.scene.start('BattleScene', { biomeIdx: r.biomeIdx || 0 }),
    });
    const mapBtn = createGlossyButton(this, {
      x: cx, y: btnY, w: triW, h: 68, color: 'green', label: '🗺️ Peta', fontSize: btnFont,
      onClick: () => this.scene.start('WorldMapScene'),
    });
    const hubBtn = createGlossyButton(this, {
      x: cx + triW + btnGap, y: btnY, w: triW, h: 68, color: 'blue', label: '🏝️ Pulau', fontSize: btnFont,
      onClick: () => this.scene.start('LauncherScene'),
    });

    this.root.add([titleTxt, avatar, statsTxt, labTxt, chestBtn, replayBtn, mapBtn, hubBtn]);
  }
}
