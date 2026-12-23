// Fase 6: 6-Biome Adventure World Map Scene (2 Orientations, Stars 0-3, Sequential Unlock, Boss Preview)
import Phaser from 'phaser';
import { PALETTE, FONTS } from '../data/palette.js';
import { BIOMES } from '../data/biomes.js';
import { gameStore } from '../core/store.js';
import { createToonPanel, createGlossyButton } from '../ui/ToonWidgets.js';

export class WorldMapScene extends Phaser.Scene {
  constructor() {
    super({ key: 'WorldMapScene' });
  }

  init() {
    this._alive = true;
    this.selectedIdx = Math.min(gameStore.state.selectedBiomeIdx || 0, gameStore.state.client.unlockedStage || 0);
  }

  create() {
    this._alive = true;
    this.root = this.add.container(0, 0);
    this.scale.on('resize', this.renderMap, this);
    this.events.once('shutdown', () => {
      this._alive = false;
      this.scale.off('resize', this.renderMap, this);
    });
    this.renderMap();
  }

  renderMap() {
    if (!this._alive || !this.root) return;
    this.root.removeAll(true);
    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w;
    const st = gameStore.state;
    const unlocked = Math.max(0, Math.min(5, st.client.unlockedStage || 0));

    const bg = this.add.image(w / 2, h / 2, 'bg_hutan_zamrud');
    bg.setScale(Math.max(w / bg.width, h / bg.height)).setTint(0xbae6fd);
    const dim = this.add.rectangle(w / 2, h / 2, w, h, 0x0f172a, 0.35);
    this.root.add([bg, dim]);

    const backBtn = createGlossyButton(this, {
      x: 84, y: 44, w: 132, h: 64, color: 'grey', label: '← Pulau', fontSize: 18,
      onClick: () => this.scene.start('LauncherScene'),
    });
    const head = createToonPanel(this, { x: isPortrait ? w / 2 + 64 : w / 2, y: 44, w: isPortrait ? w - 190 : 460, h: 58, radius: 18 });
    const headTxt = this.add.text(head.x, 44, '🗺️ Peta Petualangan (6 Biome)', {
      fontFamily: FONTS.display, fontSize: isPortrait ? '19px' : '24px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);
    this.root.add([backBtn, head, headTxt]);

    // Winding 6-stage path
    const pts = isPortrait
      ? [
          { x: w * 0.28, y: h * 0.22 }, { x: w * 0.72, y: h * 0.27 },
          { x: w * 0.28, y: h * 0.38 }, { x: w * 0.72, y: h * 0.44 },
          { x: w * 0.28, y: h * 0.55 }, { x: w * 0.72, y: h * 0.61 },
        ]
      : [
          { x: w * 0.14, y: h * 0.44 }, { x: w * 0.28, y: h * 0.28 },
          { x: w * 0.43, y: h * 0.47 }, { x: w * 0.58, y: h * 0.28 },
          { x: w * 0.73, y: h * 0.47 }, { x: w * 0.87, y: h * 0.31 },
        ];

    const pathG = this.add.graphics();
    pathG.lineStyle(8, 0xfef3c7, 0.85);
    for (let i = 0; i < pts.length - 1; i++) {
      pathG.lineBetween(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
    }
    this.root.add(pathG);

    BIOMES.forEach((b, idx) => {
      const p = pts[idx];
      const isUnlocked = idx <= unlocked;
      const isSel = idx === this.selectedIdx;
      const stars = Number(st.client.stageStars?.[String(idx)]) || 0;

      const node = this.add.container(p.x, p.y);
      const circle = this.add.circle(0, 0, isSel ? 46 : 38, isUnlocked ? b.accentHex : 0x64748b, 1)
        .setStrokeStyle(5, isSel ? PALETTE.actionGold : PALETTE.toonBrown);
      const numTxt = this.add.text(0, -4, isUnlocked ? String(idx + 1) : '🔒', {
        fontFamily: FONTS.display, fontSize: '26px', fontStyle: 'bold', color: '#FFFFFF', stroke: PALETTE.css.toonBrown, strokeThickness: 5,
      }).setOrigin(0.5);
      const subTxt = this.add.text(0, 48, isUnlocked ? b.name : `${b.name}\nTerkunci`, {
        fontFamily: FONTS.body, fontSize: '13px', fontStyle: 'bold', color: '#FFFFFF',
        stroke: PALETTE.css.toonBrown, strokeThickness: 4, align: 'center',
      }).setOrigin(0.5, 0);
      node.add([circle, numTxt, subTxt]);

      if (isUnlocked) {
        for (let si = 0; si < 3; si++) {
          const sx = (si - 1) * 20;
          const sy = 76;
          const tex = si < stars ? 'star_full' : 'star_empty';
          if (this.textures.exists(tex)) {
            node.add(this.add.image(sx, sy, tex).setDisplaySize(18, 18));
          } else {
            node.add(this.add.text(sx, sy, si < stars ? '★' : '☆', {
              fontFamily: FONTS.display, fontSize: '15px', color: si < stars ? '#FACC15' : '#CBD5E1',
              stroke: PALETTE.css.toonBrown, strokeThickness: 3,
            }).setOrigin(0.5));
          }
        }
      }

      node.setSize(96, 110).setInteractive({ useHandCursor: true });
      node.on('pointerdown', () => {
        if (!isUnlocked) {
          this.showLockedNotice(idx, p.x, p.y);
          return;
        }
        this.selectedIdx = idx;
        gameStore.patch({ selectedBiomeIdx: idx });
        this.renderMap();
      });
      this.root.add(node);
    });

    // Selected Biome Boss Preview Card at bottom
    const sel = BIOMES[this.selectedIdx] || BIOMES[0];
    const cardW = Math.min(isPortrait ? 660 : 920, w - 36);
    const cardH = isPortrait ? 270 : 170;
    const cardY = isPortrait ? h - 165 : h - 115;
    const card = createToonPanel(this, { x: w / 2, y: cardY, w: cardW, h: cardH, radius: 24 });

    const bossKey = this.textures.exists(sel.boss.spriteKey) ? sel.boss.spriteKey : 'boss_raja_slime';
    const bossImg = this.add.image(w / 2 - cardW / 2 + 86, cardY - (isPortrait ? 45 : 0), bossKey);
    bossImg.setScale(Math.min(125 / bossImg.width, 125 / bossImg.height));
    if (sel.idx > 0 && bossKey === 'boss_raja_slime') bossImg.setTint(sel.skyTint);

    const goW = isPortrait ? cardW - 56 : Math.min(260, Math.floor(cardW * 0.30));
    const infoX = isPortrait ? w / 2 + 45 : Math.round((w / 2 - cardW / 2 + 160 + (w / 2 + cardW / 2 - goW - 36)) / 2);
    const infoW = isPortrait ? cardW - 190 : Math.max(240, cardW - 180 - goW - 30);
    const infoTxt = this.add.text(infoX, cardY - (isPortrait ? 46 : 4),
      `Stage ${sel.idx + 1}: ${sel.name}\nBoss: ${sel.boss.name} (${sel.boss.maxHp} HP • Elemen ${sel.boss.element})`, {
        fontFamily: FONTS.display, fontSize: isPortrait ? '20px' : '21px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
        wordWrap: { width: infoW }, align: 'center',
      }).setOrigin(0.5);

    const goBtn = createGlossyButton(this, {
      x: isPortrait ? w / 2 : w / 2 + cardW / 2 - goW / 2 - 22,
      y: isPortrait ? cardY + 68 : cardY,
      w: goW,
      h: 74,
      color: 'yellow',
      label: '⚔️ SERANG STAGE INI!',
      fontSize: 20,
      onClick: () => {
        gameStore.patch({ selectedBiomeIdx: sel.idx });
        this.scene.start('BattleScene', { biomeIdx: sel.idx });
      },
    });

    this.root.add([card, bossImg, infoTxt, goBtn]);
  }

  showLockedNotice(idx, x, y) {
    if (!this._alive || !this.root) return;
    const tip = this.add.text(Math.max(115, Math.min(this.scale.width - 115, x)), Math.max(96, y - 58),
      `🔒 Menang di Stage ${idx} dulu!`, {
        fontFamily: FONTS.body, fontSize: '14px', fontStyle: 'bold', color: '#FEF08A',
        backgroundColor: '#1E293B', padding: { x: 10, y: 5 },
      }).setOrigin(0.5).setDepth(60);
    this.tweens.add({
      targets: tip,
      y: tip.y - 22,
      alpha: 0,
      duration: 1100,
      ease: 'Cubic.easeOut',
      onComplete: () => tip.destroy(),
    });
  }
}
