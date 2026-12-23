// Fase 4: Dojo Flashcard FSRS-5 Scene — 2 Orientations, 3D Flip, Mana Orb FX, & AGAIN-Retry (§9.6)
import Phaser from 'phaser';
import { PALETTE, FONTS } from '../data/palette.js';
import { gameStore } from '../core/store.js';
import { PetBattleAPI } from '../core/api.js';
import { gameAudio } from '../core/audio.js';
import { createResponseClock } from '../core/clock.js';
import { recordAnalyticsEvent } from '../core/analytics.js';
import { getEvolutionInfo } from '../logic/evolution.js';
import { buildStudyQueue, countPendingStudyCards, getCardRarityFrame, computeStudyRewards } from '../logic/study.js';
import { createToonPanel, createGlossyButton, createProgressBar } from '../ui/ToonWidgets.js';
import { createPetAvatar } from '../ui/PetAvatar.js';
import { createFittedText, openFullTextModal, loadRemoteImageTexture } from '../ui/FitText.js';
import { advanceDailyQuests, updateDailyStreak } from '../logic/quests.js';
import { burstParticles, spawnDamagePopup } from '../fx/BattleFX.js';

export class DojoScene extends Phaser.Scene {
  constructor() {
    super({ key: 'DojoScene' });
  }

  init() {
    this._alive = true;
    this.queue = [];
    this.index = 0;
    this.sessionId = `dojo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this.sessionExp = 0;
    this.sessionMana = 0;
    this.reviewedCount = 0;
    this.isFlipped = false;
    this.busy = false;
    this.statusLine = 'Ketuk kartu untuk membalik & kumpulkan Mana Ultimate!';
    this.responseClock = null;
  }

  async create() {
    this.bgLayer = this.add.container(0, 0);
    this.uiLayer = this.add.container(0, 0).setDepth(20);
    this.fxLayer = this.add.container(0, 0).setDepth(50);

    this.onVisChange = () => {
      if (!this.responseClock) return;
      if (document.hidden) this.responseClock.pause('hidden');
      else this.responseClock.resume('hidden');
    };
    document.addEventListener('visibilitychange', this.onVisChange);
    this.scale.on('resize', this.onResize, this);

    this.events.once('shutdown', () => {
      this._alive = false;
      document.removeEventListener('visibilitychange', this.onVisChange);
      this.scale.off('resize', this.onResize, this);
    });

    this.renderBackground();
    this.renderLoadingCard();
    await this.loadQueue();
  }

  renderLoadingCard() {
    const { width, height } = this.scale;
    this.uiLayer.removeAll(true);
    const card = createToonPanel(this, { x: width / 2, y: height / 2, w: Math.min(440, width - 48), h: 150 });
    const txt = this.add.text(width / 2, height / 2, '⚡ Menyiapkan Kartu Dojo...', {
      fontFamily: FONTS.display, fontSize: '24px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);
    this.uiLayer.add([card, txt]);
  }

  async loadQueue() {
    const st = gameStore.state;
    try {
      const isStale = Date.now() - (st.lastItemsFetchAt || 0) > 30_000;
      if (!st.items.length || isStale) await gameStore.refreshDeckData();
      if (!this._alive) return;
      const cur = gameStore.state;
      const dueData = await PetBattleAPI.fetchDueQueue(cur.userId, cur.selectedDeckId);
      if (!this._alive) return;
      gameStore.patch({ dueData, dueCount: countPendingStudyCards(dueData) });
      this.queue = buildStudyQueue(dueData, cur.items, 8);
    } catch (err) {
      if (this._alive) this.renderNotice(err.message || 'Gagal memuat jadwal Flashcard FSRS.');
      return;
    }

    if (!this._alive) return;
    if (this.queue.length === 0) {
      this.renderNotice('Topik ini belum memiliki kartu Flashcard aktif.');
      return;
    }

    this.index = 0;
    this.presentCard(true);
  }

  onResize() {
    if (!this._alive || !this.queue.length) return;
    if (this.index >= this.queue.length) this.renderSummary();
    else this.presentCard(false);
  }

  renderBackground() {
    const w = this.scale.width;
    const h = this.scale.height;
    this.bgLayer.removeAll(true);
    const bg = this.add.image(w / 2, h / 2, 'bg_hutan_zamrud');
    bg.setScale(Math.max(w / bg.width, h / bg.height)).setTint(0xe0f2fe);
    const dim = this.add.rectangle(w / 2, h / 2, w, h, 0x0f172a, 0.25);
    this.bgLayer.add([bg, dim]);
  }

  renderNotice(msg) {
    this.renderBackground();
    this.uiLayer.removeAll(true);
    const { width, height } = this.scale;
    const card = createToonPanel(this, { x: width / 2, y: height / 2, w: Math.min(520, width - 40), h: 240 });
    const txt = this.add.text(width / 2, height / 2 - 40, msg, {
      fontFamily: FONTS.body, fontSize: '19px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
      wordWrap: { width: Math.min(460, width - 72) }, align: 'center',
    }).setOrigin(0.5);
    const btn = createGlossyButton(this, {
      x: width / 2, y: height / 2 + 54, w: 260, h: 68, color: 'yellow', label: '🏝️ Kembali ke Pulau',
      onClick: () => this.scene.start('LauncherScene'),
    });
    this.uiLayer.add([card, txt, btn]);
  }

  resolvePetTex(pose = 'idle') {
    const sp = gameStore.state.client.speciesId;
    const prefix = sp === 'water' ? 'aquamon_lv1' : sp === 'leaf' ? 'leafmon_lv1' : 'ignimon_lv1';
    if (this.textures.exists(`${prefix}_${pose}`)) return `${prefix}_${pose}`;
    if (this.textures.exists(`${prefix}_idle`)) return `${prefix}_idle`;
    return 'ignimon_lv1_idle';
  }

  presentCard(resetState = true) {
    if (this.index >= this.queue.length) {
      this.renderSummary();
      return;
    }

    if (resetState) {
      this.isFlipped = false;
      this.busy = false;
      this.statusLine = 'Ketuk kartu untuk membalik & kumpulkan Mana Ultimate!';
      this.responseClock = createResponseClock();
      const card = this.queue[this.index];
      if (card?.imageUrl && !card._imgLoadedOnce) {
        card._imgLoadedOnce = true;
        const myIdx = this.index;
        loadRemoteImageTexture(this, card.imageUrl, 2500).then((key) => {
          if (!this._alive || this.index !== myIdx) return;
          card._imgKey = key;
          this.presentCard(true);
        });
        return;
      }
    }

    this.renderBackground();
    this.uiLayer.removeAll(true);

    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w;
    const st = gameStore.state;
    const card = this.queue[this.index];
    const rarity = getCardRarityFrame(card.cardState, card.stability);

    // Top HUD: Back button, Step progress, Mana bar
    const backBtn = createGlossyButton(this, {
      x: 84, y: 44, w: 132, h: 64, color: 'grey', label: '← Pulau', fontSize: 18,
      onClick: () => {
        this.busy = true;
        this.scene.start('LauncherScene');
      },
    });

    const manaW = isPortrait ? 136 : Math.min(240, Math.floor(w * 0.22));
    const stepW = isPortrait ? w - 322 : Math.min(580, w - manaW - 190);
    const stepX = isPortrait ? Math.round((154 + (w - 158)) / 2) : Math.round((158 + (w - 26 - manaW)) / 2);
    const stepCard = createToonPanel(this, { x: stepX, y: 44, w: stepW, h: 58, radius: 18 });
    const pendingCount = Number(st.dueCount) || 0;
    const retryTag = card._retried ? ' (Ulang)' : '';
    const stepLabel = isPortrait
      ? `Perlu Diulas: ${pendingCount} • Kartu ${this.index + 1}/${this.queue.length}${retryTag}`
      : `Dojo Flashcard • Perlu Diulas: ${pendingCount} • Kartu ${this.index + 1} / ${this.queue.length}${retryTag}`;
    const stepTxt = this.add.text(stepX, 30, stepLabel, {
      fontFamily: FONTS.display, fontSize: isPortrait ? '14px' : '17px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);
    const stepBar = createProgressBar(this, {
      x: stepX, y: 55, w: stepW - 36, h: 14, fillHex: PALETTE.candyGreen,
      ratio: this.index / Math.max(1, this.queue.length),
    });

    const manaX = w - 18 - manaW / 2;
    const manaPanel = createToonPanel(this, { x: manaX, y: 44, w: manaW, h: 58, radius: 18, fill: 0xfefce8 });
    const manaTxt = this.add.text(manaX, 30, `⚡ Mana ${st.client.mana || 0}%`, {
      fontFamily: FONTS.display, fontSize: isPortrait ? '15px' : '18px', fontStyle: 'bold', color: '#B45309',
    }).setOrigin(0.5);
    this.manaBarTarget = { x: manaX, y: 54 };
    const manaBar = createProgressBar(this, {
      x: manaX, y: 55, w: manaW - 28, h: 14, fillHex: PALETTE.actionGold,
      ratio: (st.client.mana || 0) / 100,
    });

    this.uiLayer.add([backBtn, stepCard, stepTxt, stepBar, manaPanel, manaTxt, manaBar]);

    // Collectible 3D-Flip Flashcard + Responsive Pet Companion
    const cardW = isPortrait ? Math.min(640, w - 40) : Math.min(640, Math.floor(w * 0.56));
    const cardH = isPortrait ? 310 : 320;
    const cardX = isPortrait ? w / 2 : 24 + cardW / 2;
    const cardY = isPortrait ? 520 : h * 0.42;

    const petX = isPortrait ? w / 2 : Math.round((24 + cardW + w) / 2);
    const petY = isPortrait ? 222 : h * 0.44;
    this.petSpr = createPetAvatar(this, {
      x: petX, y: petY, speciesId: st.client.speciesId, exp: st.exp,
      hatId: st.client.equipped?.hat || 'none', auraId: st.client.equipped?.aura || 'aura_none',
      pose: 'idle', maxSize: isPortrait ? 146 : 215,
    });
    this.tweens.add({ targets: this.petSpr, y: petY - 7, duration: 950, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    const sideW = Math.min(340, w - cardW - 52);
    const statusBubble = createToonPanel(this, { x: petX, y: petY + (isPortrait ? 96 : 152), w: isPortrait ? Math.min(620, w - 40) : sideW, h: 66, radius: 18 });
    this.statusTxt = this.add.text(petX, statusBubble.y, this.statusLine, {
      fontFamily: FONTS.body, fontSize: '15px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
      wordWrap: { width: isPortrait ? w - 72 : Math.max(200, sideW - 32) }, align: 'center',
    }).setOrigin(0.5);
    this.uiLayer.add([this.petSpr, statusBubble, this.statusTxt]);

    this.cardGroup = this.add.container(cardX, cardY + (resetState ? 30 : 0));
    if (resetState) this.cardGroup.setAlpha(0);

    const cardBg = createToonPanel(this, {
      x: 0, y: 0, w: cardW, h: cardH, radius: 28,
      fill: this.isFlipped ? 0xf0fdf4 : PALETTE.creamLight,
      stroke: rarity.strokeHex, strokeWidth: 6,
    });
    const badgeBg = createToonPanel(this, { x: -cardW / 2 + 86, y: -cardH / 2 + 34, w: 132, h: 36, radius: 12, fill: rarity.badgeBg, strokeWidth: 2, shadowAlpha: 0 });
    const badgeTxt = this.add.text(badgeBg.x, badgeBg.y, rarity.badgeText, {
      fontFamily: FONTS.display, fontSize: '14px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);

    const langs = gameStore.state.deckLangs || { front: 'id-ID', back: 'id-ID' };
    const spkText = this.isFlipped ? card.back : card.front;
    const spkLang = this.isFlipped ? langs.back : langs.front;
    const spkBtn = createGlossyButton(this, {
      x: cardW / 2 - 48, y: -cardH / 2 + 44, w: 68, h: 64, color: 'blue', label: '', iconKey: 'icon_play',
      onClick: () => gameAudio.speakText(spkText, this.isFlipped ? null : card.audioUrl, this.responseClock, spkLang),
    });

    this.cardGroup.add([cardBg, badgeBg, badgeTxt, spkBtn]);

    const hasImg = Boolean(card._imgKey && this.textures.exists(card._imgKey));
    let contentX = 0;
    let contentW = cardW - 64;
    if (hasImg && !this.isFlipped) {
      const imgMaxW = isPortrait ? 150 : 175;
      const imgMaxH = cardH - 125;
      const cImg = this.add.image(-cardW / 2 + 28 + imgMaxW / 2, 0, card._imgKey);
      cImg.setScale(Math.min(imgMaxW / cImg.width, imgMaxH / cImg.height));
      this.cardGroup.add(cImg);
      contentX = imgMaxW / 2 + 12;
      contentW = cardW - imgMaxW - 84;
    }

    let truncatedFull = null;
    if (!this.isFlipped) {
      const fFit = createFittedText(this, {
        x: contentX,
        y: -6,
        text: card.front,
        maxW: contentW,
        maxH: cardH - 140,
        startFontSize: card.front.length > 26 ? 28 : 44,
        minFontSize: 15,
      });
      if (fFit.truncated) truncatedFull = { title: '📖 Sisi Depan Kartu', text: card.front };
      const hintTxt = this.add.text(0, cardH / 2 - 34, '👆 Ketuk kartu untuk membalik 3D ↻', {
        fontFamily: FONTS.body, fontSize: '15px', fontStyle: 'bold', color: '#0F766E',
      }).setOrigin(0.5);
      this.cardGroup.add([fFit.textObj, hintTxt]);
    } else {
      const sfFit = createFittedText(this, {
        x: 0,
        y: -cardH / 2 + 86,
        text: card.front,
        maxW: cardW - 96,
        maxH: 46,
        startFontSize: 20,
        minFontSize: 13,
        style: { fontFamily: FONTS.body, color: '#64748B' },
      });
      const bFit = createFittedText(this, {
        x: 0,
        y: 12,
        text: card.back,
        maxW: cardW - 64,
        maxH: cardH - 165,
        startFontSize: card.back.length > 28 ? 26 : 38,
        minFontSize: 14,
        style: { color: '#15803D' },
      });
      if (sfFit.truncated || bFit.truncated) {
        truncatedFull = { title: '📖 Isi Kartu Lengkap', text: `Depan:\n${card.front}\n\nBelakang:\n${card.back}` };
      }
      const hintTxt = this.add.text(0, cardH / 2 - 34, 'Seberapa ingat kamu dengan kartu ini?', {
        fontFamily: FONTS.body, fontSize: '15px', fontStyle: 'bold', color: '#0F766E',
      }).setOrigin(0.5);
      this.cardGroup.add([sfFit.textObj, bFit.textObj, hintTxt]);
    }

    if (truncatedFull) {
      const info = truncatedFull;
      const fullBtn = createGlossyButton(this, {
        x: -cardW / 2 + 84, y: cardH / 2 - 34, w: 132, h: 42, color: 'grey', label: '📖 Penuh', fontSize: 13,
        onClick: () => {
          this.responseClock?.pause('modal');
          openFullTextModal(this, { ...info, onClose: () => this.responseClock?.resume('modal') });
        },
      });
      fullBtn.setSize(132, 42);
      fullBtn.input.hitArea.setTo(0, 0, 132, 42);
      this.cardGroup.add(fullBtn);
    }

    // Card tap / swipe support (excluding speaker button area)
    cardBg.setSize(cardW, cardH).setInteractive({ useHandCursor: true });
    let swipeStart = null;
    cardBg.on('pointerdown', (ptr) => { swipeStart = { x: ptr.x, y: ptr.y }; });
    cardBg.on('pointerup', (ptr) => {
      if (!swipeStart || this.busy) return;
      const dx = ptr.x - swipeStart.x;
      const dy = ptr.y - swipeStart.y;
      swipeStart = null;
      if (!this.isFlipped) {
        this.flipCard();
      } else if (dx < -70) {
        this.submitRating('AGAIN');
      } else if (dy < -70) {
        this.submitRating('EASY');
      }
    });

    this.uiLayer.add(this.cardGroup);

    // Bottom Controls: Flip button OR 4 FSRS Rating Buttons
    const ctrlW = isPortrait ? Math.min(650, w - 32) : Math.min(660, cardW);
    const ctrlX = isPortrait ? w / 2 : cardX;
    const ctrlY = isPortrait ? cardY + cardH / 2 + 95 : cardY + cardH / 2 + 78;

    if (!this.isFlipped) {
      const flipBtn = createGlossyButton(this, {
        x: ctrlX, y: ctrlY, w: ctrlW, h: 76, color: 'yellow', label: '↻ BALIK KARTU (LIHAT ARTI)', fontSize: 22,
        onClick: () => this.flipCard(),
      });
      this.uiLayer.add(flipBtn);
    } else {
      const specs = [
        { rate: 'AGAIN', col: 'red', label: '😵 Ulangi' },
        { rate: 'HARD', col: 'yellow', label: '😕 Sulit' },
        { rate: 'GOOD', col: 'green', label: '🙂 Hafal' },
        { rate: 'EASY', col: 'blue', label: '🤩 Mudah' },
      ];
      const cols = isPortrait ? 2 : 4;
      const gap = 12;
      const bw = Math.floor((ctrlW - gap * (cols - 1)) / cols);
      const startX = ctrlX - ctrlW / 2 + bw / 2;

      specs.forEach((sp, i) => {
        const bx = startX + (i % cols) * (bw + gap);
        const by = ctrlY + Math.floor(i / cols) * 90;
        const iv = card.preview?.[sp.rate] || '';
        const b = createGlossyButton(this, {
          x: bx, y: by, w: bw, h: 78, color: sp.col, label: `${sp.label}\n(${iv})`, fontSize: 17,
          disabled: this.busy,
          onClick: () => this.submitRating(sp.rate),
        });
        this.uiLayer.add(b);
      });
    }

    if (resetState) {
      this.tweens.add({
        targets: this.cardGroup,
        y: cardY,
        alpha: 1,
        duration: 200,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          // FSRS Integrity Rule 1: Clock starts ONLY after entry animation finishes!
          if (!this.busy) this.responseClock?.start();
        },
      });
    }
  }

  flipCard() {
    if (this.isFlipped || this.busy || !this.cardGroup) return;
    gameAudio.playClick();
    this.tweens.add({
      targets: this.cardGroup,
      scaleX: 0,
      duration: 110,
      ease: 'Quad.easeIn',
      onComplete: () => {
        if (!this._alive || this.busy) return;
        this.isFlipped = true;
        this.presentCard(false);
        this.cardGroup.setScale(0, 1);
        this.tweens.add({ targets: this.cardGroup, scaleX: 1, duration: 130, ease: 'Quad.easeOut' });
      },
    });
  }

  async submitRating(rating) {
    if (this.busy || !this.isFlipped) return;
    this.busy = true;
    const card = this.queue[this.index];
    const responseTimeMs = this.responseClock ? this.responseClock.stop() : 1000;
    const snap = this.responseClock ? this.responseClock.snapshot() : { usedAudio: false, audioDurationMs: 0, pauseDurationMs: 0 };

    if (rating === 'AGAIN') gameAudio.playSoftHurt();
    else gameAudio.playAttack(rating === 'EASY');

    try {
      const res = await PetBattleAPI.submitReview({
        externalUserId: gameStore.state.userId,
        displayName: gameStore.state.displayName,
        itemId: card.id,
        rating,
        responseTimeMs,
      });

      const { expGain, manaGain, coinsGain } = computeStudyRewards(rating);
      const st = gameStore.state;
      const nextMana = Math.min(100, (st.client.mana || 0) + manaGain);
      const qUpd = advanceDailyQuests(st.client.quests, { reviews: 1 });
      const nextStreak = updateDailyStreak(st.client.streak);
      this.sessionExp += expGain;
      this.sessionMana += manaGain;
      this.reviewedCount += 1;

      const wasPending = Boolean(card.isDue || card.cardState === 'NEW' || card.priorityRank <= 1);
      const nextDueCount = rating !== 'AGAIN' && wasPending
        ? Math.max(0, (st.dueCount || 0) - 1)
        : (st.dueCount || 0);
      gameStore.patch({ points: st.points + coinsGain, exp: st.exp + expGain, dueCount: nextDueCount });
      gameStore.patchClient({
        coins: (st.client.coins || 0) + coinsGain + qUpd.rewardCoins,
        mana: nextMana,
        quests: qUpd.quests,
        streak: nextStreak,
      });

      const lg = res?.log || {};
      const cd = res?.card || {};
      await recordAnalyticsEvent({
        kind: 'dojo_review',
        userId: st.userId,
        sessionId: this.sessionId,
        itemId: card.id,
        flashcardId: card.id,
        cardFront: card.front,
        group: card.cardState,
        lastClaim: rating,
        isCorrect: rating !== 'AGAIN',
        timeout: false,
        retry: Boolean(card._retried),
        responseTimeMs,
        usedAudio: snap.usedAudio,
        audioDurationMs: snap.audioDurationMs,
        pauseDurationMs: snap.pauseDurationMs,
        retrievability: lg.retrievability ?? null,
        stabilityBefore: lg.stabilityBefore ?? null,
        stabilityAfter: lg.stabilityAfter ?? cd.stability ?? null,
        difficultyBefore: lg.difficultyBefore ?? null,
        difficultyAfter: lg.difficultyAfter ?? cd.difficulty ?? null,
        difficultyPenalty: lg.difficultyPenalty ?? null,
        scheduledDays: cd.scheduledDays ?? null,
        scheduledMinutes: cd.scheduledMinutes ?? null,
      });

      // Keep legacy AGAIN repeat once per session (§2 #12)
      if (rating === 'AGAIN' && !card._retried) {
        this.queue.push({ ...card, _retried: true });
      }

      const c = res?.card;
      const nextText = c?.scheduledDays > 0 ? `${c.scheduledDays} hari lagi` : `${c?.scheduledMinutes || 1} mnt lagi`;
      this.statusLine = `+${expGain} EXP & +${manaGain}% ⚡Mana! • Jadwal: ${nextText}`;
      if (this.statusTxt) this.statusTxt.setText(this.statusLine);
      if (this.petSpr?.setPose) this.petSpr.setPose(rating === 'AGAIN' ? 'idle' : 'happy');

      // Mana orb flying from card to Mana bar
      if (this.cardGroup && this.manaBarTarget) {
        const orb = this.add.circle(this.cardGroup.x, this.cardGroup.y, 16, PALETTE.actionGold).setStrokeStyle(3, 0xffffff).setDepth(60);
        this.tweens.add({
          targets: orb,
          x: this.manaBarTarget.x,
          y: this.manaBarTarget.y,
          scale: 0.5,
          duration: 360,
          ease: 'Cubic.easeInOut',
          onComplete: () => {
            orb.destroy();
            burstParticles(this, this.manaBarTarget.x, this.manaBarTarget.y, PALETTE.actionGold, 10, 55);
          },
        });
      }
      if (this.petSpr) spawnDamagePopup(this, this.petSpr.x, this.petSpr.y - 80, `+${manaGain}% ⚡`, `+${expGain} EXP`, '#FDE047');

      await gameStore.persistProgress();

      this.time.delayedCall(520, () => {
        if (!this._alive) return;
        this.index += 1;
        this.presentCard(true);
      });
    } catch (err) {
      this.busy = false;
      this.statusLine = err.message || 'Gagal menyimpan rating FSRS. Coba ketuk lagi.';
      if (this.statusTxt) this.statusTxt.setText(this.statusLine);
    }
  }

  renderSummary() {
    this.renderBackground();
    this.uiLayer.removeAll(true);
    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w;
    const st = gameStore.state;
    const evo = getEvolutionInfo(st.exp, st.client.speciesId);

    const cardW = isPortrait ? Math.min(640, w - 36) : 680;
    const cardH = isPortrait ? 620 : 480;
    const panel = createToonPanel(this, { x: w / 2, y: h / 2, w: cardW, h: cardH, radius: 28 });

    const title = this.add.text(w / 2, h / 2 - cardH / 2 + 56, '⚡ Latihan Dojo Selesai!', {
      fontFamily: FONTS.display, fontSize: '30px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);

    const petSpr = createPetAvatar(this, {
      x: w / 2, y: h / 2 - 42, speciesId: st.client.speciesId, exp: st.exp,
      hatId: st.client.equipped?.hat || 'none', auraId: st.client.equipped?.aura || 'aura_none',
      pose: 'happy', maxSize: 200,
    });
    burstParticles(this, w / 2, h / 2 - 45, PALETTE.actionGold, 20, 130);

    const stats = this.add.text(w / 2, h / 2 + 86,
      `${this.reviewedCount} kartu diulas  •  +${this.sessionExp} EXP (${evo.name})\n⚡ Mana sekarang: ${st.client.mana || 0}%`, {
        fontFamily: FONTS.body, fontSize: '19px', fontStyle: 'bold', color: '#1E293B', align: 'center',
      }).setOrigin(0.5);

    const btnY = h / 2 + cardH / 2 - 68;
    const bw = isPortrait ? Math.floor((cardW - 60) / 2) : 260;
    const battleBtn = createGlossyButton(this, {
      x: w / 2 - bw / 2 - 10, y: btnY, w: bw, h: 72, color: 'yellow', label: '⚔️ Serang Arena!', fontSize: 21,
      onClick: () => this.scene.start('BattleScene', { biomeIdx: 0 }),
    });
    const hubBtn = createGlossyButton(this, {
      x: w / 2 + bw / 2 + 10, y: btnY, w: bw, h: 72, color: 'blue', label: '🏝️ Pulau Monster', fontSize: 21,
      onClick: () => this.scene.start('LauncherScene'),
    });

    this.uiLayer.add([panel, title, petSpr, stats, battleBtn, hubBtn]);
  }
}
