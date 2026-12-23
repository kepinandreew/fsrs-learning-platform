// Fase 3 Full Battle Scene — 2 Orientations (1280x720 & 720x1280), Penguji Cerdas, 3 Waves + Boss, Automatic Pace (§9.8)
import Phaser from 'phaser';
import { PALETTE, FONTS } from '../data/palette.js';
import { BIOMES } from '../data/biomes.js';
import { gameStore } from '../core/store.js';
import { PetBattleAPI } from '../core/api.js';
import { gameAudio } from '../core/audio.js';
import { createResponseClock } from '../core/clock.js';
import { computeQuestionBudgetMs, getHitZone, updatePaceAfterBattle } from '../core/pace.js';
import { recordAnalyticsEvent, getRecentAnsweredItemIds } from '../core/analytics.js';
import { selectSmartBattleQuestions } from '../logic/selector.js';
import { buildWavePlan, resolveWaveTransition } from '../logic/waves.js';
import { getEvolutionInfo } from '../logic/evolution.js';
import { buildChoiceOrder, resolveDisplayIndexForOriginal, getChoiceGridLayout } from '../logic/deckProfile.js';
import { createFittedText, openFullTextModal, loadRemoteImageTexture } from '../ui/FitText.js';
import {
  PLAYER_MAX_HEARTS, MANA_PER_CORRECT, EXP_PER_CORRECT,
  VICTORY_BONUS_COINS, PARTICIPATION_COINS,
  computePlayerDamage, isUltimateReady, computeAnswerCoins, computeBattleStars,
} from '../logic/damage.js';
import { createToonPanel, createGlossyButton, createProgressBar } from '../ui/ToonWidgets.js';
import { createPetAvatar } from '../ui/PetAvatar.js';
import { advanceDailyQuests, updateDailyStreak } from '../logic/quests.js';
import { burstParticles, spawnDamagePopup, playElementAttackFX } from '../fx/BattleFX.js';

export class BattleScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BattleScene' });
  }

  init(data) {
    this._alive = true;
    this.biomeIdx = Number.isInteger(data?.biomeIdx) ? data.biomeIdx : 0;
    this.biome = BIOMES[this.biomeIdx] || BIOMES[0];
    this.phase = 'INTRO';
    this.sessionId = `bs-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this.questions = [];
    this.selectorSummary = null;
    this.waves = [];
    this.waveIdx = 0;
    this.waveQOffset = 0;
    this.qIndex = 0;

    this.hearts = PLAYER_MAX_HEARTS;
    this.combo = 0;
    this.ultChargeCombo = 0;
    this.bestCombo = 0;
    this.ultimateArmed = false;
    this.sessionCorrect = 0;
    this.sessionAnswered = 0;
    this.sessionCoins = 0;
    this.sessionExp = 0;
    this.paceOutcomes = [];
    this.spotCheckResults = [];

    this.currentBudgetMs = 18000;
    this.responseClock = null;
    this.currentPetPose = 'idle';
    this.choiceButtons = [];
    this.feedbackText = '';
    this.lastSelectedIdx = -1;
    this.lastCorrectIdx = -1;
    this.topHudWrap = null;
    this.isPaused = false;
  }

  async create() {
    this.bgLayer = this.add.container(0, 0);
    this.actorLayer = this.add.container(0, 0).setDepth(10);
    this.ringGraphics = this.add.graphics().setDepth(15);
    this.feverGraphics = this.add.graphics().setDepth(60);
    this.uiLayer = this.add.container(0, 0).setDepth(25);
    this.modalLayer = this.add.container(0, 0).setDepth(120);

    this.onVisChange = () => {
      if (!this.responseClock) return;
      if (document.hidden) this.responseClock.pause('hidden');
      else this.responseClock.resume('hidden');
    };
    document.addEventListener('visibilitychange', this.onVisChange);
    this.scale.on('resize', this.handleResize, this);

    this.input.keyboard?.on('keydown', (ev) => {
      if (this.phase !== 'ANSWERING') return;
      const map = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, KeyA: 0, KeyB: 1, KeyC: 2, KeyD: 3 };
      if (map[ev.code] !== undefined) this.handleAnswer(map[ev.code]);
    });

    this.events.once('shutdown', () => {
      this._alive = false;
      this.isPaused = false;
      this.time.paused = false;
      this.tweens.resumeAll();
      document.removeEventListener('visibilitychange', this.onVisChange);
      this.scale.off('resize', this.handleResize, this);
      gameAudio.startBgm('normal', this.biome.idx);
    });

    this.drawBackdropOnly();
    this.showArenaLoading();
    await this.prepareBattleData();
  }

  drawBackdropOnly() {
    const w = this.scale.width;
    const h = this.scale.height;
    this.bgLayer.removeAll(true);
    const bgKey = this.textures.exists(this.biome.bgKey) ? this.biome.bgKey : 'bg_hutan_zamrud';
    const bg = this.add.image(w / 2, h / 2, bgKey);
    bg.setScale(Math.max(w / bg.width, h / bg.height));
    if (bgKey === 'bg_hutan_zamrud' && this.biome.idx > 0) bg.setTint(this.biome.skyTint);
    this.bgLayer.add(bg);
  }

  showArenaLoading() {
    const { width, height } = this.scale;
    this.uiLayer.removeAll(true);
    const card = createToonPanel(this, { x: width / 2, y: height / 2, w: Math.min(440, width - 48), h: 148 });
    const txt = this.add.text(width / 2, height / 2, `⚔️ Menyiapkan ${this.biome.name}...`, {
      fontFamily: FONTS.display, fontSize: '24px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);
    this.uiLayer.add([card, txt]);
  }

  async prepareBattleData() {
    try {
      const st = gameStore.state;
      const isStale = Date.now() - (st.lastItemsFetchAt || 0) > 30_000;
      if (!st.items.length || isStale) await gameStore.refreshDeckData();
      if (!this._alive) return;

      const cooldownIds = await getRecentAnsweredItemIds(st.userId).catch(() => new Set());
      if (!this._alive) return;

      const picked = selectSmartBattleQuestions({
        items: gameStore.state.items,
        dueData: gameStore.state.dueData,
        recentAnsweredIds: cooldownIds,
        targetCount: 7,
      });

      this.questions = picked.questions;
      this.selectorSummary = picked.summary;

      if (this.questions.length === 0) {
        this.renderEmptyDeckNotice('Topik ini belum memiliki soal Pilihan Ganda.\nSilakan pilih topik lain di Pulau Monster!');
        return;
      }

      this.waves = buildWavePlan(this.questions.length, this.biomeIdx);
      this.waveIdx = 0;
      this.qIndex = 0;
      this.startStage = getEvolutionInfo(gameStore.state.exp, gameStore.state.client.speciesId).stage;

      this.uiLayer.removeAll(true);
      this.layoutArena();
      this.enterWaveIntro();
    } catch (err) {
      if (this._alive) {
        this.renderEmptyDeckNotice(err?.message || 'Gagal menyiapkan arena. Coba periksa koneksi server ya!');
      }
    }
  }

  renderEmptyDeckNotice(msg) {
    const { width, height } = this.scale;
    this.drawBackdropOnly();
    this.uiLayer.removeAll(true);
    const card = createToonPanel(this, { x: width / 2, y: height / 2, w: Math.min(540, width - 40), h: 250 });
    const txt = this.add.text(width / 2, height / 2 - 42, msg, {
      fontFamily: FONTS.body, fontSize: '19px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
      wordWrap: { width: Math.min(480, width - 72) }, align: 'center',
    }).setOrigin(0.5);
    const btn = createGlossyButton(this, {
      x: width / 2, y: height / 2 + 56, w: 260, h: 68, color: 'yellow', label: '🏝️ Kembali ke Pulau',
      onClick: () => this.scene.start('LauncherScene'),
    });
    this.uiLayer.add([card, txt, btn]);
  }

  handleResize() {
    if (!this._alive || !this.waves.length) return;
    this.layoutArena();
    if (this.phase === 'ANSWERING' || this.phase.startsWith('RESOLVE')) {
      this.renderQuestionDeck(false);
    }
    if (this.modalLayer?.list?.length > 0) {
      this.modalLayer.removeAll(true);
      this.openPauseModal();
    }
  }

  resolvePetTexKey(pose = 'idle') {
    const sp = gameStore.state.client.speciesId;
    const prefix = sp === 'water' ? 'aquamon_lv1' : sp === 'leaf' ? 'leafmon_lv1' : 'ignimon_lv1';
    const wanted = `${prefix}_${pose}`;
    if (this.textures.exists(wanted)) return wanted;
    if (this.textures.exists(`${prefix}_idle`)) return `${prefix}_idle`;
    return this.textures.exists(`ignimon_lv1_${pose}`) ? `ignimon_lv1_${pose}` : 'ignimon_lv1_idle';
  }

  setPetPose(pose) {
    this.currentPetPose = pose;
    if (!this.petSprite) return;
    if (this.petSprite.setPose) {
      this.petSprite.setPose(pose);
    } else {
      const key = this.resolvePetTexKey(pose);
      this.petSprite.setTexture(key);
    }
  }

  layoutArena() {
    const w = this.scale.width;
    const h = this.scale.height;
    this.isPortrait = h > w;

    this.bgLayer.removeAll(true);
    const bgKey = this.textures.exists(this.biome.bgKey) ? this.biome.bgKey : 'bg_hutan_zamrud';
    const bg = this.add.image(w / 2, h / 2, bgKey);
    bg.setScale(Math.max(w / bg.width, h / bg.height));
    if (bgKey === 'bg_hutan_zamrud' && this.biome.idx > 0) bg.setTint(this.biome.skyTint);
    this.bgLayer.add(bg);

    this.petPos = this.isPortrait ? { x: Math.round(w * 0.27), y: Math.round(h * 0.34) } : { x: Math.round(w * 0.21), y: Math.round(h * 0.30) };
    this.enemyPos = this.isPortrait ? { x: Math.round(w * 0.73), y: Math.round(h * 0.25) } : { x: Math.round(w * 0.77), y: Math.round(h * 0.31) };
    this.petMaxSize = this.isPortrait ? 195 : 240;

    this.actorLayer.removeAll(true);
    const petShadow = this.add.ellipse(this.petPos.x, this.petPos.y + (this.isPortrait ? 92 : 108), 184, 34, 0x0f172a, 0.34);
    const enemyShadow = this.add.ellipse(this.enemyPos.x, this.enemyPos.y + (this.isPortrait ? 92 : 108), 192, 36, 0x0f172a, 0.34);

    const st = gameStore.state;
    this.petSprite = createPetAvatar(this, {
      x: this.petPos.x,
      y: this.petPos.y,
      speciesId: st.client.speciesId,
      exp: st.exp,
      hatId: st.client.equipped?.hat || 'none',
      auraId: st.client.equipped?.aura || 'aura_none',
      pose: this.currentPetPose,
      maxSize: this.petMaxSize,
    });

    const curWave = this.waves[this.waveIdx] || this.waves[0];
    const enemyTex = this.textures.exists(curWave.spriteKey) ? curWave.spriteKey : (curWave.isBoss ? 'boss_raja_slime' : 'enemy_jamur_hutan');
    const enemyAura = this.biome.idx > 0 || curWave.isBoss
      ? this.add.circle(this.enemyPos.x, this.enemyPos.y + 8, this.isPortrait ? 82 : 108, this.biome.accentHex, curWave.isBoss ? 0.22 : 0.14)
        .setStrokeStyle(3, this.biome.accentHex, curWave.isBoss ? 0.72 : 0.45)
      : null;
    this.enemySprite = this.add.image(this.enemyPos.x, this.enemyPos.y, enemyTex);
    const enemyMaxPx = (this.isPortrait ? 200 : 265) * (curWave.isBoss ? 1.12 : 0.92);
    const eScale = Math.min(enemyMaxPx / this.enemySprite.width, enemyMaxPx / this.enemySprite.height);
    this.enemyBaseScale = eScale;
    this.enemySprite.setScale(eScale);
    if (curWave.phase2Triggered) this.enemySprite.setTint(0xffb4c0);
    else if (this.biome.idx > 0 && enemyTex !== curWave.spriteKey) this.enemySprite.setTint(this.biome.skyTint);

    this.tweens.add({
      targets: this.petSprite,
      y: this.petPos.y - 9,
      duration: 950,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.tweens.add({
      targets: this.enemySprite,
      y: this.enemyPos.y - 10,
      duration: 1080,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.actorLayer.add([petShadow, enemyShadow, ...(enemyAura ? [enemyAura] : []), this.petSprite, this.enemySprite]);
    this.renderTopHud();
  }

  renderTopHud() {
    if (this.topHudWrap) this.topHudWrap.destroy();
    const w = this.scale.width;
    const h = this.scale.height;
    this.topHudWrap = this.add.container(0, 0).setDepth(30);

    const evo = getEvolutionInfo(gameStore.state.exp, gameStore.state.client.speciesId);
    const curWave = this.waves[this.waveIdx] || this.waves[0];

    // Left panel: Pet Name + 5 Hearts (scales cleanly on 960..1600 landscape & 720 portrait)
    const lw = this.isPortrait ? Math.min(260, Math.floor(w * 0.36)) : Math.min(340, Math.floor((w - 130) * 0.34));
    const ew = this.isPortrait ? w - 36 : Math.min(340, Math.floor((w - 130) * 0.34));
    const cw = this.isPortrait
      ? Math.max(160, w - 116 - lw)
      : Math.max(170, Math.min(280, w - 140 - lw - ew));
    const lCard = createToonPanel(this, { x: 18 + lw / 2, y: 42, w: lw, h: 58, radius: 18 });
    const heartsStr = '❤'.repeat(this.hearts) + '♡'.repeat(Math.max(0, PLAYER_MAX_HEARTS - this.hearts));
    const lTxt = this.add.text(18 + lw / 2, 42, `${evo.name}  ${heartsStr}`, {
      fontFamily: FONTS.display, fontSize: lw < 290 ? '17px' : '21px', fontStyle: 'bold', color: '#BE123C',
    }).setOrigin(0.5);

    // Center pill: Wave & Combo
    const cx = this.isPortrait ? 28 + lw + cw / 2 : Math.round((18 + lw + w - 92 - ew) / 2);
    const cCard = createToonPanel(this, {
      x: cx, y: 42, w: cw, h: 58, radius: 18,
      fill: this.combo >= 3 ? PALETTE.actionOrange : PALETTE.toonBrown,
      stroke: PALETTE.actionGold, strokeWidth: 3,
    });
    const comboTag = this.combo >= 3 ? `🔥 FEVER x${this.combo}!` : this.combo >= 2 ? `⚡ x${this.combo}` : '';
    const cTxt = this.add.text(cx, 42, `Gel ${curWave.waveNumber}/${curWave.totalWaves} ${comboTag}`.trim(), {
      fontFamily: FONTS.display, fontSize: cw < 220 ? '15px' : '19px', fontStyle: 'bold', color: '#FEF08A',
    }).setOrigin(0.5);

    // Right: Enemy HP Bar + Pause button ⏸
    const pauseBtn = createGlossyButton(this, {
      x: w - 46, y: 42, w: 68, h: 64, color: 'yellow', label: '⏸', fontSize: 22,
      onClick: () => this.openPauseModal(),
    });

    const ex = this.isPortrait ? w / 2 : w - 92 - ew / 2;
    const ey = this.isPortrait ? 104 : 42;
    const eCard = createToonPanel(this, { x: ex, y: ey, w: ew, h: 56, radius: 18, fill: PALETTE.slateDark, stroke: PALETTE.softCoral, strokeWidth: 4 });
    const eBar = createProgressBar(this, {
      x: ex, y: ey + 11, w: ew - 36, h: 16, fillHex: PALETTE.softCoral, bgHex: 0x0f172a, borderHex: 0xfda4af,
      ratio: curWave.hp / Math.max(1, curWave.maxHp),
    });
    const eTxt = this.add.text(ex, ey - 10, `${curWave.isBoss ? '👑 ' : ''}${curWave.enemyName}  (${curWave.hp}/${curWave.maxHp} HP)`, {
      fontFamily: FONTS.display, fontSize: '16px', fontStyle: 'bold', color: '#FFF1F2',
    }).setOrigin(0.5);

    // Mana Bar + Ultimate Button under Pet (positioned safely below pet feet & shadow across all evolution stages)
    const mana = gameStore.state.client.mana || 0;
    const ultReady = isUltimateReady({ mana, combo: this.ultChargeCombo });
    const petBottomOffset = Math.round(((this.petMaxSize || (this.isPortrait ? 195 : 240)) / 2) * 1.12);
    const manaY = this.petPos.y + petBottomOffset + (this.isPortrait ? 44 : 42);
    const ultBtn = createGlossyButton(this, {
      x: this.petPos.x,
      y: manaY,
      w: this.isPortrait ? 210 : 250,
      h: 64,
      color: this.ultimateArmed ? 'green' : ultReady ? 'yellow' : 'grey',
      label: this.ultimateArmed
        ? `⚡ ${evo.ultName} SIAP!`
        : ultReady
          ? `⚡ AKTIFKAN ULTIMATE!`
          : `⚡ Mana ${mana}%`,
      fontSize: 16,
      disabled: !ultReady,
      onClick: () => {
        this.ultimateArmed = !this.ultimateArmed;
        this.renderTopHud();
      },
    });

    this.topHudWrap.add([lCard, lTxt, cCard, cTxt, eCard, eBar, eTxt, pauseBtn, ultBtn]);

    // Fever border glow when combo >= 3
    this.feverGraphics.clear();
    if (this.combo >= 3) {
      this.feverGraphics.lineStyle(10, PALETTE.actionGold, 0.55);
      this.feverGraphics.strokeRoundedRect(5, 5, w - 10, h - 10, 20);
    }
  }

  enterWaveIntro() {
    this.phase = 'WAVE_INTRO';
    const curWave = this.waves[this.waveIdx];
    this.setPetPose('idle');
    this.layoutArena();

    const { width, height } = this.scale;
    const banner = createToonPanel(this, {
      x: width / 2, y: height * 0.44, w: Math.min(540, width - 48), h: 104,
      fill: curWave.isBoss ? PALETTE.toonBrown : PALETTE.creamBg,
      stroke: curWave.isBoss ? PALETTE.actionGold : PALETTE.toonBrown,
    }).setDepth(80);
    const shortTag = this.questions.length < 7 ? ` • Battle singkat (${this.questions.length} soal)` : '';
    const title = this.add.text(width / 2, height * 0.44, curWave.isBoss
      ? `👑 BOSS MUNCUL: ${curWave.enemyName.toUpperCase()}!`
      : `⚔️ Gelombang ${curWave.waveNumber}: ${curWave.enemyName}!${shortTag}`, {
      fontFamily: FONTS.display, fontSize: this.isPortrait ? '22px' : '25px', fontStyle: 'bold',
      color: curWave.isBoss ? '#FEF08A' : PALETTE.css.toonBrown,
      wordWrap: { width: Math.min(500, width - 72) }, align: 'center',
    }).setOrigin(0.5).setDepth(81);

    this.time.delayedCall(650, () => {
      banner.destroy();
      title.destroy();
      if (!this._alive) return;
      this.presentCurrentQuestion();
    });
  }

  presentCurrentQuestion() {
    const curWave = this.waves[this.waveIdx];
    if (!curWave || this.qIndex >= this.questions.length) {
      this.finishBattle(Boolean(curWave && curWave.hp <= 0));
      return;
    }

    // Boss final-question telegraph (§9.8)
    if (curWave.isBoss && this.qIndex === this.questions.length - 1) {
      const popX = Math.min(this.scale.width - 155, this.enemyPos.x);
      spawnDamagePopup(this, popX, this.enemyPos.y - 90, '⚡ SERANGAN PUNCAK!', 'Jawab cepat!', '#FB7185');
    }

    this.phase = 'QUESTION_READY';
    this.feedbackText = '';
    this.lastSelectedIdx = -1;
    this.lastCorrectIdx = -1;
    this.lastSelectedDispIdx = -1;
    this.lastCorrectDispIdx = -1;

    const q = this.questions[this.qIndex];
    q._choiceOrder = buildChoiceOrder(q.choices);
    q._imgKey = null;
    q._clientEventId = PetBattleAPI.makeEventId();
    const m = gameStore.state.client.pace?.m || 1.25;
    this.currentBudgetMs = computeQuestionBudgetMs(q.question, q.choices, m);
    this.responseClock = createResponseClock();

    const myQIdx = this.qIndex;
    if (q.imageUrl) {
      loadRemoteImageTexture(this, q.imageUrl, 2500).then((key) => {
        if (!this._alive || this.qIndex !== myQIdx) return;
        q._imgKey = key;
        this.renderQuestionDeck(true);
      });
      return;
    }

    this.renderQuestionDeck(true);
  }

  renderQuestionDeck(animateEntry = true) {
    this.uiLayer.removeAll(true);
    this.choiceButtons = [];

    const w = this.scale.width;
    const h = this.scale.height;
    const q = this.questions[this.qIndex];
    if (!q) return;

    const order = Array.isArray(q._choiceOrder) && q._choiceOrder.length > 0
      ? q._choiceOrder
      : (q._choiceOrder = buildChoiceOrder(q.choices));
    const { cols, rows } = getChoiceGridLayout(order.length, this.isPortrait);
    const hasImg = Boolean(q._imgKey && this.textures.exists(q._imgKey));

    const deckW = this.isPortrait ? Math.min(670, w - 28) : Math.min(1120, w - 80);
    const gap = 12;
    const btnW = Math.floor((deckW - gap * (cols - 1)) / cols);
    const btnH = this.isPortrait
      ? (rows >= 3 ? 74 : 84)
      : (rows >= 2 ? 72 : 84);
    const answersTotalH = rows * btnH + (rows - 1) * gap;
    const qBoxH = this.isPortrait ? (hasImg ? 154 : 126) : (hasImg ? 116 : 94);
    const bottomPad = 18;
    const row0Y = h - bottomPad - answersTotalH + btnH / 2;
    const qBoxY = row0Y - btnH / 2 - 14 - qBoxH / 2;

    const deckWrap = this.add.container(0, animateEntry ? 45 : 0);
    if (animateEntry) deckWrap.setAlpha(0);

    const qPanel = createToonPanel(this, { x: w / 2, y: qBoxY, w: deckW, h: qBoxH, radius: 22 });
    deckWrap.add(qPanel);

    let textLeftPad = 24;
    if (hasImg) {
      const imgMaxW = this.isPortrait ? 118 : 138;
      const imgMaxH = qBoxH - 20;
      const qImg = this.add.image(w / 2 - deckW / 2 + 16 + imgMaxW / 2, qBoxY, q._imgKey);
      qImg.setScale(Math.min(imgMaxW / qImg.width, imgMaxH / qImg.height));
      deckWrap.add(qImg);
      textLeftPad = 24 + imgMaxW + 12;
    }

    const rightControlsW = 92;
    const qFitted = createFittedText(this, {
      x: w / 2 - deckW / 2 + textLeftPad,
      y: qBoxY,
      text: q.question,
      maxW: Math.max(120, deckW - textLeftPad - rightControlsW),
      maxH: qBoxH - 20,
      startFontSize: this.isPortrait ? 22 : 25,
      minFontSize: 13,
      originX: 0,
      originY: 0.5,
      style: { align: 'left' },
    });
    deckWrap.add(qFitted.textObj);

    const qLang = gameStore.state.deckLangs?.question || 'id-ID';
    const spkBtn = createGlossyButton(this, {
      x: w / 2 + deckW / 2 - 46,
      y: qBoxY,
      w: 68,
      h: 64,
      color: 'blue',
      label: '',
      iconKey: 'icon_play',
      onClick: () => gameAudio.speakText(q.question, q.audioUrl, this.responseClock, qLang),
    });
    deckWrap.add(spkBtn);

    const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
    const colors = ['green', 'blue', 'yellow', 'red', 'blue', 'green'];
    const startX = w / 2 - deckW / 2 + btnW / 2;
    let anyTruncated = qFitted.truncated;

    order.forEach((entry, dispIdx) => {
      const col = dispIdx % cols;
      const row = Math.floor(dispIdx / cols);
      const bx = startX + col * (btnW + gap);
      const by = row0Y + row * (btnH + gap);

      let btnCol = colors[dispIdx % colors.length];
      if (this.lastCorrectDispIdx >= 0) {
        if (dispIdx === this.lastCorrectDispIdx) btnCol = 'green';
        else if (dispIdx === this.lastSelectedDispIdx) btnCol = 'red';
        else btnCol = 'grey';
      }

      const rawText = String(entry.text || '');
      const textMaxW = btnW - 84;
      const maxCharsApprox = Math.max(14, Math.floor((textMaxW / 7.5) * 2.4));
      let displayLabel = rawText;
      if (rawText.length > maxCharsApprox) {
        displayLabel = `${rawText.slice(0, maxCharsApprox - 1).trimEnd()}…`;
        anyTruncated = true;
      }
      const btnFont = displayLabel.length > 42 ? 13 : displayLabel.length > 26 ? 15 : displayLabel.length > 16 ? 17 : 20;

      const btn = createGlossyButton(this, {
        x: bx,
        y: by,
        w: btnW,
        h: btnH,
        color: btnCol,
        prefixBadge: letters[dispIdx] || String(dispIdx + 1),
        label: displayLabel,
        fontSize: btnFont,
        disabled: this.phase !== 'ANSWERING' && !animateEntry,
        onClick: () => this.handleAnswer(dispIdx),
      });

      if (this.lastCorrectDispIdx >= 0) {
        if (dispIdx === this.lastCorrectDispIdx) btn.showOutcomeBadge(true);
        else if (dispIdx === this.lastSelectedDispIdx) btn.showOutcomeBadge(false);
      }

      this.choiceButtons.push(btn);
      deckWrap.add(btn);
    });

    if (anyTruncated) {
      const fullText = [
        q.question,
        '',
        ...order.map((e, i) => `${letters[i]}. ${e.text}`),
      ].join('\n');
      const fullBtn = createGlossyButton(this, {
        x: w / 2 - deckW / 2 + 78,
        y: qBoxY - qBoxH / 2 - 22,
        w: 146,
        h: 40,
        color: 'grey',
        label: '📖 Teks Penuh',
        fontSize: 13,
        onClick: () => {
          this.responseClock?.pause('modal');
          openFullTextModal(this, {
            title: '📖 Soal & Pilihan Lengkap',
            text: fullText,
            onClose: () => this.responseClock?.resume('modal'),
          });
        },
      });
      fullBtn.setSize(146, 40);
      fullBtn.input.hitArea.setTo(0, 0, 146, 40);
      deckWrap.add(fullBtn);
    }

    if (this.feedbackText) {
      const fbY = this.isPortrait ? qBoxY - qBoxH / 2 - (anyTruncated ? 74 : 40) : qBoxY - qBoxH / 2 - 34;
      const fbW = this.isPortrait ? Math.min(deckW, 660) : Math.min(deckW - 290, 780);
      const fbX = this.isPortrait ? w / 2 : w / 2 + 130;
      const fbCard = createToonPanel(this, {
        x: fbX, y: fbY, w: fbW, h: 50, radius: 16,
        fill: this.lastSelectedIdx === this.lastCorrectIdx && this.lastCorrectIdx >= 0 ? 0xdcfce7 : 0xffe4e6,
        stroke: PALETTE.toonBrown, strokeWidth: 3,
      });
      const fbTxt = this.add.text(fbX, fbY, this.feedbackText, {
        fontFamily: FONTS.body, fontSize: '15px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
        wordWrap: { width: fbW - 28 }, align: 'center',
      }).setOrigin(0.5);
      deckWrap.add([fbCard, fbTxt]);
    }

    this.uiLayer.add(deckWrap);

    if (animateEntry) {
      this.tweens.add({
        targets: deckWrap,
        y: 0,
        alpha: 1,
        duration: 210,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          // FSRS Integrity Rule 1: Clock starts ONLY after entry animation finishes!
          if (this.phase === 'QUESTION_READY') {
            this.phase = 'ANSWERING';
            this.responseClock.start();
          }
        },
      });
    }
  }

  update() {
    this.ringGraphics.clear();
    if (this.isPaused || this.phase !== 'ANSWERING' || !this.responseClock || !this.enemyPos) return;

    const elapsed = this.responseClock.elapsedMs();
    const remMs = Math.max(0, this.currentBudgetMs - elapsed);
    if (remMs <= 0) {
      this.handleTimeout();
      return;
    }

    const { zone, ratio } = getHitZone(remMs, this.currentBudgetMs);
    const ringColor = zone === 'CRITICAL' ? PALETTE.zoneCrit : zone === 'NORMAL' ? PALETTE.zoneNormal : PALETTE.zoneWeak;
    const baseR = this.isPortrait ? 86 : 110;
    const dynamicR = baseR + ratio * 46;

    // Shrinking Attack-Charge Ring around enemy (§9.8)
    this.ringGraphics.lineStyle(zone === 'WEAK' ? 8 : 6, ringColor, 0.9);
    this.ringGraphics.strokeCircle(this.enemyPos.x, this.enemyPos.y, dynamicR);

    if (zone === 'WEAK') {
      const pulse = 0.2 + 0.15 * Math.sin(this.time.now * 0.014);
      this.ringGraphics.fillStyle(PALETTE.zoneWeak, pulse);
      this.ringGraphics.fillCircle(this.enemyPos.x, this.enemyPos.y, baseR * 0.92);
    }
  }

  async handleTimeout() {
    if (this.isPaused || this.phase !== 'ANSWERING') return;
    this.phase = 'RESOLVE_TIMEOUT';
    const finalMs = this.responseClock.stop();
    const snap = this.responseClock.snapshot();
    this.choiceButtons.forEach((b) => b.setDisabled(true));

    // Locked Rule §2 #11 & §4 Rule 3: Timeout is NEVER sent to /api/evaluation/quiz!
    const q = this.questions[this.qIndex];
    this.combo = 0;
    this.ultChargeCombo = 0;
    this.ultimateArmed = false;
    this.hearts = Math.max(0, this.hearts - 1);
    this.paceOutcomes.push({ correct: false, timeout: true, responseRatio: 1.0 });
    gameAudio.startBgm('normal', this.biome.idx);
    gameAudio.playSoftHurt();

    await recordAnalyticsEvent({
      kind: 'battle_quiz',
      userId: gameStore.state.userId,
      sessionId: this.sessionId,
      itemId: q.id,
      flashcardId: q.sourceFlashcardId || '',
      cardFront: (q.prompt || '').slice(0, 36),
      group: q._meta?.group || 'F',
      fallbackFlag: q._meta?.fallbackFlag || '',
      lastClaim: q._meta?.lastClaim || '',
      isCorrect: false,
      timeout: true,
      retry: false,
      budgetMs: this.currentBudgetMs,
      responseTimeMs: finalMs,
      usedAudio: snap.usedAudio,
      audioDurationMs: snap.audioDurationMs,
      pauseDurationMs: snap.pauseDurationMs,
      hitZone: 'TIMEOUT',
      combo: 0,
    });

    this.feedbackText = '⏰ Waktu habis! Musuh menyerang (-1 ❤). Ayo fokus di soal berikutnya!';
    this.setPetPose('hurt');
    this.renderTopHud();
    this.renderQuestionDeck(false);

    this.playEnemyCounterAttack(() => this.advanceTurn());
  }

  async handleAnswer(dispIndex) {
    if (this.phase !== 'ANSWERING') return;
    this.phase = 'RESOLVING';
    this.responseClock.pause('network');
    const responseTimeMs = this.responseClock.elapsedMs();
    this.choiceButtons.forEach((b) => b.setDisabled(true));

    const q = this.questions[this.qIndex];
    const order = Array.isArray(q._choiceOrder) ? q._choiceOrder : [];
    const origIndex = order[dispIndex]?.origIdx ?? dispIndex;
    const remMs = Math.max(0, this.currentBudgetMs - responseTimeMs);
    const { zone } = getHitZone(remMs, this.currentBudgetMs);
    const clientEventId = q._clientEventId || (q._clientEventId = PetBattleAPI.makeEventId());

    try {
      // Single idempotent submission to backend /quiz (§4 Rule 3) using ORIGINAL choice index!
      const res = await PetBattleAPI.submitQuiz({
        externalUserId: gameStore.state.userId,
        displayName: gameStore.state.displayName,
        itemId: q.id,
        selectedIndex: origIndex,
        responseTimeMs,
        sessionId: this.sessionId,
        clientEventId,
      });
      this.responseClock.stop();
      const snap = this.responseClock.snapshot();

      this.sessionAnswered += 1;
      this.lastSelectedIdx = origIndex;
      this.lastCorrectIdx = res.correctIndex;
      this.lastSelectedDispIdx = dispIndex;
      this.lastCorrectDispIdx = resolveDisplayIndexForOriginal(order, res.correctIndex);
      this.paceOutcomes.push({
        correct: Boolean(res.isCorrect),
        timeout: false,
        responseRatio: Math.min(1, responseTimeMs / Math.max(1, this.currentBudgetMs)),
      });

      if (q._meta?.group === 'V') {
        this.spotCheckResults.push({ claim: q._meta.lastClaim || 'GOOD', proven: Boolean(res.isCorrect) });
      }

      if (res.isCorrect) {
        this.phase = 'RESOLVE_CORRECT';
        await this.resolveCorrectHit(q, res, zone, responseTimeMs, snap);
      } else {
        this.phase = 'RESOLVE_WRONG';
        await this.resolveWrongHit(q, res, zone, responseTimeMs, snap);
      }
    } catch (err) {
      // Network error: re-open answering gracefully without double-counting
      this.phase = 'ANSWERING';
      this.choiceButtons.forEach((b) => b.setDisabled(false));
      this.responseClock.resume('network');
      this.feedbackText = err.message || 'Jaringan terputus, silakan ketuk jawaban sekali lagi.';
      this.renderQuestionDeck(false);
    }
  }

  async resolveCorrectHit(q, res, zone, responseTimeMs, snap) {
    const st = gameStore.state;
    const evo = getEvolutionInfo(st.exp, st.client.speciesId);
    const canUlt = isUltimateReady({ mana: st.client.mana, combo: this.ultChargeCombo });
    const fireUlt = Boolean(this.ultimateArmed && canUlt);

    const nextMana = fireUlt ? 0 : Math.min(100, (st.client.mana || 0) + MANA_PER_CORRECT);
    if (fireUlt) {
      this.ultimateArmed = false;
      this.ultChargeCombo = 0;
      gameAudio.playUltimate();
    } else {
      this.ultChargeCombo += 1;
      gameAudio.playAttack(zone === 'CRITICAL');
    }

    this.sessionCorrect += 1;
    this.combo += 1;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    if (this.combo >= 2) gameAudio.playCombo(this.combo);
    if (this.combo >= 3) gameAudio.startBgm('fever', this.biome.idx);

    const dmg = computePlayerDamage({ exp: st.exp, hitZone: zone, isUltimate: fireUlt });
    const earnedCoins = computeAnswerCoins({ serverScore: res.score, combo: this.combo });
    const curWave = this.waves[this.waveIdx];
    curWave.hp = Math.max(0, curWave.hp - dmg);

    this.sessionCoins += earnedCoins;
    this.sessionExp += EXP_PER_CORRECT;
    gameStore.patch({ points: st.points + earnedCoins, exp: st.exp + EXP_PER_CORRECT });
    gameStore.patchClient({ coins: (st.client.coins || 0) + earnedCoins, mana: nextMana });

    await recordAnalyticsEvent({
      kind: 'battle_quiz',
      userId: st.userId,
      sessionId: this.sessionId,
      itemId: q.id,
      flashcardId: q.sourceFlashcardId || '',
      cardFront: (q.prompt || '').slice(0, 36),
      group: q._meta?.group || 'F',
      fallbackFlag: q._meta?.fallbackFlag || '',
      lastClaim: q._meta?.lastClaim || '',
      isCorrect: true,
      timeout: false,
      retry: false,
      budgetMs: this.currentBudgetMs,
      responseTimeMs,
      usedAudio: snap.usedAudio,
      audioDurationMs: snap.audioDurationMs,
      pauseDurationMs: snap.pauseDurationMs,
      hitZone: fireUlt ? 'ULTIMATE' : zone,
      combo: this.combo,
    });

    this.feedbackText = `✨ Hebat! -${dmg} HP (+${earnedCoins} 🪙). ${res.explanation || ''}`.slice(0, 96);
    this.setPetPose('attack');
    this.renderTopHud();
    this.renderQuestionDeck(false);

    this.tweens.add({ targets: this.petSprite, x: this.petPos.x + 36, duration: 140, yoyo: true });

    playElementAttackFX(this, {
      fromX: this.petPos.x + 48,
      fromY: this.petPos.y - 12,
      toX: this.enemyPos.x,
      toY: this.enemyPos.y,
      primaryHex: evo.primaryHex,
      sparkHex: evo.sparkHex,
      ultName: evo.ultName,
      isCrit: zone === 'CRITICAL',
      isUlt: fireUlt,
      onImpact: () => {
        const sub = fireUlt ? 'ULTIMATE!!' : zone === 'CRITICAL' ? 'CRITICAL!' : '';
        spawnDamagePopup(this, this.enemyPos.x, this.enemyPos.y - 60, `-${dmg}`, sub, fireUlt || zone === 'CRITICAL' ? '#FDE047' : '#FFFFFF');
        this.tweens.add({ targets: this.enemySprite, x: this.enemyPos.x + 18, duration: 50, yoyo: true, repeat: 3 });

        // Boss Phase 2 Rage trigger at HP <= 50% (§9.8)
        if (curWave.isBoss && curWave.hp > 0 && curWave.hp <= curWave.maxHp * 0.5 && !curWave.phase2Triggered) {
          curWave.phase2Triggered = true;
          this.enemySprite.setTint(0xffb4c0);
          spawnDamagePopup(this, this.enemyPos.x, this.enemyPos.y - 115, '🔥 FASE 2!', 'Boss Mengamuk!', '#FB7185');
        }

        this.renderTopHud();
        this.time.delayedCall(750, () => {
          if (!this._alive) return;
          this.setPetPose(curWave.hp <= 0 ? 'happy' : 'idle');
          this.advanceTurn();
        });
      },
    });
  }

  async resolveWrongHit(q, res, zone, responseTimeMs, snap) {
    const st = gameStore.state;
    this.combo = 0;
    this.ultChargeCombo = 0;
    this.ultimateArmed = false;
    this.hearts = Math.max(0, this.hearts - 1);
    gameAudio.startBgm('normal', this.biome.idx);
    gameAudio.playSoftHurt();

    await recordAnalyticsEvent({
      kind: 'battle_quiz',
      userId: st.userId,
      sessionId: this.sessionId,
      itemId: q.id,
      flashcardId: q.sourceFlashcardId || '',
      cardFront: (q.prompt || '').slice(0, 36),
      group: q._meta?.group || 'F',
      fallbackFlag: q._meta?.fallbackFlag || '',
      lastClaim: q._meta?.lastClaim || '',
      isCorrect: false,
      timeout: false,
      retry: false,
      budgetMs: this.currentBudgetMs,
      responseTimeMs,
      usedAudio: snap.usedAudio,
      audioDurationMs: snap.audioDurationMs,
      pauseDurationMs: snap.pauseDurationMs,
      hitZone: zone,
      combo: 0,
    });

    this.feedbackText = `💡 Belum tepat (-1 ❤). ${res.explanation || 'Lihat jawaban bertanda ✓ ya!'}`.slice(0, 96);
    this.setPetPose('hurt');
    this.renderTopHud();
    this.renderQuestionDeck(false);

    this.playEnemyCounterAttack(() => this.advanceTurn());
  }

  playEnemyCounterAttack(onDone) {
    this.tweens.add({ targets: this.enemySprite, x: this.enemyPos.x - 36, duration: 140, yoyo: true });
    const shot = this.add.circle(this.enemyPos.x - 32, this.enemyPos.y, 14, PALETTE.softCoral, 1).setStrokeStyle(3, 0xffffff).setDepth(49);
    this.tweens.add({
      targets: shot,
      x: this.petPos.x,
      y: this.petPos.y,
      duration: 240,
      onComplete: () => {
        shot.destroy();
        burstParticles(this, this.petPos.x, this.petPos.y, PALETTE.softCoral, 12, 75);
        spawnDamagePopup(this, this.petPos.x, this.petPos.y - 60, '-1 ❤', 'Pusing!', '#FB7185');
        this.tweens.add({ targets: this.petSprite, x: this.petPos.x - 14, duration: 55, yoyo: true, repeat: 2 });
        this.time.delayedCall(1800, () => {
          if (!this._alive) return;
          if (this.hearts > 0) this.setPetPose('idle');
          onDone();
        });
      },
    });
  }

  advanceTurn() {
    const curWave = this.waves[this.waveIdx];
    this.qIndex += 1;

    // Advance to the next wave ONLY when the current enemy's HP actually reaches 0.
    const outcome = resolveWaveTransition({
      hearts: this.hearts,
      enemyHp: curWave ? curWave.hp : 0,
      waveIdx: this.waveIdx,
      totalWaves: this.waves.length,
      nextQIndex: this.qIndex,
      totalQuestions: this.questions.length,
    });

    if (outcome === 'defeat') {
      this.phase = this.hearts <= 0 ? 'SOFT_DEFEAT' : 'OUT_OF_QUESTIONS';
      this.finishBattle(false);
      return;
    }

    if (outcome === 'next_wave') {
      this.phase = 'WAVE_CLEAR';
      this.setPetPose('happy');
      burstParticles(this, this.enemyPos.x, this.enemyPos.y, PALETTE.actionGold, 22, 110);
      this.tweens.add({
        targets: this.enemySprite,
        alpha: 0,
        scale: this.enemyBaseScale * 0.4,
        duration: 280,
        onComplete: () => {
          if (!this._alive) return;
          this.waveIdx += 1;
          this.enterWaveIntro();
        },
      });
      return;
    }

    if (outcome === 'victory') {
      this.phase = 'BOSS_DOWN';
      this.finishBattle(true);
      return;
    }

    this.presentCurrentQuestion();
  }

  openPauseModal() {
    if (this.modalLayer.list.length > 0) return;
    this.isPaused = true;
    this.responseClock?.pause('pause');
    this.time.paused = true;
    this.tweens.pauseAll();
    const { width, height } = this.scale;
    const shade = this.add.rectangle(width / 2, height / 2, width, height, 0x0f172a, 0.7).setInteractive();
    const card = createToonPanel(this, { x: width / 2, y: height / 2, w: Math.min(430, width - 40), h: 270 });
    const title = this.add.text(width / 2, height / 2 - 80, '⏸ Permainan Dijeda', {
      fontFamily: FONTS.display, fontSize: '26px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
    }).setOrigin(0.5);

    const resume = () => {
      this.modalLayer.removeAll(true);
      this.isPaused = false;
      this.time.paused = false;
      this.tweens.resumeAll();
      this.responseClock?.resume('pause');
    };
    const resumeBtn = createGlossyButton(this, {
      x: width / 2, y: height / 2 - 8, w: 300, h: 68, color: 'green', label: '▶ Lanjut Bertarung',
      onClick: resume,
    });
    const quitBtn = createGlossyButton(this, {
      x: width / 2, y: height / 2 + 76, w: 300, h: 66, color: 'red', label: '🏝️ Kembali ke Pulau',
      onClick: () => {
        this.modalLayer.removeAll(true);
        this.isPaused = false;
        this.time.paused = false;
        this.tweens.resumeAll();
        gameStore.persistProgress();
        this.scene.start('LauncherScene');
      },
    });
    this.modalLayer.add([shade, card, title, resumeBtn, quitBtn]);
  }

  async finishBattle(clearedWaves) {
    const bossWave = this.waves[this.waves.length - 1];
    const bossDefeated = Boolean(bossWave && bossWave.hp <= 0);
    const won = Boolean(
      this.hearts > 0 &&
      clearedWaves &&
      (bossDefeated || (this.sessionAnswered > 0 && this.sessionCorrect >= Math.ceil(this.sessionAnswered * 0.6))),
    );

    const st = gameStore.state;
    const bonusCoins = won ? VICTORY_BONUS_COINS : PARTICIPATION_COINS;
    const nextPace = updatePaceAfterBattle(st.client.pace, this.paceOutcomes);
    const stars = computeBattleStars({ won, correct: this.sessionCorrect, total: Math.max(1, this.paceOutcomes.length) });
    const prevStars = Number(st.client.stageStars?.[String(this.biomeIdx)]) || 0;
    const nextStageStars = { ...st.client.stageStars, [String(this.biomeIdx)]: Math.max(prevStars, stars) };
    const nextUnlocked = won ? Math.max(st.client.unlockedStage || 0, Math.min(5, this.biomeIdx + 1)) : st.client.unlockedStage || 0;

    const qUpd = advanceDailyQuests(st.client.quests, { corrects: this.sessionCorrect, wins: won ? 1 : 0 });
    const nextStreak = updateDailyStreak(st.client.streak);

    gameStore.patch({ points: st.points + bonusCoins + qUpd.rewardCoins });
    gameStore.patchClient({
      wins: (st.client.wins || 0) + (won ? 1 : 0),
      coins: (st.client.coins || 0) + bonusCoins + qUpd.rewardCoins,
      unlockedStage: nextUnlocked,
      stageStars: nextStageStars,
      pace: nextPace,
      quests: qUpd.quests,
      streak: nextStreak,
    });

    // Persist to backend in background so Result scene opens immediately without hanging on slow network
    gameStore.persistProgress();
    const endEvo = getEvolutionInfo(gameStore.state.exp, gameStore.state.client.speciesId);

    if (won) gameAudio.playVictory();
    if (!this._alive) return;

    this.scene.start('BattleResultScene', {
      won,
      stars,
      biomeIdx: this.biomeIdx,
      biomeName: this.biome.name,
      correct: this.sessionCorrect,
      total: Math.max(1, this.paceOutcomes.length),
      coinsEarned: this.sessionCoins + bonusCoins,
      expEarned: this.sessionExp,
      bestCombo: this.bestCombo,
      evolved: endEvo.stage > this.startStage,
      evoInfo: endEvo,
      selectorSummary: this.selectorSummary,
      spotCheckResults: this.spotCheckResults,
      nextPaceM: nextPace.m,
    });
  }
}
