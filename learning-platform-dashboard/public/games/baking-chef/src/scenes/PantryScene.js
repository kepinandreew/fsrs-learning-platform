(function (root) {
  'use strict';

  class PantryScene extends Phaser.Scene {
    constructor() {
      super({ key: 'PantryScene' });
      this.queue = [];
      this.idx = 0;
      this.flipped = false;
      this.busy = false;
      this.completed = false;
      this.reviewedCount = 0;
      this.coinsEarned = 0;
      this.boostEarned = 0;
      this.cardStartMs = 0;
    }

    create() {
      const { sceneFlow, audio } = root.ChefBC;
      sceneFlow.fadeInScene(this);
      audio.playBgm('bgm_pantry', this);

      this.queue = [];
      this.idx = 0;
      this.flipped = false;
      this.busy = false;
      this.completed = false;
      this.reviewedCount = 0;
      this.coinsEarned = 0;
      this.boostEarned = 0;

      this.bgLayer = this.add.container(0, 0).setDepth(0);
      this.layer = this.add.container(0, 0).setDepth(5);
      this.layoutAndDraw();
      this.scale.on('resize', this.layoutAndDraw, this);
      this.events.once('shutdown', () => this.scale.off('resize', this.layoutAndDraw, this));

      this.keyHandler = (ev) => {
        if (this.completed || this.busy) return;
        if (ev.code === 'Space' && !this.flipped) {
          ev.preventDefault();
          this.flipCard();
        } else if (this.flipped && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(ev.code)) {
          const map = { Digit1: 'AGAIN', Digit2: 'HARD', Digit3: 'GOOD', Digit4: 'EASY' };
          this.rateCard(map[ev.code]);
        }
      };
      this.input.keyboard && this.input.keyboard.on('keydown', this.keyHandler);
      this.events.once('shutdown', () => {
        this.input.keyboard && this.input.keyboard.off('keydown', this.keyHandler);
      });

      this.loadSessionQueue();
    }

    async loadSessionQueue() {
      const { api, appStore, studySession, uiKit, sceneFlow } = root.ChefBC;
      const st = appStore.state;
      try {
        const dueData = st.user.userId
          ? await api.fetchDueQueue(st.user.userId, st.selectedDeckId).catch(() => ({ deckQueue: st.dueQueue }))
          : { deckQueue: st.dueQueue };
        this.queue = studySession.buildStudyQueue(dueData, st.items, api);
      } catch {
        this.queue = studySession.buildStudyQueue({ deckQueue: st.dueQueue }, st.items, api);
      }

      if (this.queue.length === 0) {
        uiKit.showToast(this, 'Topik ini belum punya kartu Flashcard.', 0xff8a5b);
        sceneFlow.transitionTo(this, 'HubScene');
        return;
      }
      this.cardStartMs = Date.now();
      if (this.scene && this.scene.isActive()) this.layoutAndDraw();
    }

    layoutAndDraw() {
      const { layout, catalog, uiKit, props, sprites, appStore, sceneFlow, i18n, audio } = root.ChefBC;
      const lay = layout.computeLayout(this.scale.width, this.scale.height);
      const { w, h, isLandscape } = lay;
      const st = appStore.state;
      const S = i18n.STRINGS;
      const theme = catalog.getThemeById(st.accountState.equippedTheme);
      const aScale = root.ChefBC.atlasScale || 1;

      props.mountSceneBackground(this, this.bgLayer, 'pantry', w, h, null, theme);
      this.layer.removeAll(true);

      const padX = Math.max(14, lay.safe.left);
      const topY = (isLandscape ? (h < 480 ? 28 : 48) : 42) + 26;

      const backBtn = uiKit.makeIconButton(this, padX + 24, topY, 48, '←', {
        sfx: 'sfx_back',
        onClick: () => sceneFlow.transitionTo(this, 'HubScene'),
      });

      const total = Math.max(1, this.queue.length);
      const curNum = Math.min(total, this.idx + 1);
      const barW = Math.min(220, w - padX * 2 - 220);
      const headPillW = Math.max(180, Math.max(130, barW) + 28);
      const headPill = uiKit.makePanel(this, padX + 58 + headPillW / 2, topY, headPillW, 50, { radius: 18, pad: 3, fill: 0xfff4e0, rim: 0xe8c59e });
      const counterTxt = this.add.text(padX + 70, topY - 10, this.completed ? S.pantryDoneTitle : `Bahan ${curNum} / ${total}`, {
        fontFamily: 'Fredoka, sans-serif', fontSize: isLandscape ? '20px' : '17px', fontStyle: 'bold', color: '#3B1F14',
      }).setOrigin(0, 0.5);

      const progBar = uiKit.makeProgressBar(this, padX + 70, topY + 6, Math.max(90, barW), 14, this.completed ? 1 : this.idx / total, 0x3ddbb2);

      const boostPill = uiKit.makePanel(this, w - padX - 66, topY, 132, 42, { radius: 20, pad: 4, fill: 0xe0f2fe });
      boostPill.add(this.add.text(0, 0, `✨ Boost ${st.accountState.flavorBoost}%`, {
        fontFamily: 'Fredoka, sans-serif', fontSize: '15px', fontStyle: 'bold', color: '#3B1F14',
      }).setOrigin(0.5));
      this.layer.add([backBtn, headPill, counterTxt, progBar, boostPill]);

      if (this.queue.length === 0) {
        this.layer.add(this.add.text(w / 2, h / 2, 'Menyiapkan kartu bahan...', {
          fontFamily: 'Fredoka, sans-serif', fontSize: '22px', color: '#3B1F14',
        }).setOrigin(0.5));
        return;
      }

      if (this.completed) {
        this.drawCompleteView(w, h, isLandscape, aScale);
        return;
      }

      const card = this.queue[this.idx];
      if (!card) return;
      this.ensureCardTexture(card);

      // Rack of collected ingredient jars
      if (isLandscape) {
        const rackW = Math.min(180, w * 0.18);
        const rack = uiKit.makePanel(this, padX + rackW / 2, h * 0.52, rackW, Math.min(340, h * 0.56), { radius: 22, fill: 0xffe8b8 });
        rack.add(this.add.text(0, -135, 'Rak Toples', {
          fontFamily: 'Fredoka, sans-serif', fontSize: '16px', color: '#3B1F14',
        }).setOrigin(0.5));
        const icons = catalog.INGREDIENT_ICONS;
        for (let i = 0; i < Math.min(this.reviewedCount, 6); i++) {
          const ix = (i % 2 === 0 ? -36 : 36);
          const iy = -75 + Math.floor(i / 2) * 76;
          rack.add(props.makePropSprite(this, ix, iy, 'jar_body', 0.34));
          rack.add(sprites.makeIngredient(this, ix, iy + 4, icons[i % icons.length].id, 0.28 * aScale));
        }
        this.layer.add(rack);

        const chef = sprites.makeChef(this, w - padX - 88, h * 0.54, {
          pose: this.flipped ? 'happy' : 'think',
          hatId: st.accountState.equippedHat,
          scale: 0.85 * aScale,
        });
        this.layer.add(chef);
      }

      // Main 3D Flip Card
      const cardW = isLandscape ? Math.min(500, w * 0.48) : Math.min(w - padX * 2, 400);
      const cardH = isLandscape ? Math.min(310, h * 0.46) : Math.min(280, h * 0.38);
      const cardY = isLandscape ? h * 0.45 : h * 0.38;

      const cardBox = uiKit.makePanel(this, w / 2, cardY, cardW, cardH, {
        radius: 28,
        fill: this.flipped ? 0xdcfce7 : 0xfffdf9,
        rim: this.flipped ? 0x1fa583 : 0xff4f81,
        pad: 7,
      });

      const tagStr = (card.tags && card.tags[0]) ? card.tags[0] : 'Bahan';
      cardBox.add(this.add.text(-cardW / 2 + 24, -cardH / 2 + 24, tagStr, {
        fontFamily: 'Fredoka, sans-serif', fontSize: '13px', color: '#C72E5E',
        backgroundColor: '#FFE4EC', padding: { x: 8, y: 3 },
      }).setOrigin(0, 0.5));

      const speakBtn = uiKit.makeIconButton(this, cardW / 2 - 34, -cardH / 2 + 32, 42, '🔊', {
        variant: 'sky',
        iconFrame: 'ico_speaker',
        onClick: () => audio.speakText(card.front, card.audioUrl),
      });
      cardBox.add(speakBtn);

      if (!this.flipped) {
        const ing = catalog.INGREDIENT_ICONS[this.idx % catalog.INGREDIENT_ICONS.length];
        const dynKey = `card_img_${card.id}`;
        if (card.imageUrl && this.textures.exists(dynKey)) {
          const sp = this.add.image(0, -cardH * 0.17, dynKey);
          const fit = Math.min((cardW - 80) / sp.width, (cardH * 0.38) / sp.height);
          sp.setScale(fit);
          cardBox.add(sp);
        } else {
          cardBox.add(sprites.makeIngredient(this, 0, -cardH * 0.17, ing.id, (isLandscape ? 0.56 : 0.45) * aScale));
        }
        cardBox.add(this.add.text(0, cardH * 0.12, card.front, {
          fontFamily: 'Fredoka, sans-serif',
          fontSize: isLandscape ? '32px' : '26px',
          fontStyle: 'bold',
          color: '#3B1F14',
          align: 'center',
          wordWrap: { width: cardW - 44 },
        }).setOrigin(0.5));
        cardBox.add(this.add.text(0, cardH * 0.37, 'Ketuk kartu untuk melihat artinya', {
          fontFamily: 'Nunito, sans-serif', fontSize: '13px', fontStyle: 'bold', color: '#7A4A35',
        }).setOrigin(0.5));

        cardBox.setSize(cardW - 70, cardH - 40).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
          this.flipCard();
        });
      } else {
        cardBox.add(this.add.text(0, -cardH * 0.22, card.front, {
          fontFamily: 'Nunito, sans-serif', fontSize: '17px', fontStyle: 'bold', color: '#1FA583',
          align: 'center', wordWrap: { width: cardW - 60 },
        }).setOrigin(0.5));
        cardBox.add(this.add.text(0, cardH * 0.08, card.back, {
          fontFamily: 'Fredoka, sans-serif',
          fontSize: isLandscape ? '28px' : '22px',
          fontStyle: 'bold',
          color: '#3B1F14',
          align: 'center',
          wordWrap: { width: cardW - 44 },
        }).setOrigin(0.5));
      }

      this.cardBox = cardBox;
      this.layer.add(cardBox);

      // Controls below card
      const ctrlY = isLandscape ? h * 0.81 : h * 0.75;
      if (!this.flipped) {
        const revBtn = uiKit.makeCandyButton(this, w / 2, ctrlY, Math.min(260, w - padX * 2), 62, `👀 ${S.pantryReveal}`, {
          variant: 'raspberry',
          breathe: true,
          fontSize: '22px',
          onClick: () => this.flipCard(),
        });
        this.layer.add(revBtn);
      } else {
        const rates = [
          { key: 'AGAIN', emoji: '😵', label: S.pantryRates.AGAIN, variant: 'cream' },
          { key: 'HARD', emoji: '😅', label: S.pantryRates.HARD, variant: 'butter' },
          { key: 'GOOD', emoji: '😊', label: S.pantryRates.GOOD, variant: 'mint' },
          { key: 'EASY', emoji: '🤩', label: S.pantryRates.EASY, variant: 'sky' },
        ];
        const areaW = Math.min(w - padX * 2, 680);
        if (isLandscape) {
          const bW = Math.floor((areaW - 36) / 4);
          const sx = w / 2 - (3 * (bW + 12)) / 2;
          rates.forEach((r, i) => {
            const iv = (card.preview && card.preview[r.key]) || '';
            const btn = uiKit.makeCandyButton(this, sx + i * (bW + 12), ctrlY, bW, 68, `${r.emoji} ${r.label}\n(${iv})`, {
              variant: r.variant,
              disabled: this.busy,
              fontSize: '15px',
              onClick: () => this.rateCard(r.key),
            });
            this.layer.add(btn);
          });
        } else {
          const bW = Math.floor((areaW - 12) / 2);
          rates.forEach((r, i) => {
            const col = i % 2;
            const row = Math.floor(i / 2);
            const bx = w / 2 + (col === 0 ? -bW / 2 - 6 : bW / 2 + 6);
            const by = ctrlY - 26 + row * 68;
            const iv = (card.preview && card.preview[r.key]) || '';
            const btn = uiKit.makeCandyButton(this, bx, by, bW, 58, `${r.emoji} ${r.label} (${iv})`, {
              variant: r.variant,
              disabled: this.busy,
              fontSize: '15px',
              onClick: () => this.rateCard(r.key),
            });
            this.layer.add(btn);
          });
        }
      }
    }

    ensureCardTexture(card) {
      if (!card || !card.imageUrl) return;
      const key = `card_img_${card.id}`;
      if (this.textures.exists(key) || (this._loadingCardImg && this._loadingCardImg.has(key))) return;
      if (!this._loadingCardImg) this._loadingCardImg = new Set();
      this._loadingCardImg.add(key);
      this.load.setCORS('anonymous');
      this.load.image(key, card.imageUrl);
      this.load.once(`filecomplete-image-${key}`, () => {
        if (this.scene && this.scene.isActive()) this.layoutAndDraw();
      });
      this.load.start();
    }

    flipCard() {
      if (this.flipped || this.busy) return;
      const { audio, appStore } = root.ChefBC;
      audio.playSfx('sfx_card_flip');
      if (!this.cardBox || appStore.state.settings.reduceMotion) {
        this.flipped = true;
        this.layoutAndDraw();
        return;
      }
      this.tweens.add({
        targets: this.cardBox,
        scaleX: 0.04,
        duration: 130,
        ease: 'Quad.easeIn',
        onComplete: () => {
          this.flipped = true;
          this.layoutAndDraw();
          if (this.cardBox) {
            this.cardBox.setScale(0.04, 1);
            this.tweens.add({
              targets: this.cardBox,
              scaleX: 1,
              duration: 150,
              ease: 'Back.easeOut',
            });
          }
        },
      });
    }

    async rateCard(rating) {
      if (this.busy || !this.flipped) return;
      const card = this.queue[this.idx];
      if (!card) return;
      this.ensureCardTexture(card);
      this.busy = true;

      const { api, appStore, studySession, scoring, missions, progress, audio, fx, uiKit } = root.ChefBC;
      const sfxMap = { AGAIN: 'sfx_rate_again', HARD: 'sfx_rate_hard', GOOD: 'sfx_rate_good', EASY: 'sfx_rate_easy' };
      audio.playSfx(sfxMap[rating] || 'sfx_rate_good');

      const responseTimeMs = Math.max(100, Date.now() - this.cardStartMs);
      try {
        await api.submitReview({
          externalUserId: appStore.state.user.userId,
          displayName: appStore.state.user.displayName,
          itemId: card.id,
          rating,
          responseTimeMs,
        });

        const { reward, rank, payloadClientState } = studySession.applyCardRatingResult(
          appStore.state, card, rating, scoring, missions, progress,
        );
        this.reviewedCount += 1;
        this.coinsEarned += reward.coins;
        this.boostEarned += reward.boost;

        if (rating === 'AGAIN' && !card._retried) {
          this.queue.push({ ...card, _retried: true });
        }

        if (appStore.state.selectedDeckId) {
          appStore.saveProgressSafe(api, {
            externalUserId: appStore.state.user.userId,
            displayName: appStore.state.user.displayName,
            deckId: appStore.state.selectedDeckId,
            points: appStore.state.points,
            exp: appStore.state.exp,
            level: rank.level,
            clientState: payloadClientState,
          });
        }

        if (this.cardBox && !appStore.state.settings.reduceMotion) {
          audio.playSfx('sfx_jar_drop');
          fx.floatText(this, this.cardBox.x, this.cardBox.y - 40, `+🪙${reward.coins}  +✨${reward.boost}%`, '#1FA583');
          this.tweens.add({
            targets: this.cardBox,
            x: 110,
            y: this.scale.height * 0.52,
            scale: 0.16,
            alpha: 0,
            duration: 320,
            ease: 'Cubic.easeIn',
            onComplete: () => this.advanceCard(),
          });
        } else {
          this.advanceCard();
        }
      } catch (err) {
        this.busy = false;
        uiKit.showToast(this, 'Gagal menyimpan kartu. Coba lagi ya!', 0xff8a5b);
      }
    }

    advanceCard() {
      this.idx += 1;
      this.flipped = false;
      this.busy = false;
      this.cardStartMs = Date.now();
      if (this.idx >= this.queue.length) {
        this.completed = true;
        root.ChefBC.audio.playSfx('sfx_boost');
      }
      if (this.scene && this.scene.isActive()) this.layoutAndDraw();
    }

    drawCompleteView(w, h, isLandscape, aScale) {
      const { uiKit, sprites, appStore, sceneFlow, i18n, audio } = root.ChefBC;
      const st = appStore.state;
      const S = i18n.STRINGS;
      const boxW = Math.min(w * 0.9, 540);
      const boxH = Math.min(h * 0.68, 390);
      const panel = uiKit.makePanel(this, w / 2, h * 0.54, boxW, boxH, { radius: 28, fill: 0xfffdf9 });

      const chef = sprites.makeChef(this, 0, -boxH * 0.22, {
        pose: 'celebrate',
        hatId: st.accountState.equippedHat,
        scale: (isLandscape ? 0.72 : 0.58) * aScale,
      });
      const title = this.add.text(0, 14, S.pantryDoneTitle, {
        fontFamily: 'Fredoka, sans-serif', fontSize: '28px', fontStyle: 'bold', color: '#C72E5E',
      }).setOrigin(0.5);
      const stats = this.add.text(0, 56,
        `${this.reviewedCount} bahan dipelajari • +🪙${this.coinsEarned} Koin\n✨ Bumbu Ajaib sekarang ${st.accountState.flavorBoost}%!`,
        {
          fontFamily: 'Nunito, sans-serif', fontSize: '16px', fontStyle: 'bold', color: '#3B1F14',
          align: 'center', wordWrap: { width: boxW - 44 },
        },
      ).setOrigin(0.5);

      const hasMc = Boolean(st.adaptedDeck && st.adaptedDeck.hasQuizzes);
      const btnW = Math.min(200, Math.floor((boxW - 56) / 2));
      const btnHub = uiKit.makeCandyButton(this, hasMc ? -btnW / 2 - 8 : 0, boxH * 0.34, btnW, 52, S.pantryToHub, {
        variant: 'cream',
        fontSize: '17px',
        onClick: () => sceneFlow.transitionTo(this, 'HubScene'),
      });
      panel.add([chef, title, stats, btnHub]);

      if (hasMc) {
        const btnCook = uiKit.makeCandyButton(this, btnW / 2 + 8, boxH * 0.34, btnW, 52, `🍰 ${S.pantryToKitchen}`, {
          variant: 'raspberry',
          breathe: true,
          fontSize: '17px',
          onClick: () => {
            audio.playVoice('voice_start_cook');
            sceneFlow.transitionTo(this, 'KitchenScene');
          },
        });
        panel.add(btnCook);
      }
      this.layer.add(panel);
    }
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.PantryScene = PantryScene;
})(typeof window !== 'undefined' ? window : globalThis);
