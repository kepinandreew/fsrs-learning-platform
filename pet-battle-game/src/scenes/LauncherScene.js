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
    this.onVisibilityChange = () => {
      if (!this._alive || typeof document === 'undefined' || document.hidden) return;
      const st = gameStore.state;
      if (st.userId && st.selectedDeckId && Date.now() - (st.lastItemsFetchAt || 0) > 30_000) {
        gameStore.refreshDeckData().catch(() => null);
      }
    };
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.events.once('shutdown', () => {
      this._alive = false;
      if (this.unsub) this.unsub();
      this.scale.off('resize', this.onResize, this);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVisibilityChange);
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
    const hadDeckModal = Boolean(this._activeModal === 'deck' && this.modalLayer?.list?.length);
    const hadCarryModal = Boolean(this._activeModal === 'carry' && this.modalLayer?.list?.length);
    this.rebuildLayout();
    if (hadCarryModal && gameStore.state.pendingDeckSetup) this.openCarryOverModal();
    else if (hadDeckModal) this.openDeckModal();
  }

  getTimeOfDayTint() {
    const hr = new Date().getHours();
    if (hr >= 17 && hr < 20) return 0xfdba74; // senja hangat
    if (hr >= 20 || hr < 5) return 0x93c5fd;  // malam cerah
    return 0xffffff;                          // pagi/siang
  }

  getContextQuotes(st, evo) {
    const list = [`Ayo berevolusi ke Lv.3!`, `Aku ${evo.name}, siap berlatih!`];
    if (st.dueCount > 0) list.unshift(`Ada ${st.dueCount} kartu perlu diulas di Dojo!`);
    if ((st.client.mana || 0) >= 100) list.unshift('⚡ Mana Penuh! Ayo ke Arena!');
    return list;
  }

  openCarryOverModal() {
    const setup = gameStore.state.pendingDeckSetup;
    if (!this._alive || !this.modalLayer || !setup) return;
    this._activeModal = 'carry';
    this.modalLayer.removeAll(true);
    const w = this.scale.width;
    const h = this.scale.height;
    const shade = this.add.rectangle(w / 2, h / 2, w, h, 0x0f172a, 0.78).setInteractive();
    const cardW = Math.min(540, w - 36);
    const cardH = 310;
    const card = createToonPanel(this, { x: w / 2, y: h / 2, w: cardW, h: cardH, radius: 26 });
    const title = this.add.text(w / 2, h / 2 - 102, '🏝️ Petualangan Topik Baru!', {
      fontFamily: FONTS.display, fontSize: '24px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);
    const desc = this.add.text(w / 2, h / 2 - 42, 'Topik ini belum punya progress.\nMau bawa pet, koin & kosmetik dari topik lain,\natau mulai benar-benar baru?', {
      fontFamily: FONTS.body, fontSize: '16px', fontStyle: 'bold', color: '#475569', align: 'center',
      wordWrap: { width: cardW - 48 },
    }).setOrigin(0.5);

    const carryBtn = createGlossyButton(this, {
      x: w / 2, y: h / 2 + 40, w: cardW - 60, h: 66, color: 'green',
      label: `🎁 Bawa Pet & ${setup.otherCoins || 0} 🪙`, fontSize: 18,
      onClick: async () => {
        this._activeModal = null;
        this.modalLayer.removeAll(true);
        await gameStore.resolvePendingDeckSetup('carry');
      },
    });
    const freshBtn = createGlossyButton(this, {
      x: w / 2, y: h / 2 + 114, w: cardW - 60, h: 64, color: 'yellow',
      label: '🥚 Mulai Baru di Topik Ini', fontSize: 17,
      onClick: async () => {
        this._activeModal = null;
        this.modalLayer.removeAll(true);
        await gameStore.resolvePendingDeckSetup('fresh');
      },
    });
    this.modalLayer.add([shade, card, title, desc, carryBtn, freshBtn]);
  }

  openDeckModal() {
    if (!this._alive || !this.modalLayer) return;
    this._activeModal = 'deck';
    this.modalLayer.removeAll(true);
    const w = this.scale.width;
    const h = this.scale.height;
    const decks = gameStore.state.decks || [];
    const pageSize = 5;
    const totalPages = Math.max(1, Math.ceil(decks.length / pageSize));
    this.deckModalPage = Math.max(0, Math.min(totalPages - 1, this.deckModalPage || 0));
    const slice = decks.slice(this.deckModalPage * pageSize, (this.deckModalPage + 1) * pageSize);

    const shade = this.add.rectangle(w / 2, h / 2, w, h, 0x0f172a, 0.72).setInteractive();
    const cardW = Math.min(580, w - 32);
    const hasPagination = totalPages > 1;
    const footerH = 64;
    const pagRowH = hasPagination ? 76 : 0;
    const itemStep = 70;
    const headerH = 66;
    const padBottom = 18;
    const cardH = Math.min(h - 32, headerH + Math.max(1, slice.length) * itemStep + 14 + pagRowH + footerH + padBottom);
    const topY = h / 2 - cardH / 2;
    const card = createToonPanel(this, { x: w / 2, y: h / 2, w: cardW, h: cardH, radius: 26 });
    const title = this.add.text(w / 2, topY + 36, '📖 Buku Misi (Pilih Topik)', {
      fontFamily: FONTS.display, fontSize: '23px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);
    this.modalLayer.add([shade, card, title]);

    const deckBadge = (d) => {
      const c = d.counts;
      if (!c) return '';
      if (c.flashcards === 0 && c.multipleChoice === 0) return ' • Kosong';
      if (c.multipleChoice === 0) return ' • Dojo saja';
      if (c.flashcards === 0) return ' • Battle saja';
      if (c.multipleChoice < 7) return ` • ${c.multipleChoice}Q`;
      return ` • ${c.flashcards}K/${c.multipleChoice}Q`;
    };

    const footerY = h / 2 + cardH / 2 - padBottom - footerH / 2;
    const listBottomLimit = hasPagination ? footerY - 76 - 44 : footerY - 44;
    const availListH = Math.max(64, listBottomLimit - (topY + headerH));
    const effStep = slice.length > 1 ? Math.min(itemStep, Math.floor(availListH / slice.length)) : itemStep;

    slice.forEach((d, idx) => {
      const sel = d.id === gameStore.state.selectedDeckId;
      const by = topY + headerH + 32 + idx * effStep;
      const maxTitle = cardW < 460 ? 22 : 30;
      const shortTitle = d.title.length > maxTitle ? `${d.title.slice(0, maxTitle - 1).trimEnd()}…` : d.title;
      const btn = createGlossyButton(this, {
        x: w / 2, y: by, w: cardW - 48, h: 64,
        color: sel ? 'green' : 'blue',
        label: `${sel ? '✓ ' : ''}${shortTitle}${deckBadge(d)}`,
        fontSize: cardW < 460 ? 14 : 15,
        onClick: async () => {
          this._activeModal = null;
          this.modalLayer.removeAll(true);
          gameStore.patch({ selectedDeckId: d.id });
          await gameStore.refreshDeckData({ forceRefresh: false });
          if (this._alive && gameStore.state.pendingDeckSetup) this.openCarryOverModal();
        },
      });
      this.modalLayer.add(btn);
    });

    const reloadBtn = createGlossyButton(this, {
      x: w / 2 - Math.min(130, Math.floor(cardW * 0.24)), y: footerY, w: Math.min(220, Math.floor((cardW - 60) / 2)), h: 64,
      color: 'yellow', label: '🔄 Muat Ulang', fontSize: 15,
      onClick: async () => {
        this._activeModal = null;
        this.modalLayer.removeAll(true);
        await gameStore.refreshDeckData({ forceRefresh: true });
      },
    });
    const closeBtn = createGlossyButton(this, {
      x: w / 2 + Math.min(130, Math.floor(cardW * 0.24)), y: footerY, w: Math.min(190, Math.floor((cardW - 60) / 2)), h: 64,
      color: 'grey', label: 'Tutup', fontSize: 16,
      onClick: () => {
        this._activeModal = null;
        this.modalLayer.removeAll(true);
      },
    });
    this.modalLayer.add([reloadBtn, closeBtn]);

    if (hasPagination) {
      const py = footerY - 76;
      const prevBtn = createGlossyButton(this, {
        x: w / 2 - 110, y: py, w: 96, h: 64, color: 'grey', label: '←', fontSize: 20,
        disabled: this.deckModalPage <= 0,
        onClick: () => { this.deckModalPage -= 1; this.openDeckModal(); },
      });
      const pLbl = this.add.text(w / 2, py, `${this.deckModalPage + 1} / ${totalPages}`, {
        fontFamily: FONTS.display, fontSize: '16px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
      }).setOrigin(0.5);
      const nextBtn = createGlossyButton(this, {
        x: w / 2 + 110, y: py, w: 96, h: 64, color: 'grey', label: '→', fontSize: 20,
        disabled: this.deckModalPage >= totalPages - 1,
        onClick: () => { this.deckModalPage += 1; this.openDeckModal(); },
      });
      this.modalLayer.add([prevBtn, pLbl, nextBtn]);
    }

    shade.on('pointerdown', () => {
      this._activeModal = null;
      this.modalLayer.removeAll(true);
    });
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
      pose: 'idle', maxSize: isPortrait ? 190 : 250,
    });
    this.tweens.add({ targets: avatar, y: petY - 10, duration: 1050, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    const quotes = this.getContextQuotes(st, evo);
    const speechY = Math.max(106, petY - (isPortrait ? 178 : 212));
    const speech = createToonPanel(this, {
      x: petX, y: speechY, w: Math.min(320, w - 36), h: 46, radius: 16, fill: 0xfef08a, strokeWidth: 3,
    });
    const speechTxt = this.add.text(petX, speech.y, quotes[this.quoteIdx % quotes.length], {
      fontFamily: FONTS.body, fontSize: '13.5px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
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
      const sub = this.add.text(cardX, cardY - 76, 'Latih kartu & soal dari topik pilihanmu,\nkumpulkan Mana Ultimate, dan kalahkan Boss di 6 Biome!', {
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

    // Buku Misi (Deck Modal) — size title capacity from actual button width and truncate on word boundary
    const curDeck = st.decks.find((d) => d.id === st.selectedDeckId);
    const prof = st.deckProfile || { flashcards: 1, multipleChoice: 1, badge: '' };
    const rawDeckTitle = curDeck ? curDeck.title : 'Memuat topik...';
    const badgeTag = prof.badge && curDeck ? ` [${prof.badge}]` : '';
    const deckBtnW = cardW - 60;
    const deckFont = cardW < 460 ? 13 : cardW < 560 ? 14 : 15;
    const approxChars = Math.floor((deckBtnW - 44) / (deckFont * 0.56));
    const maxDeckTitle = Math.max(22, approxChars - badgeTag.length - 3);
    let deckTitle = rawDeckTitle;
    if (rawDeckTitle.length > maxDeckTitle) {
      const cut = rawDeckTitle.slice(0, maxDeckTitle - 1);
      const lastSpace = cut.lastIndexOf(' ');
      const cleanCut = lastSpace >= Math.floor(maxDeckTitle * 0.6) ? cut.slice(0, lastSpace) : cut;
      deckTitle = `${cleanCut.trimEnd()}…`;
    }
    const deckBtn = createGlossyButton(this, {
      x: cardX, y: cardY + cardH * 0.02, w: deckBtnW, h: 64, color: 'blue', label: `📖 ${deckTitle}${badgeTag}`, fontSize: deckFont,
      onClick: () => this.openDeckModal(),
    });

    // Primary Actions: Dojo Flashcard + Peta 6 Biome
    const halfW = Math.floor((cardW - 74) / 2);
    const hasFc = !curDeck || prof.flashcards > 0;
    const hasMc = !curDeck || prof.multipleChoice > 0;
    const dueTag = st.dueCount > 0 ? ` (${st.dueCount})` : '';
    const dojoBtn = createGlossyButton(this, {
      x: cardX - halfW / 2 - 7, y: cardY + cardH * 0.16, w: halfW, h: 72,
      color: hasFc ? 'green' : 'grey',
      disabled: !hasFc,
      label: hasFc ? `⚡ Dojo${dueTag}` : '⚡ Dojo (Kosong)', fontSize: hasFc ? 19 : 16,
      onClick: () => {
        if (!gameAudio.isMuted()) gameAudio.startBgm('normal', 0);
        this.scene.start('DojoScene');
      },
    });
    const selBiome = BIOMES[Math.min(st.selectedBiomeIdx || 0, st.client.unlockedStage || 0)] || BIOMES[0];
    const unlockedCount = Math.min(6, (st.client.unlockedStage || 0) + 1);
    const mapBtn = createGlossyButton(this, {
      x: cardX + halfW / 2 + 7, y: cardY + cardH * 0.16, w: halfW, h: 72,
      color: hasMc ? 'yellow' : 'grey',
      disabled: !hasMc,
      label: hasMc ? `🗺️ Peta (${unlockedCount}/6)` : '🗺️ Belum Ada Soal', fontSize: hasMc ? 19 : 15,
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
      x: cardX, y: cardY + cardH * 0.425, w: cardW - 60, h: 64,
      color: hasMc ? 'yellow' : 'grey',
      disabled: !hasMc,
      label: hasMc
        ? `⚔️ Serang Stage ${selBiome.idx + 1}: ${selBiome.name}${prof.shortBattle ? ` (${prof.multipleChoice}Q)` : ''}`
        : '⚔️ Topik Ini Belum Punya Soal PG',
      fontSize: cardW < 540 ? 15 : 16,
      onClick: () => {
        if (!gameAudio.isMuted()) gameAudio.startBgm('normal', 0);
        this.scene.start('BattleScene', { biomeIdx: selBiome.idx });
      },
    });

    this.root.add([petHeader, expBar, expLbl, manaBar, manaLbl, deckBtn, dojoBtn, mapBtn, quickGo]);
  }
}
