// Fase 2 & 6: Interactive Monster Island Hub (Time-of-day sky, Pet speech & pats, Buku Misi, Map, Dojo, Shop, Quests, Ranks)
import Phaser from 'phaser';
import { PALETTE, FONTS } from '../data/palette.js';
import { BIOMES } from '../data/biomes.js';
import { gameStore } from '../core/store.js';
import { PetBattleAPI } from '../core/api.js';
import { gameAudio } from '../core/audio.js';
import { getEvolutionInfo } from '../logic/evolution.js';
import { createToonPanel, createGlossyButton, createProgressBar, openParentGate } from '../ui/ToonWidgets.js';
import { createPetAvatar, createIslandDecor } from '../ui/PetAvatar.js';
import { openAuthOverlay, openParentSettingsOverlay } from '../ui/DomOverlays.js';
import { burstParticles } from '../fx/BattleFX.js';

export class LauncherScene extends Phaser.Scene {
  constructor() {
    super({ key: 'LauncherScene' });
    this.unsub = null;
    this.statusBannerText = '';
    this.quoteIdx = 0;
  }

  init() {
    this._alive = true;
  }

  create() {
    this._alive = true;
    this.root = this.add.container(0, 0);
    this.modalLayer = this.add.container(0, 0).setDepth(120);
    this.unsub = gameStore.subscribe(() => this.rebuildLayout());
    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => {
      this._alive = false;
      if (this.unsub) this.unsub();
      this.scale.off('resize', this.onResize, this);
    });

    this.rebuildLayout();
    const clearSplash = () => document.getElementById('boot-splash')?.remove();
    this.game.events.once('postrender', () => requestAnimationFrame(clearSplash));
    setTimeout(clearSplash, 5000);
    this.bootstrapSession();
  }

  async bootstrapSession() {
    if (!gameStore.state.userId) return;
    try {
      if (gameStore.state.decks.length > 0 && gameStore.state.items.length > 0) {
        await gameStore.refreshDeckData();
      } else {
        await gameStore.loadDecksAndProfile();
      }
      this.statusBannerText = '';
    } catch (err) {
      this.statusBannerText = `${err.message} (Ketuk ⚙️ atau gunakan Mode Demo Lab)`;
      this.rebuildLayout();
    }
  }

  onResize() {
    if (!this._alive) return;
    const hadDeckModal = Boolean(this.modalLayer?.list?.length);
    this.rebuildLayout();
    if (hadDeckModal) this.openDeckModal();
  }

  getTimeOfDayTint() {
    const hr = new Date().getHours();
    if (hr >= 17 && hr < 20) return 0xfdba74; // senja hangat
    if (hr >= 20 || hr < 5) return 0x93c5fd;  // malam cerah
    return 0xffffff;                          // pagi/siang
  }

  getContextQuotes(st, evo) {
    const list = [`Ayo berevolusi ke Lv.3!`, `Aku ${evo.name}, siap berlatih!`];
    if (st.dueCount > 0) list.unshift(`Ada ${st.dueCount} kartu di Dojo!`);
    if ((st.client.mana || 0) >= 100) list.unshift('⚡ Mana Penuh! Ayo ke Arena!');
    return list;
  }

  openDeckModal() {
    if (!this._alive || !this.modalLayer) return;
    this.modalLayer.removeAll(true);
    const w = this.scale.width;
    const h = this.scale.height;
    const decks = gameStore.state.decks || [];
    const shade = this.add.rectangle(w / 2, h / 2, w, h, 0x0f172a, 0.72).setInteractive();
    const cardW = Math.min(560, w - 36);
    const cardH = Math.min(560, 170 + Math.min(5, decks.length) * 76);
    const card = createToonPanel(this, { x: w / 2, y: h / 2, w: cardW, h: cardH, radius: 26 });
    const title = this.add.text(w / 2, h / 2 - cardH / 2 + 42, '📖 Buku Misi (Pilih Topik)', {
      fontFamily: FONTS.display, fontSize: '24px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);
    this.modalLayer.add([shade, card, title]);

    decks.slice(0, 5).forEach((d, idx) => {
      const sel = d.id === gameStore.state.selectedDeckId;
      const by = h / 2 - cardH / 2 + 106 + idx * 76;
      const btn = createGlossyButton(this, {
        x: w / 2, y: by, w: cardW - 56, h: 66,
        color: sel ? 'green' : 'blue',
        label: `${sel ? '✓ ' : ''}${d.title}`.slice(0, 40),
        fontSize: 17,
        onClick: async () => {
          this.modalLayer.removeAll(true);
          gameStore.patch({ selectedDeckId: d.id });
          await gameStore.refreshDeckData();
        },
      });
      this.modalLayer.add(btn);
    });

    const closeBtn = createGlossyButton(this, {
      x: w / 2, y: h / 2 + cardH / 2 - 48, w: 180, h: 64, color: 'grey', label: 'Tutup', fontSize: 18,
      onClick: () => this.modalLayer.removeAll(true),
    });
    this.modalLayer.add(closeBtn);
    shade.on('pointerdown', () => this.modalLayer.removeAll(true));
  }

  rebuildLayout() {
    if (!this.root || !this._alive) return;
    this.root.removeAll(true);

    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w;
    const st = gameStore.state;
    const cfg = PetBattleAPI.getConfig();
    const evo = getEvolutionInfo(st.exp, st.client.speciesId);

    const bg = this.add.image(w / 2, h / 2, 'bg_hutan_zamrud');
    bg.setScale(Math.max(w / bg.width, h / bg.height));
    const todTint = this.getTimeOfDayTint();
    if (todTint !== 0xffffff) bg.setTint(todTint);
    this.root.add(bg);

    // Top HUD Bar
    const modeLabel = cfg.mode === 'mock' ? 'Demo' : 'Live';
    const streakStr = st.userId ? ` • 🔥${st.client.streak?.count || 0}` : '';
    const topPill = createToonPanel(this, {
      x: isPortrait ? w / 2 - 90 : 235, y: 44, w: isPortrait ? w - 210 : 420, h: 56, radius: 18,
    });
    const topTxt = this.add.text(topPill.x, 44, st.userId
      ? `👤 ${st.displayName} • 🪙 ${st.client.coins}${streakStr} • ${modeLabel}`
      : `Pet Battle v2 • ${modeLabel}`, {
      fontFamily: FONTS.display, fontSize: isPortrait ? '15px' : '17px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);

    const muteBtn = createGlossyButton(this, {
      x: w - 134, y: 44, w: 84, h: 64, color: gameAudio.isMuted() ? 'grey' : 'blue',
      label: gameAudio.isMuted() ? 'OFF' : 'BGM', fontSize: 17,
      onClick: () => { gameAudio.toggleMute(); this.rebuildLayout(); },
    });
    const gearBtn = createGlossyButton(this, {
      x: w - 46, y: 44, w: 72, h: 64, color: 'yellow', label: '⚙️', fontSize: 24,
      onClick: () => openParentGate(this, () => openParentSettingsOverlay({ onSaved: () => this.rebuildLayout() })),
    });
    this.root.add([topPill, topTxt, muteBtn, gearBtn]);

    // Interactive Pet Mascot with live Evolution, Hat, Aura & Speech Bubble
    const petX = isPortrait ? w / 2 : w * 0.25;
    const petY = isPortrait ? h * 0.30 : h * 0.52;
    const decorSprite = createIslandDecor(
      this,
      st.client.equipped?.decor || 'decor_none',
      petX + (isPortrait ? 148 : 138),
      petY + (isPortrait ? 65 : 88),
      isPortrait ? 0.95 : 1.15,
    );
    const shadow = this.add.ellipse(petX, petY + (isPortrait ? 105 : 132), 210, 42, 0x0f172a, 0.32);
    const avatar = createPetAvatar(this, {
      x: petX, y: petY, speciesId: st.client.speciesId, exp: st.exp,
      hatId: st.client.equipped?.hat || 'none', auraId: st.client.equipped?.aura || 'aura_none',
      pose: 'idle', maxSize: isPortrait ? 225 : 285,
    });
    this.tweens.add({ targets: avatar, y: petY - 11, duration: 1050, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    const quotes = this.getContextQuotes(st, evo);
    const speech = createToonPanel(this, {
      x: petX, y: petY - (isPortrait ? 162 : 196), w: 290, h: 46, radius: 16, fill: 0xfef08a, strokeWidth: 3,
    });
    const speechTxt = this.add.text(petX, speech.y, quotes[this.quoteIdx % quotes.length], {
      fontFamily: FONTS.body, fontSize: '14px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);

    avatar.setSize(220, 220).setInteractive({ useHandCursor: true });
    avatar.on('pointerdown', () => {
      gameAudio.playClick();
      this.quoteIdx += 1;
      speechTxt.setText(quotes[this.quoteIdx % quotes.length]);
      avatar.setPose('happy');
      burstParticles(this, petX, petY - 35, evo.sparkHex, 16, 110);
      this.time.delayedCall(650, () => { if (this._alive) avatar.setPose('idle'); });
    });
    this.root.add([decorSprite, shadow, avatar, speech, speechTxt]);

    // Right / Bottom Hub Panel
    const cardW = isPortrait ? Math.min(660, w - 32) : Math.min(680, Math.floor(w * 0.54));
    const cardH = isPortrait ? Math.min(640, Math.round(h * 0.55)) : Math.min(580, h - 108);
    const cardX = isPortrait ? w / 2 : w - cardW / 2 - 24;
    const cardY = isPortrait ? Math.min(h - cardH / 2 - 20, h * 0.70) : Math.max(88 + cardH / 2, h * 0.54);
    const panel = createToonPanel(this, { x: cardX, y: cardY, w: cardW, h: cardH, radius: 28 });
    this.root.add(panel);

    const title = this.add.text(cardX, cardY - cardH / 2 + 34, 'Pulau Petualangan Monster', {
      fontFamily: FONTS.display, fontSize: cardW < 540 ? '25px' : isPortrait ? '28px' : '30px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);
    this.root.add(title);

    if (this.statusBannerText) {
      const warn = this.add.text(cardX, cardY - cardH / 2 + 76, this.statusBannerText, {
        fontFamily: FONTS.body, fontSize: '13px', fontStyle: 'bold', color: '#BE123C',
        wordWrap: { width: cardW - 48 }, align: 'center',
      }).setOrigin(0.5);
      this.root.add(warn);
    }

    const goAfterAuth = () => {
      const cur = gameStore.state;
      if (!cur.client.tutorial && cur.exp === 0 && cur.client.wins === 0) {
        this.scene.start('OnboardingScene');
      } else {
        this.rebuildLayout();
      }
    };

    if (!st.userId) {
      const sub = this.add.text(cardX, cardY - 76, 'Latih kosakata Bahasa Inggris, kumpulkan Mana Ultimate,\ndan kalahkan Boss di 6 Biome!', {
        fontFamily: FONTS.body, fontSize: '18px', fontStyle: 'bold', color: '#475569', align: 'center',
      }).setOrigin(0.5);

      const loginBtn = createGlossyButton(this, {
        x: cardX, y: cardY + 24, w: cardW - 80, h: 78, color: 'yellow', label: 'MASUK / DAFTAR (EMAIL)', fontSize: 23,
        onClick: () => {
          if (!gameAudio.isMuted()) gameAudio.startBgm('normal', 0);
          openAuthOverlay({ onAuthenticated: goAfterAuth });
        },
      });
      const demoBtn = createGlossyButton(this, {
        x: cardX, y: cardY + 122, w: cardW - 80, h: 72, color: 'green', label: 'COBA LANGSUNG (DEMO LAB)', fontSize: 22,
        onClick: async () => {
          if (!gameAudio.isMuted()) gameAudio.startBgm('normal', 0);
          PetBattleAPI.saveConfig({ mode: 'mock' });
          const p = await PetBattleAPI.loginPlayer({ email: 'siswa@demo.local', name: 'Siswa Demo' });
          gameStore.setSession({ userId: p.externalUserId, displayName: p.displayName, email: p.email });
          await gameStore.loadDecksAndProfile();
          goAfterAuth();
        },
      });
      this.root.add([sub, loginBtn, demoBtn]);
      return;
    }

    const petHeader = this.add.text(cardX, cardY - cardH * 0.36, `${evo.name} (${evo.title})  •  Menang: ${st.client.wins}`, {
      fontFamily: FONTS.display, fontSize: cardW < 540 ? '18px' : '21px', fontStyle: 'bold', color: '#1E293B',
    }).setOrigin(0.5);

    const barW = Math.floor((cardW - 80) / 2);
    const expBar = createProgressBar(this, { x: cardX - barW / 2 - 12, y: cardY - cardH * 0.27, w: barW, h: 20, fillHex: PALETTE.candyGreen, ratio: evo.progressPct / 100 });
    const expLbl = this.add.text(expBar.x, expBar.y + 22, `EXP ${st.exp}/${evo.nextExp}`, { fontFamily: FONTS.body, fontSize: '13px', fontStyle: 'bold', color: '#334155' }).setOrigin(0.5);
    const manaBar = createProgressBar(this, { x: cardX + barW / 2 + 12, y: cardY - cardH * 0.27, w: barW, h: 20, fillHex: PALETTE.actionGold, ratio: (st.client.mana || 0) / 100 });
    const manaLbl = this.add.text(manaBar.x, manaBar.y + 22, `⚡ Mana ${st.client.mana || 0}%`, { fontFamily: FONTS.body, fontSize: '13px', fontStyle: 'bold', color: '#B45309' }).setOrigin(0.5);

    // 3 Starter Species Selector
    const spList = [
      { id: 'fire', label: '🔥 Api' },
      { id: 'water', label: '💧 Air' },
      { id: 'leaf', label: '🍃 Daun' },
    ];
    const spW = Math.floor((cardW - 84) / 3);
    spList.forEach((sp, i) => {
      const b = createGlossyButton(this, {
        x: cardX + (i - 1) * (spW + 10), y: cardY - cardH * 0.12, w: spW, h: 64,
        color: st.client.speciesId === sp.id ? 'yellow' : 'grey',
        label: sp.label, fontSize: 17,
        onClick: () => { gameStore.patchClient({ speciesId: sp.id }); gameStore.persistProgress(); },
      });
      this.root.add(b);
    });

    // Buku Misi (Deck Modal)
    const curDeck = st.decks.find((d) => d.id === st.selectedDeckId);
    const rawDeckTitle = curDeck ? curDeck.title : 'Memuat topik...';
    const deckTitle = rawDeckTitle.length > 34 ? `${rawDeckTitle.slice(0, 33).trimEnd()}…` : rawDeckTitle;
    const deckBtn = createGlossyButton(this, {
      x: cardX, y: cardY + cardH * 0.02, w: cardW - 60, h: 64, color: 'blue', label: `📖 Misi: ${deckTitle}`, fontSize: cardW < 540 ? 15 : 16,
      onClick: () => this.openDeckModal(),
    });

    // Primary Actions: Dojo Flashcard + Peta 6 Biome
    const halfW = Math.floor((cardW - 74) / 2);
    const dueTag = st.dueCount > 0 ? ` (${st.dueCount})` : '';
    const dojoBtn = createGlossyButton(this, {
      x: cardX - halfW / 2 - 7, y: cardY + cardH * 0.16, w: halfW, h: 72, color: 'green', label: `⚡ Dojo${dueTag}`, fontSize: 19,
      onClick: () => {
        if (!gameAudio.isMuted()) gameAudio.startBgm('normal', 0);
        this.scene.start('DojoScene');
      },
    });
    const selBiome = BIOMES[Math.min(st.selectedBiomeIdx || 0, st.client.unlockedStage || 0)] || BIOMES[0];
    const mapBtn = createGlossyButton(this, {
      x: cardX + halfW / 2 + 7, y: cardY + cardH * 0.16, w: halfW, h: 72, color: 'yellow',
      label: `🗺️ Peta (${selBiome.idx + 1}/6)`, fontSize: 19,
      onClick: () => {
        if (!gameAudio.isMuted()) gameAudio.startBgm('normal', 0);
        this.scene.start('WorldMapScene');
      },
    });

    // Meta Row: Toko, Quest, Papan Skor, Keluar
    const metaSpecs = [
      { label: '🎩 Toko', col: 'blue', fn: () => this.scene.start('MetaScene', { tab: 'shop' }) },
      { label: '📜 Quest', col: 'blue', fn: () => this.scene.start('MetaScene', { tab: 'quests' }) },
      { label: '🏆 Skor', col: 'blue', fn: () => this.scene.start('MetaScene', { tab: 'ranks' }) },
      { label: 'Keluar', col: 'red', fn: () => gameStore.clearSession() },
    ];
    const mw = Math.floor((cardW - 90) / 4);
    metaSpecs.forEach((m, i) => {
      const mx = cardX - cardW / 2 + 30 + mw / 2 + i * (mw + 10);
      const b = createGlossyButton(this, {
        x: mx, y: cardY + cardH * 0.30, w: mw, h: 64, color: m.col, label: m.label, fontSize: mw < 120 ? 13 : 15, onClick: m.fn,
      });
      this.root.add(b);
    });

    // Quick Attack current biome pill at bottom
    const quickGo = createGlossyButton(this, {
      x: cardX, y: cardY + cardH * 0.425, w: cardW - 60, h: 64, color: 'yellow',
      label: `⚔️ Langsung Serang Stage ${selBiome.idx + 1}: ${selBiome.name}`, fontSize: cardW < 540 ? 15 : 17,
      onClick: () => {
        if (!gameAudio.isMuted()) gameAudio.startBgm('normal', 0);
        this.scene.start('BattleScene', { biomeIdx: selBiome.idx });
      },
    });

    this.root.add([petHeader, expBar, expLbl, manaBar, manaLbl, deckBtn, dojoBtn, mapBtn, quickGo]);
  }
}
