(function (root) {
  'use strict';

  class KitchenScene extends Phaser.Scene {
    constructor() {
      super({ key: 'KitchenScene' });
      this.session = null;
      this.feedbackInfo = null; // { isCorrect, text, explanation, eliminatedIndices }
      this.eliminatedSet = new Set();
      this.feverActive = false;
      this.confirmModal = false;
      this.expandModal = false;
      this.timerEvent = null;
    }

    create(data) {
      const { appStore, recipeSession, deckSync, orderBuilder, sceneFlow, audio, uiKit } = root.ChefBC;
      sceneFlow.fadeInScene(this);

      const order = (data && data.retryOrder) ? data.retryOrder : appStore.getSelectedOrder();
      if (!order || !order.items || order.items.length === 0) {
        uiKit.showToast(this, 'Topik ini belum memiliki soal memasak.', 0xff8a5b);
        sceneFlow.transitionTo(this, 'HubScene');
        return;
      }

      this.session = recipeSession.createSession(
        order,
        appStore.state.dueQueue,
        deckSync.loadLocalAttempts(),
        orderBuilder,
      );
      this.feedbackInfo = null;
      this.eliminatedSet = new Set();
      this.feverActive = false;
      this.confirmModal = false;
      this.expandModal = false;

      audio.playBgm('bgm_kitchen', this);

      this.bgLayer = this.add.container(0, 0).setDepth(0);
      this.feverBorder = this.add.graphics().setDepth(2);
      this.stageLayer = this.add.container(0, 0).setDepth(5);
      this.hudLayer = this.add.container(0, 0).setDepth(20);
      this.modalLayer = this.add.container(0, 0).setDepth(70);

      this.timerEvent = this.time.addEvent({
        delay: 500,
        loop: true,
        callback: () => this.updateElapsedText(),
      });

      this.layoutAndDraw();
      this.scale.on('resize', this.layoutAndDraw, this);

      this.keyHandler = (ev) => {
        if (!this.session || this.session.busy || this.feedbackInfo || this.confirmModal || this.expandModal) return;
        const map = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5 };
        if (map[ev.code] !== undefined) {
          const step = this.session.steps[this.session.stepIndex];
          if (step && map[ev.code] < step.displayChoices.length && !this.eliminatedSet.has(map[ev.code])) {
            this.selectChoice(map[ev.code]);
          }
        }
      };
      this.input.keyboard && this.input.keyboard.on('keydown', this.keyHandler);

      this.events.once('shutdown', () => {
        this.scale.off('resize', this.layoutAndDraw, this);
        if (this.timerEvent) this.timerEvent.remove();
        this.input.keyboard && this.input.keyboard.off('keydown', this.keyHandler);
      });

      this.maybeAutoReadStep();
    }

    maybeAutoReadStep() {
      const { appStore, audio } = root.ChefBC;
      if (!appStore.state.settings.autoRead || !this.session) return;
      const step = this.session.steps[this.session.stepIndex];
      if (step && step.item) audio.speakText(step.item.question, step.item.audioUrl);
    }

    updateElapsedText() {
      if (!this.elapsedTxt || !this.elapsedTxt.scene || !this.session) return;
      const sec = Math.floor((Date.now() - this.session.startMs) / 1000);
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      this.elapsedTxt.setText(`⏱ ${mm}:${ss}`);
    }

    layoutAndDraw() {
      const { layout, catalog, uiKit, props, sprites, appStore, i18n, audio, fx } = root.ChefBC;
      const lay = layout.computeLayout(this.scale.width, this.scale.height);
      const { w, h, isLandscape } = lay;
      const st = appStore.state;
      const sess = this.session;
      if (!sess) return;

      const theme = catalog.getThemeById(st.accountState.equippedTheme);
      const cake = sess.order.cakeDesign;
      const aScale = root.ChefBC.atlasScale || 1;
      const padX = Math.max(12, lay.safe.left);

      props.mountSceneBackground(this, this.bgLayer, 'kitchen', w, h, cake.moodHex, theme);

      // Fever glow border
      this.feverBorder.clear();
      if (this.feverActive) {
        this.feverBorder.lineStyle(10, 0xffc83d, 0.85);
        this.feverBorder.strokeRect(5, 5, w - 10, h - 10);
      }

      // 1. Top HUD
      this.hudLayer.removeAll(true);
      const compactLand = isLandscape && h < 480;
      const topY = (compactLand ? 24 : isLandscape ? 48 : 42) + 26;
      const backBtn = uiKit.makeIconButton(this, padX + 22, topY, 44, '←', {
        sfx: 'sfx_back',
        onClick: () => {
          if (sess.stepIndex > 0) this.openExitConfirm();
          else root.ChefBC.sceneFlow.transitionTo(this, 'HubScene');
        },
      });

      const stepTotal = Math.max(1, sess.steps.length);
      const stepCur = Math.min(stepTotal, sess.stepIndex + 1);
      const stepPillW = Math.max(152, stepTotal * 18 + 38);
      const stepPill = uiKit.makePanel(this, padX + 54 + stepPillW / 2, topY, stepPillW, 48, { radius: 16, fill: 0xfff4e0, rim: 0xe8c59e, pad: 3 });
      const stepLabel = this.add.text(padX + 66, topY - 10, i18n.format(i18n.STRINGS.kitchenStepLabel, { cur: stepCur, total: stepTotal }), {
        fontFamily: 'Fredoka, sans-serif', fontSize: isLandscape ? '17px' : '15px', fontStyle: 'bold', color: '#3B1F14',
      }).setOrigin(0, 0.5);

      // Step dots (green = benar, coral = salah, pink = sedang dikerjakan)
      const dotsWrap = this.add.container(padX + 66, topY + 12);
      const results = Array.isArray(sess.stepResults) ? sess.stepResults : [];
      for (let i = 0; i < stepTotal; i++) {
        const col = i < sess.stepIndex
          ? (results[i] === false ? 0xfb7185 : 0x3ddbb2)
          : i === sess.stepIndex ? 0xff4f81 : 0xe8c59e;
        dotsWrap.add(this.add.circle(i * 18 + 6, 0, 6, col).setStrokeStyle(2, 0x3b1f14, 1));
      }

      // Boost button + timer
      const boostPct = st.accountState.flavorBoost || 0;
      const canBoost = !sess.busy && !this.feedbackInfo && !sess.boostUsedInStep && boostPct >= 50;
      const boostW = isLandscape ? 164 : 122;
      const boostBtn = uiKit.makeCandyButton(this, w - padX - boostW / 2, topY, boostW, 44,
        sess.boostUsedInStep ? '2x Aktif!' : `Bumbu (${boostPct}%)`,
        {
          variant: sess.boostUsedInStep ? 'mint' : (canBoost ? 'butter' : 'disabled'),
          disabled: !canBoost,
          fontSize: isLandscape ? '14px' : '12px',
          iconFrame: 'ico_boost',
          iconSize: 18,
          onClick: () => this.activateBoost(),
        },
      );

      this.elapsedTxt = this.add.text(w - padX - boostW - 12, topY, '⏱ 00:00', {
        fontFamily: 'Nunito, sans-serif', fontSize: isLandscape ? '15px' : '13px', fontStyle: 'bold', color: '#3B1F14',
        backgroundColor: '#FFF4E0', padding: { x: 8, y: 3 },
      }).setOrigin(1, 0.5);
      this.updateElapsedText();

      this.hudLayer.add([backBtn, stepPill, stepLabel, dotsWrap, boostBtn, this.elapsedTxt]);

      if (sess.combo >= 2) {
        const comboX = isLandscape ? w * 0.5 : w * 0.5;
        const comboY = topY + (isLandscape ? 0 : 32);
        const comboBadge = this.add.text(comboX, comboY,
          sess.combo >= 3 ? `🔥 FEVER x${sess.combo}!` : `✨ Streak x${sess.combo}`,
          {
            fontFamily: 'Fredoka, sans-serif',
            fontSize: isLandscape ? '18px' : '15px',
            color: '#fff',
            backgroundColor: sess.combo >= 3 ? '#FF4F81' : '#7B61FF',
            padding: { x: 12, y: 4 },
          },
        ).setOrigin(0.5);
        this.hudLayer.add(comboBadge);
      }

      // 2. Stage: Question + Adaptive Jars (upper/wall area) & Chef Pip + Mixing Bowl (resting on front wooden counter)
      this.stageLayer.removeAll(true);
      const step = sess.steps[sess.stepIndex];
      if (!step) return;

      const chefScale = (compactLand ? 0.44 : isLandscape ? 0.72 : 0.64) * aScale;
      const bowlScale = compactLand ? 0.62 : isLandscape ? 0.92 : 0.86;
      const stageY = Math.round(h * (compactLand ? 0.75 : 0.72));
      const chefHalfH = Math.round(105 * (compactLand ? 0.44 : isLandscape ? 0.72 : 0.64));
      const chefTop = stageY - chefHalfH;
      const chefPose = this.feedbackInfo
        ? (this.feedbackInfo.isCorrect ? 'happy' : 'oops')
        : (sess.stepIndex % 2 === 0 ? 'mixing_a' : 'mixing_b');

      const chef = sprites.makeChef(this, isLandscape ? w * 0.30 : w * 0.28, stageY, {
        pose: chefPose,
        hatId: st.accountState.equippedHat,
        scale: chefScale,
      });

      const bowlX = isLandscape ? w * 0.60 : w * 0.68;
      const bowlY = stageY + (compactLand ? 18 : 34);
      const bowl = props.makeMixingBowl(this, bowlX, bowlY, bowlScale, cake.batterHex);
      bowl.setFill(sess.correct / stepTotal, cake.batterHex);
      this.bowlRef = bowl;
      this.chefRef = chef;
      this.stageLayer.add([chef, bowl]);

      // Question Bubble (positioned cleanly below Top HUD against upper wall)
      this.ensureStepTexture(step);
      const qImgKey = step.item.imageUrl ? `quiz_img_${step.item.id}` : null;
      const hasQImg = Boolean(qImgKey && this.textures.exists(qImgKey));
      const imgThumbW = hasQImg ? (compactLand ? 54 : 74) : 0;
      const qW = Math.min(w - padX * 2, isLandscape ? 820 : 460);
      const qTxt = this.add.text(0, 0, step.item.question, {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: isLandscape ? (compactLand ? '15px' : step.item.question.length > 90 ? '18px' : '22px') : (step.item.question.length > 90 ? '15px' : '18px'),
        fontStyle: 'bold',
        color: '#3B1F14',
        align: 'center',
        wordWrap: { width: qW - 86 - imgThumbW },
      }).setOrigin(0.5);

      const topHudBottom = topY + (compactLand ? 24 : isLandscape ? 26 : (sess.combo >= 2 ? 52 : 28));
      const qH = Math.max(compactLand ? 48 : (hasQImg ? 78 : 66), Math.min(116, qTxt.height + (compactLand ? 16 : 24)));
      const qY = topHudBottom + (compactLand ? 8 : 14) + qH / 2;
      const qPanel = uiKit.makePanel(this, w / 2, qY, qW, qH, { radius: 22, fill: 0xfffdf9 });
      if (hasQImg) {
        const sp = this.add.image(-qW / 2 + 16 + imgThumbW / 2, 0, qImgKey);
        const fit = Math.min((imgThumbW - 6) / sp.width, (qH - 18) / sp.height);
        sp.setScale(fit);
        qPanel.add(sp);
      }
      qTxt.setPosition(hasQImg ? (imgThumbW / 2 - 14) : -18, 0);
      const qSpeak = uiKit.makeIconButton(this, qW / 2 - 30, 0, 40, '🔊', {
        variant: 'sky',
        iconFrame: 'ico_speaker',
        onClick: () => audio.speakText(step.item.question, step.item.audioUrl),
      });
      qPanel.add([qTxt, qSpeak]);
      this.stageLayer.add(qPanel);

      // 3. Feedback Overlay (on correct) OR compact banner + highlighted jars (on wrong)
      let areaTop = qY + qH / 2 + (compactLand ? 8 : 12);
      const areaBottom = Math.max(areaTop + 72, chefTop - (compactLand ? 12 : 20));
      if (this.feedbackInfo && this.feedbackInfo.isCorrect) {
        const fbW = Math.min(w - padX * 2, 760);
        const fbH = Math.min(132, Math.max(96, areaBottom - areaTop - 8));
        const fbY = Math.round((areaTop + areaBottom) / 2);
        const fbPanel = uiKit.makePanel(this, w / 2, fbY, fbW, fbH, {
          radius: 24,
          fill: 0xd1fae5,
          rim: 0x1fa583,
        });
        fbPanel.add(this.add.text(0, this.feedbackInfo.explanation ? -18 : 0, this.feedbackInfo.title, {
          fontFamily: 'Fredoka, sans-serif', fontSize: isLandscape ? '22px' : '18px', fontStyle: 'bold', color: '#3B1F14',
          align: 'center', wordWrap: { width: fbW - 44 },
        }).setOrigin(0.5));
        if (this.feedbackInfo.explanation) {
          fbPanel.add(this.add.text(0, 22, this.feedbackInfo.explanation, {
            fontFamily: 'Nunito, sans-serif', fontSize: '14px', fontStyle: 'bold', color: '#7A4A35',
            align: 'center', wordWrap: { width: fbW - 44 },
          }).setOrigin(0.5));
        }
        this.stageLayer.add(fbPanel);
        return;
      }

      if (this.feedbackInfo && !this.feedbackInfo.isCorrect) {
        const fbW = Math.min(w - padX * 2, 860);
        const fbH = compactLand ? 44 : (this.feedbackInfo.explanation ? 64 : 50);
        const fbY = areaTop + fbH / 2;
        const fbPanel = uiKit.makePanel(this, w / 2, fbY, fbW, fbH, {
          radius: 18,
          fill: 0xffe4d6,
          rim: 0xff8a5b,
          pad: 4,
        });
        const nextBtnW = isLandscape ? 128 : 104;
        fbPanel.add(this.add.text(-fbW / 2 + 16, this.feedbackInfo.explanation && !compactLand ? -11 : 0, this.feedbackInfo.title, {
          fontFamily: 'Fredoka, sans-serif', fontSize: compactLand ? '12px' : isLandscape ? '15px' : '13px', fontStyle: 'bold', color: '#3B1F14',
          wordWrap: { width: fbW - nextBtnW - 36 },
        }).setOrigin(0, 0.5));
        if (this.feedbackInfo.explanation && !compactLand) {
          fbPanel.add(this.add.text(-fbW / 2 + 16, 13, this.feedbackInfo.explanation, {
            fontFamily: 'Nunito, sans-serif', fontSize: '12px', fontStyle: 'bold', color: '#7A4A35',
            wordWrap: { width: fbW - nextBtnW - 36 },
          }).setOrigin(0, 0.5));
        }
        fbPanel.add(uiKit.makeCandyButton(this, fbW / 2 - nextBtnW / 2 - 8, 0, nextBtnW, 38, `${i18n.STRINGS.kitchenNextBtn} →`, {
          variant: 'butter', fontSize: isLandscape ? '14px' : '12px',
          onClick: () => this.proceedNextStep(),
        }));
        this.stageLayer.add(fbPanel);
        areaTop += fbH + 10;
      }

      // Adaptive Jars Grid / List (kept cleanly above Chef Pip & mixing bowl on the wooden counter)
      const choices = step.displayChoices || [];
      const count = choices.length;
      const maxLen = choices.reduce((m, c) => Math.max(m, String(c || '').length), 0);
      const listMode = maxLen > 40;
      const areaH = Math.max(54, areaBottom - areaTop);
      const areaW = Math.min(w - padX * 2, 920);
      const startX = w / 2 - areaW / 2;

      let cols = 2;
      if (!listMode) {
        if (isLandscape) cols = count <= 3 ? count : count === 4 ? 4 : 3;
        else cols = count <= 3 ? 1 : 2;
      } else {
        cols = isLandscape && count >= 4 ? 2 : 1;
      }
      const rows = Math.ceil(count / cols);
      const gap = 10;
      const jarW = Math.floor((areaW - gap * (cols - 1)) / cols);
      const jarH = Math.max(54, Math.min(listMode ? 74 : 112, Math.floor((areaH - gap * (rows - 1)) / rows)));

      choices.forEach((choiceText, idx) => {
        const c = idx % cols;
        const r = Math.floor(idx / cols);
        const jx = startX + c * (jarW + gap) + jarW / 2;
        const jy = areaTop + r * (jarH + gap) + jarH / 2;
        const eliminated = this.eliminatedSet.has(idx);

        const rawStr = String(choiceText || '');
        const clipped = rawStr.length > 90 ? rawStr.slice(0, 86) + '...' : rawStr;
        const jar = props.makeIngredientJar(this, jx, jy, jarW, jarH, {
          colorHex: catalog.JAR_COLORS[idx % catalog.JAR_COLORS.length],
          shape: catalog.JAR_SHAPES[idx % catalog.JAR_SHAPES.length],
          label: clipped,
          listMode,
          fontSize: isLandscape ? (maxLen > 24 ? '15px' : '18px') : (maxLen > 24 ? '13px' : '16px'),
        });
        if (eliminated) {
          jar.setStateVisual('eliminated');
          jar.setAlpha(0.45);
        }
        if (this.feedbackInfo && !this.feedbackInfo.isCorrect) {
          if (idx === this.feedbackInfo.correctDisplayIdx) {
            jar.setStateVisual('correct');
            jar.setScale(1.04);
          } else if (idx === this.feedbackInfo.selectedDisplayIdx) {
            jar.setStateVisual('wrong');
          } else {
            jar.setAlpha(0.6);
          }
        }

        if (rawStr.length > 90 && !eliminated) {
          const zoomBtn = uiKit.makeIconButton(this, jarW / 2 - 22, 0, 32, '🔍', {
            onClick: () => this.openExpandModal(rawStr),
          });
          jar.add(zoomBtn);
        }

        if (!eliminated && !sess.busy && !this.feedbackInfo) {
          jar.setSize(jarW, jarH).setInteractive({ useHandCursor: true, draggable: true });
          let startDragX = jx;
          let startDragY = jy;
          let dragged = false;

          jar.on('pointerdown', () => {
            startDragX = jar.x;
            startDragY = jar.y;
            dragged = false;
            audio.playSfx('sfx_jar_lift');
            jar.setDepth(40);
          });
          jar.on('drag', (_p, dragX, dragY) => {
            if (Math.hypot(dragX - startDragX, dragY - startDragY) > 14) dragged = true;
            jar.setPosition(dragX, dragY);
          });
          jar.on('pointerup', () => {
            jar.setDepth(5);
            if (!dragged) {
              this.selectChoice(idx, jar);
              return;
            }
            const distToBowl = Phaser.Math.Distance.Between(jar.x, jar.y, bowl.x, bowl.y);
            if (distToBowl < 150) {
              this.selectChoice(idx, jar);
            } else {
              this.tweens.add({ targets: jar, x: startDragX, y: startDragY, duration: 180, ease: 'Back.easeOut' });
            }
          });
        }
        this.stageLayer.add(jar);
      });
    }

    ensureStepTexture(step) {
      const q = step && step.item;
      if (!q || !q.imageUrl) return;
      const key = `quiz_img_${q.id}`;
      if (this.textures.exists(key) || (this._loadingQuizImg && this._loadingQuizImg.has(key))) return;
      if (!this._loadingQuizImg) this._loadingQuizImg = new Set();
      this._loadingQuizImg.add(key);
      this.load.setCORS('anonymous');
      this.load.image(key, q.imageUrl);
      this.load.once(`filecomplete-image-${key}`, () => {
        if (this.scene && this.scene.isActive()) this.layoutAndDraw();
      });
      this.load.start();
    }

    activateBoost() {
      const { appStore, recipeSession, audio, uiKit, fx } = root.ChefBC;
      const st = appStore.state;
      const sess = this.session;
      if (!sess || sess.busy || sess.boostUsedInStep || (st.accountState.flavorBoost || 0) < 50) return;

      st.accountState.flavorBoost = Math.max(0, st.accountState.flavorBoost - 50);
      sess.boostUsedInStep = true;
      audio.playSfx('sfx_boost');
      audio.playVoice('voice_boost');

      const step = sess.steps[sess.stepIndex];
      const toElim = recipeSession.resolveBoostEliminations(step, st.items);
      toElim.forEach((i) => this.eliminatedSet.add(i));

      if (this.bowlRef) fx.burstStars(this, this.bowlRef.x, this.bowlRef.y, 0x3ddbb2, 14);
      const boostMsg = toElim.length > 0
        ? '✨ Bumbu Ajaib aktif! Pilihan salah disingkirkan & Poin 2x!'
        : '✨ Bumbu Ajaib aktif! Poin 2x & Perisai Streak!';
      uiKit.showToast(this, boostMsg, 0x6ec6ff);
      this.layoutAndDraw();
    }

    async selectChoice(displayIdx, jarObj) {
      const sess = this.session;
      if (!sess || sess.busy || this.feedbackInfo) return;
      sess.busy = true;

      const { api, appStore, deckSync, scoring, audio, fx, sprites, uiKit, i18n } = root.ChefBC;
      const step = sess.steps[sess.stepIndex];
      const originalIndex = step.choiceMap[displayIdx];
      const responseTimeMs = Math.max(100, Date.now() - sess.stepStartMs);

      const slowHint = this.time.delayedCall(1400, () => {
        if (sess.busy && this.scene.isActive()) uiKit.showToast(this, i18n.STRINGS.kitchenChecking, 0x6ec6ff);
      });

      try {
        const res = await api.submitQuiz({
          externalUserId: appStore.state.user.userId,
          displayName: appStore.state.user.displayName,
          itemId: step.item.id,
          selectedIndex: originalIndex,
          responseTimeMs,
        });
        slowHint.remove();

        deckSync.recordLocalAttempt(step.item.id, res.isCorrect);
        sess.total += 1;
        if (!Array.isArray(sess.stepResults)) sess.stepResults = [];
        sess.stepResults[sess.stepIndex] = Boolean(res.isCorrect);

        if (res.isCorrect) {
          sess.correct += 1;
          sess.combo += 1;
          sess.maxCombo = Math.max(sess.maxCombo, sess.combo);

          const pts = scoring.computeQuizPoints(res.score, sess.combo, sess.boostUsedInStep);
          appStore.state.points += pts;
          sess.sessionScore += pts;

          audio.playSfx('sfx_pour');
          audio.playSfx('sfx_correct');
          if (sess.combo === 2) audio.playSfx('sfx_combo_1');
          else if (sess.combo === 3) {
            audio.playSfx('sfx_combo_2');
            audio.playSfx('sfx_fever_start');
            audio.playVoice('voice_fever');
          } else if (sess.combo >= 4) {
            audio.playSfx('sfx_combo_3');
            audio.playVoice('voice_combo');
          } else {
            audio.playVoice(`voice_good_${(sess.correct % 3) + 1}`);
          }

          if (sess.combo >= 3 && !this.feverActive) {
            this.feverActive = true;
            audio.playBgm('bgm_fever', this);
          }

          if (jarObj) jarObj.setStateVisual('correct');
          if (this.bowlRef) {
            const ingSprite = sprites.makeIngredient(this, jarObj ? jarObj.x : this.bowlRef.x, jarObj ? jarObj.y : 200, step.ingredientIcon.id, 0.45 * (root.ChefBC.atlasScale || 1)).setDepth(60);
            this.tweens.add({
              targets: ingSprite,
              x: this.bowlRef.x,
              y: this.bowlRef.y - 20,
              scale: 0.25,
              duration: 360,
              ease: 'Cubic.easeIn',
              onComplete: () => {
                ingSprite.destroy();
                fx.squashStretch(this, this.bowlRef, 1.15, 0.85);
                fx.burstStars(this, this.bowlRef.x, this.bowlRef.y - 20, 0xffc83d, 10, 'fx_flour');
                fx.burstStars(this, this.bowlRef.x, this.bowlRef.y - 20, 0xffc83d, 10, 'fx_sparkle');
                fx.floatText(this, this.bowlRef.x, this.bowlRef.y - 60, `+${pts} pts!`, '#1FA583');
              },
            });
          }

          const praise = i18n.STRINGS.praiseShort[sess.correct % i18n.STRINGS.praiseShort.length];
          this.feedbackInfo = {
            isCorrect: true,
            title: `${praise} (+${pts} pts)`,
            explanation: res.explanation || '',
          };
          this.layoutAndDraw();
          this.time.delayedCall(1250, () => this.proceedNextStep());
        } else {
          if (!sess.boostUsedInStep) {
            sess.combo = 0;
            if (this.feverActive) {
              this.feverActive = false;
              audio.playBgm('bgm_kitchen', this);
            }
          }
          audio.playSfx('sfx_wrong');
          audio.playVoice(`voice_oops_${(sess.total % 2) + 1}`);
          if (jarObj) {
            jarObj.setStateVisual('wrong');
            fx.shakeSoft(this, jarObj);
          }

          const rightAns = step.item.choices[res.correctIndex] || '';
          const correctDisplayIdx = step.choiceMap.indexOf(res.correctIndex);
          if (!Array.isArray(sess.missedItems)) sess.missedItems = [];
          if (!sess.missedItems.some((m) => m.id === step.item.id)) {
            sess.missedItems.push(step.item);
          }
          this.feedbackInfo = {
            isCorrect: false,
            title: `Hampir tepat! Jawaban benar: "${rightAns}"`,
            explanation: res.explanation || '',
            selectedDisplayIdx: displayIdx,
            correctDisplayIdx,
          };
          this.layoutAndDraw();
          this.autoNextTimer = this.time.delayedCall(5000, () => this.proceedNextStep());
        }
      } catch (err) {
        slowHint.remove();
        if (err && err.status === 404) {
          uiKit.showToast(this, i18n.STRINGS.kitchenSkippedItem, 0xffc83d);
          this.proceedNextStep();
          return;
        }
        sess.busy = false;
        uiKit.showToast(this, 'Gagal mengecek jawaban. Coba lagi ya!', 0xff8a5b);
        this.layoutAndDraw();
      }
    }

    proceedNextStep() {
      if (!this.scene || !this.scene.isActive() || !this.session) return;
      if (this.autoNextTimer) { this.autoNextTimer.remove(); this.autoNextTimer = null; }
      this.feedbackInfo = null;
      this.eliminatedSet = new Set();
      this.session.boostUsedInStep = false;
      this.session.busy = false;
      this.session.stepIndex += 1;
      this.session.stepStartMs = Date.now();

      if (this.session.stepIndex >= this.session.steps.length) {
        root.ChefBC.sceneFlow.transitionTo(this, 'OvenScene', { session: this.session });
        return;
      }
      this.layoutAndDraw();
      this.maybeAutoReadStep();
    }

    openExitConfirm() {
      const { uiKit, i18n, sceneFlow } = root.ChefBC;
      if (this.confirmModal) return;
      this.confirmModal = true;
      const w = this.scale.width;
      const h = this.scale.height;
      const blocker = this.add.rectangle(w / 2, h / 2, w, h, 0x3b1f14, 0.55).setInteractive();
      const panel = uiKit.makePanel(this, w / 2, h / 2, Math.min(w * 0.88, 380), 190, { radius: 24 });
      panel.add(this.add.text(0, -40, i18n.STRINGS.kitchenConfirmExit, {
        fontFamily: 'Fredoka, sans-serif', fontSize: '20px', color: '#3B1F14', align: 'center', wordWrap: { width: 320 },
      }).setOrigin(0.5));
      panel.add(uiKit.makeCandyButton(this, -76, 36, 130, 48, 'Lanjut Masak', {
        variant: 'mint', fontSize: '15px',
        onClick: () => { this.modalLayer.removeAll(true); this.confirmModal = false; },
      }));
      panel.add(uiKit.makeCandyButton(this, 76, 36, 130, 48, 'Keluar', {
        variant: 'raspberry', fontSize: '15px',
        onClick: () => sceneFlow.transitionTo(this, 'HubScene'),
      }));
      this.modalLayer.add([blocker, panel]);
    }

    openExpandModal(fullText) {
      const { uiKit } = root.ChefBC;
      if (this.expandModal) return;
      this.expandModal = true;
      const w = this.scale.width;
      const h = this.scale.height;
      const blocker = this.add.rectangle(w / 2, h / 2, w, h, 0x3b1f14, 0.55).setInteractive();
      const mw = Math.min(w * 0.9, 460);
      const panel = uiKit.makePanel(this, w / 2, h / 2, mw, 240, { radius: 24 });
      panel.add(this.add.text(0, -24, fullText, {
        fontFamily: 'Nunito, sans-serif', fontSize: '17px', fontStyle: 'bold', color: '#3B1F14',
        align: 'center', wordWrap: { width: mw - 48 },
      }).setOrigin(0.5));
      panel.add(uiKit.makeCandyButton(this, 0, 74, 140, 44, 'Tutup', {
        variant: 'butter', fontSize: '16px',
        onClick: () => { this.modalLayer.removeAll(true); this.expandModal = false; },
      }));
      this.modalLayer.add([blocker, panel]);
    }
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.KitchenScene = KitchenScene;
})(typeof window !== 'undefined' ? window : globalThis);
