// Fase 2: Onboarding Scene — 3 Starter Eggs Hatching + 3-Step Kid-Friendly Tour (§9.4, zero fake FSRS calls)
import Phaser from 'phaser';
import { PALETTE, FONTS } from '../data/palette.js';
import { SPECIES } from '../data/species.js';
import { gameStore } from '../core/store.js';
import { gameAudio } from '../core/audio.js';
import { createToonPanel, createGlossyButton } from '../ui/ToonWidgets.js';
import { createPetAvatar } from '../ui/PetAvatar.js';
import { burstParticles } from '../fx/BattleFX.js';

export class OnboardingScene extends Phaser.Scene {
  constructor() {
    super({ key: 'OnboardingScene' });
  }

  init() {
    this._alive = true;
    this.step = 'PICK_EGG';
    this.chosenId = gameStore.state.client.speciesId || 'fire';
    this._lastW = 0;
    this._lastH = 0;
  }

  create() {
    this._alive = true;
    this.root = this.add.container(0, 0);
    this.onResize = () => {
      if (!this._alive) return;
      if (this.scale.width === this._lastW && this.scale.height === this._lastH) return;
      this.renderStep();
    };
    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => {
      this._alive = false;
      this.scale.off('resize', this.onResize, this);
    });
    this.renderStep();
  }

  renderStep() {
    if (!this._alive || !this.root) return;
    this._lastW = this.scale.width;
    this._lastH = this.scale.height;
    this.root.removeAll(true);
    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w;

    const bg = this.add.image(w / 2, h / 2, 'bg_hutan_zamrud');
    bg.setScale(Math.max(w / bg.width, h / bg.height));
    const dim = this.add.rectangle(w / 2, h / 2, w, h, 0x0f172a, 0.35);
    this.root.add([bg, dim]);

    if (this.step === 'PICK_EGG') this.renderPickEgg(w, h, isPortrait);
    else if (this.step === 'HATCHED') this.renderHatched(w, h, isPortrait);
    else this.renderTour(w, h, isPortrait);
  }

  drawEggGraphics(g, colorHex, spotHex) {
    g.fillStyle(colorHex, 1).lineStyle(5, PALETTE.toonBrown, 1);
    g.fillEllipse(0, 6, 110, 140).strokeEllipse(0, 6, 110, 140);
    g.fillStyle(spotHex, 0.85);
    g.fillCircle(-20, -18, 12).fillCircle(22, 16, 15).fillCircle(-12, 34, 9);
    g.fillStyle(0xffffff, 0.4).fillEllipse(-18, -32, 18, 28);
  }

  renderPickEgg(w, h, isPortrait) {
    const panelW = Math.min(isPortrait ? 660 : 880, w - 36);
    const panelH = Math.min(isPortrait ? 840 : 540, h - 48);
    const panel = createToonPanel(this, { x: w / 2, y: h / 2, w: panelW, h: panelH, radius: 28 });
    const title = this.add.text(w / 2, h / 2 - panelH / 2 + 52, '🥚 Pilih Telur Monster Pertamamu!', {
      fontFamily: FONTS.display, fontSize: isPortrait ? '26px' : '32px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
      wordWrap: { width: panelW - 44 }, align: 'center',
    }).setOrigin(0.5);
    const sub = this.add.text(w / 2, h / 2 - panelH / 2 + 96, 'Ketuk salah satu telur ajaib untuk menetaskannya!', {
      fontFamily: FONTS.body, fontSize: '18px', fontStyle: 'bold', color: '#475569',
      wordWrap: { width: panelW - 44 }, align: 'center',
    }).setOrigin(0.5);
    this.root.add([panel, title, sub]);

    const eggs = [
      { id: 'fire', name: 'Telur Api\n(Ignimon)', fill: 0xfb923c, spot: 0xfde047, col: 'yellow' },
      { id: 'water', name: 'Telur Air\n(Aquamon)', fill: 0x38bdf8, spot: 0xe0f2fe, col: 'blue' },
      { id: 'leaf', name: 'Telur Daun\n(Leafmon)', fill: 0x4ade80, spot: 0xfef08a, col: 'green' },
    ];

    const eggSpread = Math.round((panelW - 80) / 3);
    eggs.forEach((eg, idx) => {
      const ex = isPortrait ? w / 2 : w / 2 + (idx - 1) * eggSpread;
      const ey = isPortrait ? h / 2 - 140 + idx * 210 : h / 2 + 24;

      const wrap = this.add.container(ex, ey);
      const eggG = this.add.graphics();
      this.drawEggGraphics(eggG, eg.fill, eg.spot);
      const lbl = this.add.text(0, isPortrait ? 88 : 104, eg.name, {
        fontFamily: FONTS.display, fontSize: '20px', fontStyle: 'bold', color: PALETTE.css.toonBrown, align: 'center',
      }).setOrigin(0.5);
      wrap.add([eggG, lbl]);

      this.tweens.add({
        targets: eggG,
        angle: idx % 2 === 0 ? 5 : -5,
        duration: 420 + idx * 70,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      wrap.setSize(180, 210).setInteractive({ useHandCursor: true });
      wrap.on('pointerdown', () => this.hatchEgg(eg.id, wrap, ex, ey, eg.spot));
      this.root.add(wrap);
    });
  }

  hatchEgg(speciesId, wrap, x, y, sparkHex) {
    if (this.step !== 'PICK_EGG') return;
    this.step = 'HATCHING';
    this.chosenId = speciesId;
    gameAudio.playUltimate();
    gameStore.patchClient({ speciesId });

    this.tweens.add({
      targets: wrap,
      scaleX: 1.25,
      scaleY: 0.85,
      duration: 120,
      yoyo: true,
      repeat: 2,
      onComplete: () => {
        if (!this._alive) return;
        burstParticles(this, x, y, sparkHex, 28, 150);
        this.step = 'HATCHED';
        this.renderStep();
      },
    });
  }

  renderHatched(w, h, isPortrait) {
    const sp = SPECIES[this.chosenId] || SPECIES.fire;
    const panelW = isPortrait ? Math.min(620, w - 36) : 680;
    const panelH = isPortrait ? 640 : 500;
    const panel = createToonPanel(this, { x: w / 2, y: h / 2, w: panelW, h: panelH, radius: 28 });

    const title = this.add.text(w / 2, h / 2 - panelH / 2 + 54, `🎉 Hore! ${sp.stages[0].name} Menetas!`, {
      fontFamily: FONTS.display, fontSize: '30px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);

    const avatar = createPetAvatar(this, {
      x: w / 2, y: h / 2 - 20, speciesId: this.chosenId, exp: 0, pose: 'happy', maxSize: 230,
    });
    this.tweens.add({ targets: avatar, y: h / 2 - 34, duration: 800, yoyo: true, repeat: -1 });
    burstParticles(this, w / 2, h / 2 - 20, sp.sparkHex, 24, 140);

    const desc = this.add.text(w / 2, h / 2 + 124, `Elemen ${sp.element} • Jurus Ultimate: ${sp.ultName}`, {
      fontFamily: FONTS.body, fontSize: '18px', fontStyle: 'bold', color: '#0F766E',
    }).setOrigin(0.5);

    const nextBtn = createGlossyButton(this, {
      x: w / 2, y: h / 2 + panelH / 2 - 66, w: Math.min(360, panelW - 48), h: 72, color: 'yellow', label: '📖 Cara Main (3 Langkah)', fontSize: 20,
      onClick: () => {
        this.tourIdx = 0;
        this.step = 'TOUR';
        this.renderStep();
      },
    });
    this.root.add([panel, title, avatar, desc, nextBtn]);
  }

  renderTour(w, h, isPortrait) {
    const tips = [
      { icon: '⚡', title: '1. Latihan di Dojo Flashcard', desc: 'Balik kartu kosakata & nilai sejujurnya!\nSetiap kartu mengisi ⚡ Mana Ultimate & EXP evolusi.' },
      { icon: '⚔️', title: '2. Bertarung di 6 Biome', desc: 'Jawab soal Pilihan Ganda secepatnya untuk\nserangan Critical & aktifkan Jurus Ultimate!' },
      { icon: '🏆', title: '3. Kumpulkan Koin & Berevolusi', desc: 'Buka 6 stage, beli topi/aura keren di Toko,\ndan evolusikan monstermu hingga Lv.3!' },
    ];
    const t = tips[this.tourIdx || 0];
    const panelW = isPortrait ? Math.min(620, w - 36) : 680;
    const panelH = isPortrait ? 560 : 440;
    const panel = createToonPanel(this, { x: w / 2, y: h / 2, w: panelW, h: panelH, radius: 28 });

    const avatar = createPetAvatar(this, {
      x: w / 2, y: h / 2 - 90, speciesId: this.chosenId, exp: 0, pose: 'idle', maxSize: 165,
    });
    const title = this.add.text(w / 2, h / 2 + 18, `${t.icon} ${t.title}`, {
      fontFamily: FONTS.display, fontSize: '26px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);
    const desc = this.add.text(w / 2, h / 2 + 80, t.desc, {
      fontFamily: FONTS.body, fontSize: '18px', fontStyle: 'bold', color: '#334155',
      wordWrap: { width: panelW - 60 }, align: 'center',
    }).setOrigin(0.5);

    const isLast = (this.tourIdx || 0) >= tips.length - 1;
    const btn = createGlossyButton(this, {
      x: w / 2, y: h / 2 + panelH / 2 - 64, w: Math.min(360, panelW - 48), h: 72, color: isLast ? 'green' : 'yellow',
      label: isLast ? '🏝️ Ke Pulau Monster!' : 'Lanjut →', fontSize: 22,
      onClick: () => {
        if (!isLast) {
          this.tourIdx = (this.tourIdx || 0) + 1;
          this.renderStep();
        } else {
          gameStore.patchClient({ tutorial: true });
          gameStore.persistProgress();
          this.scene.start('LauncherScene');
        }
      },
    });

    this.root.add([panel, avatar, title, desc, btn]);
  }
}
