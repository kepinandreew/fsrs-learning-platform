// Fase 6: Unified Meta Scene — Toko Topi/Aura, Quest & Streak Harian, & Papan Peringkat (2 Orientations)
import Phaser from 'phaser';
import { PALETTE, FONTS } from '../data/palette.js';
import { SHOP_ITEMS } from '../data/items.js';
import { DAILY_QUEST_DEFS, syncDailyQuests } from '../logic/quests.js';
import { gameStore } from '../core/store.js';
import { PetBattleAPI } from '../core/api.js';
import { gameAudio } from '../core/audio.js';
import { createToonPanel, createGlossyButton } from '../ui/ToonWidgets.js';
import { createPetAvatar, createIslandDecor } from '../ui/PetAvatar.js';
import { burstParticles } from '../fx/BattleFX.js';

export class MetaScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MetaScene' });
  }

  init(data) {
    this._alive = true;
    this.tab = data?.tab || 'shop'; // 'shop' | 'quests' | 'ranks'
    this.note = '';
  }

  create() {
    this._alive = true;
    this.root = this.add.container(0, 0);
    this.scale.on('resize', this.renderScene, this);
    this.events.once('shutdown', () => {
      this._alive = false;
      this.scale.off('resize', this.renderScene, this);
    });
    this.renderScene();
    if (this.tab === 'ranks') this.refreshRanks();
  }

  async refreshRanks() {
    const lb = await PetBattleAPI.fetchLeaderboard(gameStore.state.selectedDeckId).catch(() => []);
    if (!this._alive) return;
    gameStore.patch({ leaderboard: lb });
    if (this.tab === 'ranks') this.renderScene();
  }

  renderScene() {
    if (!this._alive || !this.root) return;
    this.root.removeAll(true);
    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w;
    const st = gameStore.state;

    const bg = this.add.image(w / 2, h / 2, 'bg_hutan_zamrud');
    bg.setScale(Math.max(w / bg.width, h / bg.height)).setTint(0xfef3c7);
    const dim = this.add.rectangle(w / 2, h / 2, w, h, 0x0f172a, 0.35);
    this.root.add([bg, dim]);

    const backBtn = createGlossyButton(this, {
      x: 78, y: 42, w: 120, h: 64, color: 'grey', label: '← Pulau', fontSize: 17,
      onClick: () => this.scene.start('LauncherScene'),
    });
    const coinPill = createToonPanel(this, { x: w - (isPortrait ? 86 : 98), y: 42, w: isPortrait ? 140 : 168, h: 56, radius: 18, fill: 0xfefce8 });
    const coinTxt = this.add.text(coinPill.x, 42, `🪙 ${st.client.coins || 0}`, {
      fontFamily: FONTS.display, fontSize: '19px', fontStyle: 'bold', color: '#B45309',
    }).setOrigin(0.5);

    const tabs = [
      { id: 'shop', label: '🎩 Toko' },
      { id: 'quests', label: '📜 Quest' },
      { id: 'ranks', label: '🏆 Skor' },
    ];
    const tabGap = 10;
    const tabW = isPortrait
      ? Math.floor((w - 40 - tabGap * 2) / 3)
      : Math.min(175, Math.floor((w - 370 - tabGap * 2) / 3));
    const tabY = isPortrait ? 108 : 42;
    const tabCx = isPortrait ? w / 2 : Math.round((146 + (w - 196)) / 2);
    tabs.forEach((t, i) => {
      const b = createGlossyButton(this, {
        x: tabCx + (i - 1) * (tabW + tabGap),
        y: tabY,
        w: tabW,
        h: 64,
        color: this.tab === t.id ? 'yellow' : 'blue',
        label: t.label,
        fontSize: 17,
        onClick: () => {
          this.tab = t.id;
          this.note = '';
          this.renderScene();
          if (t.id === 'ranks') this.refreshRanks();
        },
      });
      this.root.add(b);
    });

    this.root.add([backBtn, coinPill, coinTxt]);

    if (this.tab === 'shop') this.renderShop(w, h, isPortrait);
    else if (this.tab === 'quests') this.renderQuests(w, h, isPortrait);
    else this.renderRanks(w, h, isPortrait);
  }

  renderShop(w, h, isPortrait) {
    const st = gameStore.state;
    const sideW = Math.min(320, Math.floor(w * 0.27));
    const previewX = isPortrait ? w / 2 : 24 + sideW / 2;
    const previewY = isPortrait ? 256 : h * 0.52;
    const pCard = createToonPanel(this, { x: previewX, y: previewY, w: isPortrait ? Math.min(640, w - 36) : sideW, h: isPortrait ? 195 : 420, radius: 24 });
    const avatar = createPetAvatar(this, {
      x: previewX - (isPortrait ? 130 : 0),
      y: previewY - (isPortrait ? 8 : 24),
      speciesId: st.client.speciesId,
      exp: st.exp,
      hatId: st.client.equipped?.hat || 'none',
      auraId: st.client.equipped?.aura || 'aura_none',
      pose: 'happy',
      maxSize: isPortrait ? 160 : 220,
    });
    const previewDecor = createIslandDecor(
      this,
      st.client.equipped?.decor || 'decor_none',
      previewX + (isPortrait ? -42 : 76),
      previewY + (isPortrait ? 38 : 36),
      isPortrait ? 0.68 : 0.78,
    );
    const noteTxt = this.add.text(previewX + (isPortrait ? 85 : 0), previewY + (isPortrait ? 0 : 148),
      this.note || 'Ketuk topi, aura, atau dekorasi pulau\nuntuk mencoba & membeli!', {
        fontFamily: FONTS.body, fontSize: '15px', fontStyle: 'bold', color: PALETTE.css.toonBrown, align: 'center',
        wordWrap: { width: isPortrait ? 280 : sideW - 32 },
      }).setOrigin(0.5);
    this.root.add([pCard, previewDecor, avatar, noteTxt]);

    // Grid of Shop Items (15 items -> 3 cols portrait & landscape)
    const cols = 3;
    const gx0 = isPortrait ? 18 : 24 + sideW + 20;
    const gridW = isPortrait ? Math.min(660, w - 36) : w - gx0 - 20;
    const gxStart = isPortrait ? w / 2 - gridW / 2 : gx0;
    const gy0 = isPortrait ? 372 : 108;
    const gap = 10;
    const cw = Math.floor((gridW - gap * (cols - 1)) / cols);
    const ch = isPortrait ? 82 : 78;

    const owned = st.client.ownedItems || ['none'];
    const eqHat = st.client.equipped?.hat || 'none';
    const eqAura = st.client.equipped?.aura || 'aura_none';
    const eqDecor = st.client.equipped?.decor || 'decor_none';

    SHOP_ITEMS.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const bx = gxStart + col * (cw + gap) + cw / 2;
      const by = gy0 + row * (ch + gap) + ch / 2;

      const isFree = item.cost === 0;
      const isOwned = isFree || owned.includes(item.id);
      const isEquipped = item.category === 'hat'
        ? eqHat === item.id
        : item.category === 'aura'
          ? eqAura === item.id
          : eqDecor === item.id;
      const btnColor = isEquipped ? 'green' : isOwned ? 'blue' : 'yellow';
      const status = isEquipped ? 'Dipakai ✓' : isOwned ? 'Pakai' : `🪙 ${item.cost}`;

      const btn = createGlossyButton(this, {
        x: bx, y: by, w: cw, h: Math.max(66, ch), color: btnColor,
        label: `${item.name}\n${status}`, fontSize: isPortrait ? 14 : 15,
        onClick: async () => {
          const curCoins = gameStore.state.client.coins || 0;
          const curOwned = [...(gameStore.state.client.ownedItems || ['none'])];
          if (!isOwned) {
            if (curCoins < item.cost) {
              gameAudio.playSoftHurt();
              this.note = `Koin belum cukup! Butuh ${item.cost} 🪙.`;
              this.renderScene();
              return;
            }
            curOwned.push(item.id);
            gameStore.patchClient({ coins: curCoins - item.cost, ownedItems: curOwned });
            burstParticles(this, previewX, previewY, PALETTE.actionGold, 18, 100);
          }
          const nextEq = { ...(gameStore.state.client.equipped || { hat: 'none', aura: 'aura_none', decor: 'decor_none' }) };
          if (item.category === 'hat') nextEq.hat = item.id;
          else if (item.category === 'aura') nextEq.aura = item.id;
          else nextEq.decor = item.id;
          gameStore.patchClient({ equipped: nextEq });
          gameAudio.playAttack(true);
          this.note = `${item.name} dipakai!`;
          gameStore.persistProgress();
          this.renderScene();
        },
      });
      this.root.add(btn);
    });
  }

  renderQuests(w, h, isPortrait) {
    const st = gameStore.state;
    const synced = syncDailyQuests(st.client.quests);
    const streakCount = st.client.streak?.count || 0;
    const cardW = Math.min(isPortrait ? 640 : 760, w - 36);
    const cardH = Math.min(isPortrait ? 680 : 510, h - (isPortrait ? 180 : 120));
    const cardY = (isPortrait ? 156 : 92) + cardH / 2;
    const panel = createToonPanel(this, { x: w / 2, y: cardY, w: cardW, h: cardH, radius: 28 });

    const head = this.add.text(w / 2, cardY - cardH / 2 + 44, `🔥 Streak Harian: ${streakCount} Hari Berturut-turut`, {
      fontFamily: FONTS.display, fontSize: isPortrait ? '22px' : '26px', fontStyle: 'bold', color: '#EA580C',
    }).setOrigin(0.5);
    this.root.add([panel, head]);

    DAILY_QUEST_DEFS.forEach((q, idx) => {
      const qy = cardY - cardH / 2 + 128 + idx * 108;
      const done = Boolean(synced.done[idx]);
      const val = Math.min(q.target, synced.prog?.[q.metric] || 0);
      const qCard = createToonPanel(this, {
        x: w / 2, y: qy, w: cardW - 56, h: 88, radius: 18,
        fill: done ? 0xdcfce7 : PALETTE.creamLight, stroke: done ? PALETTE.candyGreenDark : PALETTE.toonBrown, strokeWidth: 3, shadowAlpha: 0,
      });
      const qTxt = this.add.text(w / 2 - (cardW - 56) / 2 + 24, qy, `${done ? '✅' : '🎯'} ${q.title}\nProgres: ${val}/${q.target}  •  Hadiah: +${q.rewardCoins} 🪙`, {
        fontFamily: FONTS.body, fontSize: '17px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
      }).setOrigin(0, 0.5);
      this.root.add([qCard, qTxt]);
    });

    const allDone = synced.done.every((x) => x === 1);
    const chestBtn = createGlossyButton(this, {
      x: w / 2, y: cardY + cardH / 2 - 58, w: Math.min(420, cardW - 56), h: 72,
      color: allDone && !synced.claimed ? 'yellow' : 'grey',
      disabled: !allDone || synced.claimed,
      label: synced.claimed ? '🎁 Peti Harian Sudah Dibuka!' : allDone ? '🎁 BUKA PETI HARIAN (+80 🪙)!' : 'Selesaikan 3 Quest untuk Peti Harian',
      fontSize: 17,
      onClick: () => {
        const nextQuests = { ...synced, claimed: true };
        gameStore.patchClient({ coins: (gameStore.state.client.coins || 0) + 80, quests: nextQuests });
        gameStore.persistProgress();
        gameAudio.playVictory();
        burstParticles(this, w / 2, cardY + 120, PALETTE.actionGold, 28, 150);
        this.renderScene();
      },
    });
    this.root.add(chestBtn);
  }

  renderRanks(w, h, isPortrait) {
    const st = gameStore.state;
    const rows = Array.isArray(st.leaderboard) ? st.leaderboard.slice(0, 8) : [];
    const cardW = Math.min(isPortrait ? 640 : 740, w - 36);
    const cardH = Math.min(isPortrait ? 740 : 540, h - (isPortrait ? 180 : 120));
    const cardY = (isPortrait ? 156 : 92) + cardH / 2;
    const panel = createToonPanel(this, { x: w / 2, y: cardY, w: cardW, h: cardH, radius: 28 });
    const title = this.add.text(w / 2, cardY - cardH / 2 + 44, '🏆 Papan Peringkat Petualang', {
      fontFamily: FONTS.display, fontSize: '26px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);
    this.root.add([panel, title]);

    if (rows.length === 0) {
      const empty = this.add.text(w / 2, cardY, 'Belum ada skor tercatat di topik ini.', {
        fontFamily: FONTS.body, fontSize: '18px', fontStyle: 'bold', color: '#64748B',
      }).setOrigin(0.5);
      this.root.add(empty);
      return;
    }

    rows.forEach((r, idx) => {
      const ry = cardY - cardH / 2 + 104 + idx * 54;
      const isMe = (r.externalUserId && r.externalUserId === st.userId) || r.displayName === st.displayName;
      const rowCard = createToonPanel(this, {
        x: w / 2, y: ry, w: cardW - 56, h: 46, radius: 14,
        fill: isMe ? 0xfef08a : PALETTE.creamLight, stroke: isMe ? PALETTE.actionOrange : PALETTE.toonBrown, strokeWidth: 2.5, shadowAlpha: 0,
      });
      const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
      const leftTxt = this.add.text(w / 2 - (cardW - 56) / 2 + 20, ry, `${medal}  ${r.displayName || r.externalUserId || 'Petualang'}`, {
        fontFamily: FONTS.body, fontSize: '16px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
      }).setOrigin(0, 0.5);
      const rightTxt = this.add.text(w / 2 + (cardW - 56) / 2 - 20, ry, `${Number(r.points) || 0} Poin`, {
        fontFamily: FONTS.display, fontSize: '17px', fontStyle: 'bold', color: '#0F766E',
      }).setOrigin(1, 0.5);
      this.root.add([rowCard, leftTxt, rightTxt]);
    });
  }
}
