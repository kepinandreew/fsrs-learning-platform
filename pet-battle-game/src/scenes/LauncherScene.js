// Fase 1->3 Vertical Slice Title & Quick Hub Launcher (Supports Landscape 1280x720 & Portrait 720x1280)
import Phaser from 'phaser';
import { PALETTE, FONTS } from '../data/palette.js';
import { gameStore } from '../core/store.js';
import { PetBattleAPI } from '../core/api.js';
import { gameAudio } from '../core/audio.js';
import { getEvolutionInfo } from '../logic/evolution.js';
import { createToonPanel, createGlossyButton, createProgressBar, openParentGate } from '../ui/ToonWidgets.js';
import { openAuthOverlay, openParentSettingsOverlay } from '../ui/DomOverlays.js';
import { burstParticles } from '../fx/BattleFX.js';

export class LauncherScene extends Phaser.Scene {
  constructor() {
    super({ key: 'LauncherScene' });
    this.unsub = null;
    this.statusBannerText = '';
  }

  init() {
    this._alive = true;
  }

  create() {
    this._alive = true;
    this.root = this.add.container(0, 0);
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
    if (this._alive) this.rebuildLayout();
  }

  resolvePetTexture(speciesId) {
    const key = `${speciesId === 'water' ? 'aquamon' : speciesId === 'leaf' ? 'leafmon' : 'ignimon'}_lv1_idle`;
    return this.textures.exists(key) ? key : 'ignimon_lv1_idle';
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

    // Full-screen enchanted forest backdrop
    const bg = this.add.image(w / 2, h / 2, 'bg_hutan_zamrud');
    const scaleBg = Math.max(w / bg.width, h / bg.height);
    bg.setScale(scaleBg);
    this.root.add(bg);

    // Top bar: Audio mute + Parent-gated Settings ⚙️ + Mode badge
    const modeLabel = cfg.mode === 'mock' ? '🧪 Mode Demo Lab' : '🌐 Server API';
    const topPill = createToonPanel(this, { x: isPortrait ? w / 2 - 90 : 220, y: 44, w: isPortrait ? w - 210 : 390, h: 56, radius: 18 });
    const topTxt = this.add.text(topPill.x, 44, st.userId ? `👤 ${st.displayName} • 🪙 ${st.client.coins} • ${modeLabel}` : `Pet Battle v2 • ${modeLabel}`, {
      fontFamily: FONTS.display,
      fontSize: isPortrait ? '17px' : '18px',
      fontStyle: 'bold',
      color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);

    const muteBtn = createGlossyButton(this, {
      x: w - 134,
      y: 44,
      w: 84,
      h: 64,
      color: gameAudio.isMuted() ? 'grey' : 'blue',
      label: gameAudio.isMuted() ? 'OFF' : 'BGM',
      fontSize: 17,
      onClick: () => {
        gameAudio.toggleMute();
        this.rebuildLayout();
      },
    });

    const gearBtn = createGlossyButton(this, {
      x: w - 46,
      y: 44,
      w: 72,
      h: 64,
      color: 'yellow',
      label: '⚙️',
      fontSize: 24,
      onClick: () => openParentGate(this, () => openParentSettingsOverlay({ onSaved: () => this.rebuildLayout() })),
    });
    this.root.add([topPill, topTxt, muteBtn, gearBtn]);

    // Animated Pet Showcase (Interactive tap -> hearts & sparkles!)
    const petX = isPortrait ? w / 2 : w * 0.29;
    const petY = isPortrait ? h * 0.31 : h * 0.53;
    const shadow = this.add.ellipse(petX, petY + 135, 220, 44, 0x0f172a, 0.32);
    const petTex = this.resolvePetTexture(st.client.speciesId);
    const petSpr = this.add.image(petX, petY, petTex);
    const maxPetPx = isPortrait ? 270 : 320;
    const pScale = Math.min(maxPetPx / petSpr.width, maxPetPx / petSpr.height);
    petSpr.setScale(pScale);
    if (st.client.speciesId === 'water' && petTex === 'ignimon_lv1_idle') petSpr.setTint(0x7dd3fc);
    if (st.client.speciesId === 'leaf' && petTex === 'ignimon_lv1_idle') petSpr.setTint(0x86efac);

    this.tweens.add({
      targets: petSpr,
      y: petY - 12,
      scaleY: pScale * 1.03,
      scaleX: pScale * 0.98,
      duration: 1100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    petSpr.setInteractive({ useHandCursor: true });
    petSpr.on('pointerdown', () => {
      gameAudio.playClick();
      burstParticles(this, petX, petY - 40, evo.sparkHex, 16, 110);
    });
    this.root.add([shadow, petSpr]);

    // Main Control Card (Right side in Landscape, Bottom half in Portrait)
    const cardW = isPortrait ? Math.min(650, w - 36) : Math.min(650, w * 0.53);
    const cardH = isPortrait ? 620 : 540;
    const cardX = isPortrait ? w / 2 : w * 0.69;
    const cardY = isPortrait ? h * 0.72 : h * 0.54;
    const panel = createToonPanel(this, { x: cardX, y: cardY, w: cardW, h: cardH, radius: 28 });
    this.root.add(panel);

    const title = this.add.text(cardX, cardY - cardH / 2 + 44, 'Pulau Petualangan Monster', {
      fontFamily: FONTS.display,
      fontSize: isPortrait ? '30px' : '32px',
      fontStyle: 'bold',
      color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);
    this.root.add(title);

    if (this.statusBannerText) {
      const warn = this.add.text(cardX, cardY - cardH / 2 + 82, this.statusBannerText, {
        fontFamily: FONTS.body,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#BE123C',
        wordWrap: { width: cardW - 48 },
        align: 'center',
      }).setOrigin(0.5);
      this.root.add(warn);
    }

    if (!st.userId) {
      const sub = this.add.text(cardX, cardY - 82, 'Latih kosakata Bahasa Inggris, kumpulkan Mana Ultimate,\ndan kalahkan Boss di 6 Biome!', {
        fontFamily: FONTS.body,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#475569',
        align: 'center',
      }).setOrigin(0.5);

      const loginBtn = createGlossyButton(this, {
        x: cardX,
        y: cardY + 18,
        w: cardW - 80,
        h: 78,
        color: 'yellow',
        label: 'MASUK / DAFTAR (EMAIL)',
        fontSize: 24,
        onClick: () => {
          if (!gameAudio.isMuted()) gameAudio.startBgm('normal');
          openAuthOverlay({ onAuthenticated: () => this.rebuildLayout() });
        },
      });

      const demoBtn = createGlossyButton(this, {
        x: cardX,
        y: cardY + 114,
        w: cardW - 80,
        h: 72,
        color: 'green',
        label: 'COBA LANGSUNG (DEMO LAB)',
        fontSize: 22,
        onClick: async () => {
          if (!gameAudio.isMuted()) gameAudio.startBgm('normal');
          PetBattleAPI.saveConfig({ mode: 'mock' });
          const p = await PetBattleAPI.loginPlayer({ email: 'siswa@demo.local', name: 'Siswa Demo' });
          gameStore.setSession({ userId: p.externalUserId, displayName: p.displayName, email: p.email });
          await gameStore.loadDecksAndProfile();
          this.rebuildLayout();
        },
      });

      this.root.add([sub, loginBtn, demoBtn]);
      return;
    }

    // Logged-in Hub Preview & Battle Vertical Slice Controls
    const petHeader = this.add.text(cardX, cardY - cardH / 2 + 112, `${evo.name} (${evo.title})  •  Menang: ${st.client.wins}`, {
      fontFamily: FONTS.display,
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#1E293B',
    }).setOrigin(0.5);

    // EXP & Mana Bars
    const expBar = createProgressBar(this, { x: cardX - 135, y: cardY - cardH / 2 + 158, w: 240, h: 24, fillHex: PALETTE.candyGreen, ratio: evo.progressPct / 100 });
    const expLbl = this.add.text(cardX - 135, cardY - cardH / 2 + 184, `EXP ${st.exp}/${evo.nextExp}`, { fontFamily: FONTS.body, fontSize: '14px', fontStyle: 'bold', color: '#334155' }).setOrigin(0.5);

    const manaBar = createProgressBar(this, { x: cardX + 135, y: cardY - cardH / 2 + 158, w: 240, h: 24, fillHex: PALETTE.actionGold, ratio: (st.client.mana || 0) / 100 });
    const manaLbl = this.add.text(cardX + 135, cardY - cardH / 2 + 184, `⚡ Mana Ultimate ${st.client.mana || 0}%`, { fontFamily: FONTS.body, fontSize: '14px', fontStyle: 'bold', color: '#B45309' }).setOrigin(0.5);

    // 3 Species Starter Switcher (Answering user's request for pet variety!)
    const spList = [
      { id: 'fire', label: '🔥 Ignimon' },
      { id: 'water', label: '💧 Aquamon' },
      { id: 'leaf', label: '🍃 Leafmon' },
    ];
    spList.forEach((sp, i) => {
      const active = st.client.speciesId === sp.id;
      const b = createGlossyButton(this, {
        x: cardX + (i - 1) * 184,
        y: cardY - 26,
        w: 170,
        h: 64,
        color: active ? 'yellow' : 'grey',
        label: sp.label,
        fontSize: 18,
        onClick: () => {
          gameStore.patchClient({ speciesId: sp.id });
          gameStore.persistProgress();
        },
      });
      this.root.add(b);
    });

    // Deck / Topic cycle button
    const curDeck = st.decks.find((d) => d.id === st.selectedDeckId);
    const rawDeckTitle = curDeck ? curDeck.title : 'Memuat topik kosakata...';
    const deckTitle = rawDeckTitle.length > 38 ? `${rawDeckTitle.slice(0, 37).trimEnd()}…` : rawDeckTitle;
    const deckBtn = createGlossyButton(this, {
      x: cardX,
      y: cardY + 58,
      w: cardW - 64,
      h: 66,
      color: 'blue',
      label: `📖 Misi: ${deckTitle}`,
      fontSize: 17,
      onClick: async () => {
        if (st.decks.length <= 1) return;
        const idx = st.decks.findIndex((d) => d.id === st.selectedDeckId);
        const nextDeck = st.decks[(idx + 1) % st.decks.length];
        gameStore.patch({ selectedDeckId: nextDeck.id });
        await gameStore.refreshDeckData();
      },
    });

    // Primary Dojo Flashcard + Battle Launch Buttons (side-by-side)
    const halfBtnW = Math.floor((cardW - 80) / 2);
    const dueTag = st.dueCount > 0 ? ` (${st.dueCount} jatuh tempo)` : '';
    const dojoBtn = createGlossyButton(this, {
      x: cardX - halfBtnW / 2 - 8,
      y: cardY + 146,
      w: halfBtnW,
      h: 82,
      color: 'green',
      label: `⚡ Dojo Flashcard${dueTag}`,
      fontSize: 18,
      onClick: () => {
        if (!gameAudio.isMuted()) gameAudio.startBgm('normal');
        this.scene.start('DojoScene');
      },
    });

    const battleBtn = createGlossyButton(this, {
      x: cardX + halfBtnW / 2 + 8,
      y: cardY + 146,
      w: halfBtnW,
      h: 82,
      color: 'yellow',
      label: '⚔️ Serang Stage 1!',
      fontSize: 20,
      onClick: () => {
        if (!gameAudio.isMuted()) gameAudio.startBgm('normal');
        this.scene.start('BattleScene', { biomeIdx: 0 });
      },
    });

    const logoutBtn = createGlossyButton(this, {
      x: cardX,
      y: cardY + 230,
      w: 220,
      h: 64,
      color: 'red',
      label: 'Ganti Akun',
      fontSize: 17,
      onClick: () => gameStore.clearSession(),
    });

    this.root.add([petHeader, expBar, expLbl, manaBar, manaLbl, deckBtn, dojoBtn, battleBtn, logoutBtn]);
  }
}
