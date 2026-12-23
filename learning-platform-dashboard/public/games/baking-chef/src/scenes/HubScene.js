(function (root) {
  'use strict';

  class HubScene extends Phaser.Scene {
    constructor() {
      super({ key: 'HubScene' });
      this.carouselOffset = 0;
      this.deckModal = null;
      this.deckSearchQuery = '';
      this.deckPage = 0;
      this.deckDomInput = null;
      this.isSyncing = false;
    }

    create() {
      const { sceneFlow, audio, appStore } = root.ChefBC;
      sceneFlow.fadeInScene(this);
      audio.playBgm('bgm_hub', this);

      this.bgLayer = this.add.container(0, 0).setDepth(0);
      this.stageLayer = this.add.container(0, 0).setDepth(5);
      this.hudLayer = this.add.container(0, 0).setDepth(20);
      this.modalLayer = this.add.container(0, 0).setDepth(60);

      this.layoutAndDraw();
      this.scale.on('resize', this.layoutAndDraw, this);
      this.events.once('shutdown', () => {
        this.scale.off('resize', this.layoutAndDraw, this);
        this.closeDeckModal();
      });

      this.unsubUser = appStore.on('user', () => this.layoutAndDraw());
      this.unsubSync = appStore.on('sync', () => {
        if (this.scene && this.scene.isActive() && !this.deckModal) this.layoutAndDraw();
      });
      this.onOnline = () => {
        const { api, uiKit } = root.ChefBC;
        if (appStore.getPendingSyncCount() > 0) {
          appStore.flushPendingSync(api).then((res) => {
            if (res.flushed > 0 && this.scene && this.scene.isActive()) {
              uiKit.showToast(this, 'Progres tersinkron ke awan!', 0x3ddbb2);
            }
          });
        }
      };
      window.addEventListener('online', this.onOnline);
      this.onVis = () => {
        if (!document.hidden && Date.now() - (appStore.state.lastSyncMs || 0) > 300000) {
          this.syncFromServer(false);
        }
      };
      document.addEventListener('visibilitychange', this.onVis);
      this.onKey = (ev) => {
        if (this.deckModal) return;
        const activeTag = document.activeElement && document.activeElement.tagName;
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
        const orders = (appStore.state.adaptedDeck && appStore.state.adaptedDeck.orders) || [];
        if (orders.length === 0) return;
        const curIdx = Math.max(0, orders.findIndex((o) => o.orderKey === appStore.state.selectedOrderKey));
        if (ev.code === 'ArrowRight') {
          const nextIdx = (curIdx + 1) % orders.length;
          appStore.state.selectedOrderKey = orders[nextIdx].orderKey;
          this.carouselOffset = Math.max(0, nextIdx - 1);
          audio.playSfx('sfx_click');
          this.layoutAndDraw();
        } else if (ev.code === 'ArrowLeft') {
          const nextIdx = (curIdx - 1 + orders.length) % orders.length;
          appStore.state.selectedOrderKey = orders[nextIdx].orderKey;
          this.carouselOffset = Math.max(0, nextIdx - 1);
          audio.playSfx('sfx_click');
          this.layoutAndDraw();
        } else if (ev.code === 'Enter' && appStore.state.adaptedDeck && appStore.state.adaptedDeck.hasQuizzes) {
          audio.playVoice('voice_start_cook');
          root.ChefBC.sceneFlow.transitionTo(this, 'KitchenScene');
        }
      };
      this.input.keyboard && this.input.keyboard.on('keydown', this.onKey);
      this.events.once('shutdown', () => {
        document.removeEventListener('visibilitychange', this.onVis);
        window.removeEventListener('online', this.onOnline);
        if (this.unsubUser) this.unsubUser();
        if (this.unsubSync) this.unsubSync();
        this.input.keyboard && this.input.keyboard.off('keydown', this.onKey);
      });
      this.syncFromServer(false);
    }

    async syncFromServer(forceFull) {
      if (this.isSyncing) return;
      this.isSyncing = true;
      if (this.scene && this.scene.isActive() && (!root.ChefBC.appStore.state.adaptedDeck || !root.ChefBC.appStore.state.adaptedDeck.orders.length)) {
        this.layoutAndDraw();
      }
      const { api, appStore, deckSync, deckAdapter, progress, missions, uiKit, i18n } = root.ChefBC;
      const st = appStore.state;
      const S = i18n.STRINGS;

      try {
        const prevDeckIds = new Set((st.decks || []).map((d) => d.id));
        const decks = await api.fetchDecks();
        st.decks = decks;
        st.offlineMode = false;

        if (prevDeckIds.size > 0 && decks.some((d) => !prevDeckIds.has(d.id))) {
          uiKit.showToast(this, S.hubNewDeckToast, 0x3ddbb2);
        }

        const cfg = api.getConfig();
        if (!st.selectedDeckId || !decks.some((d) => d.id === st.selectedDeckId)) {
          const hadPrev = Boolean(st.selectedDeckId);
          st.selectedDeckId =
            (decks.find((d) => d.id === cfg.defaultDeckId) || decks[0] || {}).id || '';
          if (hadPrev && st.selectedDeckId) {
            uiKit.showToast(this, S.hubDeckDeactivated, 0xffc83d);
          }
        }

        if (st.selectedDeckId && st.user.userId) {
          if (appStore.getPendingSyncCount() > 0) {
            await appStore.flushPendingSync(api).catch(() => {});
          }
          const [syncRes, progRes, dueRes] = await Promise.all([
            deckSync.syncDeckItems(api, st.selectedDeckId, {
              forceFull,
              onProgress: (p) => { if (p > 1) uiKit.showToast(this, S.hubSyncing, 0x6ec6ff); },
            }),
            api.fetchProgress(st.user.userId).catch(() => null),
            api.fetchDueQueue(st.user.userId, st.selectedDeckId).catch(() => null),
          ]);

          st.items = syncRes.items || [];
          st.offlineMode = Boolean(syncRes.offline);

          const today = missions.getLocalDayKey();
          const extracted = progress.extractProgressState(
            progRes && progRes.progress ? progRes.progress : [],
            st.selectedDeckId,
            today,
          );
          st.points = extracted.points;
          st.exp = extracted.exp;
          st.level = extracted.level;
          st.accountState = extracted.account;
          st.deckState = extracted.deck;
          st.ifUnmodifiedSince = extracted.ifUnmodifiedSince;

          const dueQueue = (dueRes && Array.isArray(dueRes.deckQueue)) ? dueRes.deckQueue : [];
          st.dueQueue = dueQueue;
          st.dueCount = root.ChefBC.studySession.buildStudyQueue(dueRes, st.items, api).length;
          const dueIds = dueQueue.map((e) => (e.item ? e.item.id : e.id)).filter(Boolean);

          const prevOrders = st.adaptedDeck ? st.adaptedDeck.orders.map((o) => o.orderKey) : null;
          const deckObj = decks.find((d) => d.id === st.selectedDeckId) || { id: st.selectedDeckId, title: 'Topik' };

          st.adaptedDeck = deckAdapter.adaptDeck({
            deck: deckObj,
            items: st.items,
            unlockedCustomers: st.accountState.unlockedCustomers,
            dueFlashcardIds: dueIds,
            localAttemptMap: deckSync.loadLocalAttempts(),
            prevDeckSig: st.deckState.deckSig,
            prevOrderKeys: prevOrders,
          });

          if (st.adaptedDeck.changed) {
            uiKit.showToast(this, S.hubNewOrderToast, 0xffc83d);
            st.deckState.deckSig = st.adaptedDeck.signature;
          }

          const orderKeys = new Set(st.adaptedDeck.orders.map((o) => o.orderKey));
          if (!st.selectedOrderKey || !orderKeys.has(st.selectedOrderKey)) {
            st.selectedOrderKey = st.deckState.lastOrder && orderKeys.has(st.deckState.lastOrder)
              ? st.deckState.lastOrder
              : (st.adaptedDeck.orders[0] ? st.adaptedDeck.orders[0].orderKey : '');
          }
          st.lastSyncMs = Date.now();
        }
      } catch {
        st.offlineMode = true;
        uiKit.showToast(this, S.offlineBanner, 0xff8a5b);
      } finally {
        this.isSyncing = false;
        if (this.scene && this.scene.isActive()) this.layoutAndDraw();
      }
    }

    layoutAndDraw() {
      const { layout, catalog, scoring, uiKit, props, appStore, i18n, fx, audio } = root.ChefBC;
      const lay = layout.computeLayout(this.scale.width, this.scale.height);
      const { w, h, isLandscape } = lay;
      const st = appStore.state;
      const S = i18n.STRINGS;
      const theme = catalog.getThemeById(st.accountState.equippedTheme);
      const rank = scoring.getRankForExp(st.exp);
      const activeOrder = appStore.getSelectedOrder();
      const moodColor = activeOrder ? activeOrder.cakeDesign.moodHex : 0xffb3cf;

      // 1. Rich WebP Bakery Hub Background + Theme Canopy
      props.mountSceneBackground(this, this.bgLayer, 'hub', w, h, moodColor, theme);
      const compactLand = isLandscape && h < 480;
      const counterY = Math.round(h * (compactLand ? 0.48 : isLandscape ? 0.62 : 0.50));
      const canopyH = compactLand ? 14 : isLandscape ? 24 : 18;

      // 2. Top HUD (responsive: 1 row landscape, 2 clean rows portrait)
      this.hudLayer.removeAll(true);
      const deckTitle = (st.adaptedDeck && st.adaptedDeck.deck && st.adaptedDeck.deck.title) || 'Memuat Topik...';
      const padX = Math.max(12, lay.safe.left);
      const hudTop = canopyH + (compactLand ? 10 : 22);

      let hudBottomY = hudTop + 56;
      const streakDays = (st.accountState.streak && Number(st.accountState.streak.count)) || 0;
      if (isLandscape) {
        const hudH = compactLand ? 44 : 58;
        const leftW = Math.min(compactLand ? 268 : 340, w * 0.32);
        const rankPill = uiKit.makePanel(this, padX + leftW / 2, hudTop + hudH / 2, leftW, hudH, { radius: compactLand ? 16 : 22, pad: 4 });
        const expText = rank.nextExp > rank.currentExp ? `${rank.currentExp}/${rank.nextExp} EXP` : 'MAX';
        const titleStr = compactLand
          ? `${st.user.displayName || 'Chef'} • Lv.${rank.level}`
          : `${st.user.displayName || 'Chef'} • Lv.${rank.level} ${rank.title}`;
        rankPill.add([
          this.add.text(-leftW / 2 + 14, compactLand ? -9 : -13, titleStr, {
            fontFamily: 'Fredoka, sans-serif', fontSize: compactLand ? '12px' : '15px', fontStyle: 'bold', color: '#3B1F14',
          }).setOrigin(0, 0.5),
          uiKit.makeProgressBar(this, -leftW / 2 + 14, compactLand ? 3 : 5, leftW - (compactLand ? 28 : 114), compactLand ? 10 : 12, rank.pct / 100, 0x3ddbb2),
        ]);
        if (!compactLand) {
          rankPill.add(this.add.text(leftW / 2 - 16, 11, expText, {
            fontFamily: 'Nunito, sans-serif', fontSize: '10px', fontStyle: 'bold', color: '#7A4A35',
          }).setOrigin(1, 0.5));
        }

        const rEdge = w - padX;
        const iconSz = compactLand ? 38 : 48;
        const btnSound = uiKit.makeIconButton(this, rEdge - iconSz / 2, hudTop + hudH / 2, iconSz, st.settings.muted ? '🔇' : '🔊', {
          iconFrame: 'ico_speaker',
          iconMuted: Boolean(st.settings.muted),
          onClick: () => { appStore.updateSettings({ muted: !st.settings.muted }); this.layoutAndDraw(); },
        });
        const decksW = compactLand ? 116 : 146;
        const btnDecks = uiKit.makeCandyButton(this, rEdge - iconSz - 10 - decksW / 2, hudTop + hudH / 2, decksW, compactLand ? 38 : 46, S.hubDecksBtn, {
          variant: 'sky', fontSize: compactLand ? '13px' : '16px', iconFrame: 'ico_scroll', iconSize: compactLand ? 21 : 25,
          onClick: () => this.openDeckModal(),
        });
        const coinW = compactLand ? 86 : 104;
        const coinX = rEdge - iconSz - 10 - decksW - 10 - coinW / 2;
        const coinChip = props.makeIconValueChip(this, coinX, hudTop + hudH / 2, coinW, compactLand ? 38 : 44, 'ico_coin', st.accountState.coins, {
          fontSize: compactLand ? '14px' : '16px', iconSize: compactLand ? 21 : 25,
        });
        const boostPct = st.accountState.flavorBoost || 0;
        const boostW = compactLand ? 80 : 96;
        const boostX = coinX - coinW / 2 - 8 - boostW / 2;
        const boostChip = props.makeIconValueChip(this, boostX, hudTop + hudH / 2, boostW, compactLand ? 38 : 44, 'ico_boost', `${boostPct}%`, {
          fontSize: compactLand ? '13px' : '15px', iconSize: compactLand ? 21 : 25,
          fill: boostPct >= 50 ? 0xd1fae5 : 0xfff4e0, rim: boostPct >= 50 ? 0x1fa583 : 0xe8c59e,
        });

        this.hudLayer.add([rankPill, btnSound, btnDecks, coinChip, boostChip]);
        let leftFreeEdge = boostX - boostW / 2 - 8;
        if (streakDays > 0) {
          const stW = compactLand ? 62 : 76;
          const stChip = props.makeIconValueChip(this, leftFreeEdge - stW / 2, hudTop + hudH / 2, stW, compactLand ? 38 : 44, 'ico_flame', `${streakDays}h`, {
            fontSize: compactLand ? '13px' : '15px', iconSize: compactLand ? 20 : 24,
            fill: 0xfffbeb, rim: 0xff8a5b,
          });
          stChip.setSize(stW, 44).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
            root.ChefBC.sceneFlow.transitionTo(this, 'AlbumScene', { tab: 'missions' });
          });
          this.hudLayer.add(stChip);
          leftFreeEdge -= stW + 8;
        }
        if (st.syncPending) {
          const syncBtn = uiKit.makeCandyButton(this, leftFreeEdge - 43, hudTop + hudH / 2, 86, compactLand ? 32 : 38, '🔄 Sync', {
            variant: 'butter', fontSize: '12px', radius: 14,
            onClick: () => this.onOnline && this.onOnline(),
          });
          this.hudLayer.add(syncBtn);
        }
        if (!compactLand) {
          const bannerStr = st.offlineMode ? `${deckTitle} (${S.offlineBanner})` : `Topik: ${deckTitle}`;
          const bannerTxt = this.add.text(0, 0, bannerStr, {
            fontFamily: 'Nunito, sans-serif', fontSize: '14px', fontStyle: 'bold', color: '#7A4A35',
          }).setOrigin(0.5);
          const bW = Math.min(w * 0.56, Math.max(200, bannerTxt.width + 32));
          const topicBanner = uiKit.makePanel(this, w / 2, hudTop + hudH + 24, bW, 34, { radius: 17, fill: 0xfffdf9, rim: 0xe8c59e, pad: 3 });
          topicBanner.add(bannerTxt);
          this.hudLayer.add(topicBanner);
          hudBottomY = hudTop + hudH + 46;
        } else {
          hudBottomY = hudTop + hudH + 6;
        }
      } else {
        // Portrait 2-row HUD with guaranteed non-overlapping widths
        const row1H = 48;
        const rEdge = w - padX;
        const iconSz = 42;
        const coinW = 86;
        const leftW = Math.max(150, w - padX * 2 - iconSz - coinW - 16);

        const rankPill = uiKit.makePanel(this, padX + leftW / 2, hudTop + row1H / 2, leftW, row1H, { radius: 18, pad: 4 });
        rankPill.add([
          this.add.text(-leftW / 2 + 12, -9, `${st.user.displayName || 'Chef'} • Lv.${rank.level}`, {
            fontFamily: 'Fredoka, sans-serif', fontSize: '13px', fontStyle: 'bold', color: '#3B1F14',
          }).setOrigin(0, 0.5),
          uiKit.makeProgressBar(this, -leftW / 2 + 12, 5, leftW - 24, 11, rank.pct / 100, 0x3ddbb2),
        ]);

        const btnSound = uiKit.makeIconButton(this, rEdge - iconSz / 2, hudTop + row1H / 2, iconSz, st.settings.muted ? '🔇' : '🔊', {
          iconFrame: 'ico_speaker',
          iconMuted: Boolean(st.settings.muted),
          onClick: () => { appStore.updateSettings({ muted: !st.settings.muted }); this.layoutAndDraw(); },
        });
        const coinChip = props.makeIconValueChip(this, rEdge - iconSz - 8 - coinW / 2, hudTop + row1H / 2, coinW, 42, 'ico_coin', st.accountState.coins, {
          fontSize: '15px', iconSize: 22,
        });

        const row2Y = hudTop + row1H + 26;
        const decksW = 116;
        const boostPct = st.accountState.flavorBoost || 0;
        const boostW = 78;
        const streakW = streakDays > 0 ? 56 : 0;
        const topicMaxW = Math.max(82, w - padX * 2 - decksW - boostW - streakW - (streakW ? 22 : 16));
        const topicPill = uiKit.makePanel(this, padX + topicMaxW / 2, row2Y, topicMaxW, 38, { radius: 16, pad: 4 });
        topicPill.add(this.add.text(0, 0, st.syncPending ? `${deckTitle} • 🔄` : deckTitle, {
          fontFamily: 'Nunito, sans-serif', fontSize: '12px', fontStyle: 'bold', color: '#7A4A35',
          wordWrap: { width: topicMaxW - 14 }, align: 'center',
        }).setOrigin(0.5));
        let rx2 = rEdge - decksW - 8;
        const boostChip = props.makeIconValueChip(this, rx2 - boostW / 2, row2Y, boostW, 38, 'ico_boost', `${boostPct}%`, {
          radius: 16, fontSize: '13px', iconSize: 20,
          fill: boostPct >= 50 ? 0xd1fae5 : 0xfff4e0, rim: boostPct >= 50 ? 0x1fa583 : 0xe8c59e,
        });
        rx2 -= boostW + 6;
        if (streakDays > 0) {
          const stChip = props.makeIconValueChip(this, rx2 - streakW / 2, row2Y, streakW, 38, 'ico_flame', `${streakDays}h`, {
            radius: 16, fontSize: '12px', iconSize: 18, fill: 0xfffbeb, rim: 0xff8a5b,
          });
          this.hudLayer.add(stChip);
        }

        const btnDecks = uiKit.makeCandyButton(this, rEdge - decksW / 2, row2Y, decksW, 40, S.hubDecksBtn, {
          variant: 'sky', fontSize: '14px', radius: 16, iconFrame: 'ico_scroll', iconSize: 21, onClick: () => this.openDeckModal(),
        });

        this.hudLayer.add([rankPill, coinChip, btnSound, topicPill, boostChip, btnDecks]);
        hudBottomY = row2Y + 24;
      }

      // 3. Stage: Chef Pip, Customer + Bubble, Order Carousel, Action Bar
      this.stageLayer.removeAll(true);

      const aScale = root.ChefBC.atlasScale || 1;
      const chefX = isLandscape ? (compactLand ? w * 0.14 : w * 0.28) : w * 0.25;
      const chefY = counterY - (compactLand ? 24 : isLandscape ? 16 : 24);
      const chef = root.ChefBC.sprites.makeChef(this, chefX, chefY, {
        pose: 'idle',
        hatId: st.accountState.equippedHat,
        scale: (compactLand ? 0.56 : isLandscape ? lay.scale * 0.96 : 0.60) * aScale,
      });
      chef.setSize(160, 210).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
        audio.playSfx('sfx_pop');
        audio.playVoice('voice_greet_2');
        chef.setPose('happy');
        fx.squashStretch(this, chef, 1.15, 0.88);
        const tips = S.chefTips;
        fx.floatText(this, chef.x, chef.y - 75, tips[Math.floor(Math.random() * tips.length)], '#C72E5E');
      });
      this.stageLayer.add(chef);
      if (!st.settings.reduceMotion) {
        this.tweens.add({ targets: chef, y: chefY - 4, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }

      if (activeOrder) {
        const custX = isLandscape ? (compactLand ? w * 0.86 : w * 0.80) : w * 0.74;
        const custY = counterY - (compactLand ? 18 : isLandscape ? 32 : 20);
        const custSprite = root.ChefBC.sprites.makeCustomer(
          this,
          custX,
          custY,
          activeOrder.customerId,
          'wait',
          (compactLand ? 0.54 : isLandscape ? lay.scale * 0.92 : 0.62) * aScale,
        );
        custSprite.setSize(140, 190).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
          audio.playSfx('sfx_pop');
          custSprite.setExpression('happy');
          fx.squashStretch(this, custSprite, 1.15, 0.88);
        });
        this.stageLayer.add(custSprite);
        if (!st.settings.reduceMotion) {
          this.tweens.add({ targets: custSprite, y: custY - 4, duration: 1650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        }

        const bubbleW = compactLand ? Math.min(340, w * 0.48) : (isLandscape ? Math.min(350, w * 0.34) : Math.min(w - padX * 2, 340));
        const cNameTxt = this.add.text(0, 0, activeOrder.customer.name, {
          fontFamily: 'Fredoka, sans-serif', fontSize: compactLand ? '13px' : isLandscape ? '16px' : '15px', fontStyle: 'bold', color: '#C72E5E',
        }).setOrigin(0.5, 0);
        const qTxt = this.add.text(0, 0, activeOrder.quote, {
          fontFamily: 'Nunito, sans-serif', fontSize: compactLand ? '12px' : isLandscape ? '14px' : '13px', fontStyle: 'bold', color: '#3B1F14',
          align: 'center', wordWrap: { width: bubbleW - 28 },
        }).setOrigin(0.5, 0);

        const bubbleH = Math.max(compactLand ? 52 : 68, Math.round(cNameTxt.height + qTxt.height + (compactLand ? 18 : 28)));
        const bubbleX = compactLand ? w * 0.5 : (isLandscape ? custX - bubbleW * 0.56 : w / 2);
        const bubbleY = compactLand
          ? hudBottomY + bubbleH / 2 + 2
          : isLandscape
            ? Math.max(hudBottomY + bubbleH / 2 + 6, custY - 96 - bubbleH / 2)
            : hudBottomY + bubbleH / 2 + 10;

        const bubble = uiKit.makePanel(this, bubbleX, bubbleY, bubbleW, bubbleH, { radius: 20, pad: 5 });
        cNameTxt.setPosition(0, -bubbleH / 2 + 11);
        qTxt.setPosition(0, -bubbleH / 2 + 11 + cNameTxt.height + 4);
        bubble.add([cNameTxt, qTxt]);
        this.stageLayer.add(bubble);
      }

      // Dynamic Order Carousel
      const orders = (st.adaptedDeck && st.adaptedDeck.orders) || [];
      const botY = h - (compactLand ? 28 : Math.max(22, lay.safe.bottom * 0.04) + 46);
      const carY = compactLand ? (botY - 30 - 52) : (isLandscape ? h * 0.72 : h * 0.625);
      if (orders.length === 0) {
        const hasFcOnly = Boolean(!this.isSyncing && st.adaptedDeck && st.adaptedDeck.hasFlashcards && !st.adaptedDeck.hasQuizzes);
        const isEmptyReal = Boolean(!this.isSyncing && st.adaptedDeck && st.adaptedDeck.isEmpty);
        const emptyMsg = this.isSyncing
          ? '⏳ Memuat soal & kartu dari dapur...'
          : (isEmptyReal
            ? S.deckEmptyMsg
            : (hasFcOnly ? 'Topik ini hanya punya kartu belajar (Pantry).\nBelum ada soal pilihan ganda untuk dimasak.' : S.hubSyncing));
        const eW = Math.min(w * 0.88, 500);
        const eH = hasFcOnly || isEmptyReal ? 148 : 96;
        const emptyPanel = uiKit.makePanel(this, w / 2, carY - (eH > 100 ? 12 : 0), eW, eH, { radius: 22 });
        emptyPanel.add(this.add.text(0, eH > 100 ? -24 : 0, emptyMsg, {
          fontFamily: 'Fredoka, sans-serif', fontSize: isLandscape ? '17px' : '15px', color: '#7A4A35', align: 'center', wordWrap: { width: eW - 44 },
        }).setOrigin(0.5));
        if (hasFcOnly) {
          emptyPanel.add(uiKit.makeCandyButton(this, -86, 36, 152, 42, 'Buka Pantry', {
            variant: 'sky', fontSize: '15px',
            onClick: () => root.ChefBC.sceneFlow.transitionTo(this, 'PantryScene'),
          }));
          emptyPanel.add(uiKit.makeCandyButton(this, 86, 36, 152, 42, 'Pilih Topik', {
            variant: 'butter', fontSize: '15px',
            onClick: () => this.openDeckModal(),
          }));
        } else if (st.adaptedDeck && st.adaptedDeck.isEmpty) {
          emptyPanel.add(uiKit.makeCandyButton(this, 0, 36, 176, 42, 'Pilih Topik Lain', {
            variant: 'butter', fontSize: '15px',
            onClick: () => this.openDeckModal(),
          }));
        }
        this.stageLayer.add(emptyPanel);
      } else {
        const visibleCount = isLandscape ? Math.min(compactLand ? 3 : 4, orders.length) : Math.min(2, orders.length);
        const arrowSpace = orders.length > visibleCount ? 78 : 24;
        const availW = w - padX * 2 - arrowSpace;
        const gap = isLandscape ? 14 : 10;
        const cardW = isLandscape
          ? Math.min(compactLand ? 230 : 220, Math.floor((availW - gap * (visibleCount - 1)) / visibleCount))
          : Math.min(185, Math.floor((availW - gap * (visibleCount - 1)) / visibleCount));
        const cardH = compactLand ? 92 : (isLandscape ? 146 : 150);
        const maxOff = Math.max(0, orders.length - visibleCount);
        this.carouselOffset = Math.max(0, Math.min(maxOff, this.carouselOffset));

        const startX = w / 2 - ((visibleCount - 1) * (cardW + gap)) / 2;
        for (let i = 0; i < visibleCount; i++) {
          const ord = orders[this.carouselOffset + i];
          const cx = startX + i * (cardW + gap);
          const isSel = ord.orderKey === st.selectedOrderKey;
          const card = uiKit.makePanel(this, cx, carY, cardW, cardH, {
            radius: compactLand ? 16 : 20,
            fill: isSel ? 0xfffbeb : 0xfff4e0,
            rim: isSel ? 0xff4f81 : 0xe8c59e,
            pad: compactLand ? 4 : 6,
          });
          if (isSel) card.setScale(1.03);

          const stars = (st.deckState.recipeStars && st.deckState.recipeStars[ord.orderKey]) || 0;
          const bakedCnt = (st.deckState.bakedCounts && st.deckState.bakedCounts[ord.orderKey]) || 0;
          const starStr = ord.isSpecial ? '✨ Spesial' : [1, 2, 3].map((n) => (n <= stars ? '⭐' : '☆')).join('');
          const masteryTag = !ord.isSpecial && bakedCnt > 0 ? ` • ${bakedCnt}×` : '';

          if (isLandscape) {
            const cakeImg = root.ChefBC.sprites.makeCake(this, -cardW * 0.29, 0, ord.cakeId, {
              scale: (compactLand ? 0.34 : 0.52) * aScale,
              tintHex: ord.tintHex,
            });
            const titleTop = compactLand ? -cardH * 0.36 : -cardH * 0.34;
            const titleTxt = this.add.text(cardW * 0.14, titleTop, ord.title, {
              fontFamily: 'Fredoka, sans-serif', fontSize: compactLand ? '13px' : '15px', fontStyle: 'bold', color: '#3B1F14',
              align: 'center', wordWrap: { width: cardW * 0.52 },
            }).setOrigin(0.5, 0);
            const metaY = Math.min(cardH * 0.22, titleTop + titleTxt.height + (compactLand ? 3 : 6));
            const sub = this.add.text(cardW * 0.14, metaY, compactLand ? `${ord.stepCount} soal • ${starStr}${masteryTag}` : `${ord.stepCount} langkah${masteryTag}\n${starStr}`, {
              fontFamily: 'Nunito, sans-serif', fontSize: compactLand ? '11px' : '13px', fontStyle: 'bold', color: '#7A4A35', align: 'center',
            }).setOrigin(0.5, 0);
            card.add([cakeImg, titleTxt, sub]);
          } else {
            // Portrait card: stacked vertically so title never hits right/left border
            const cakeImg = root.ChefBC.sprites.makeCake(this, 0, -cardH * 0.24, ord.cakeId, {
              scale: 0.42 * aScale,
              tintHex: ord.tintHex,
            });
            const titleTxt = this.add.text(0, -cardH * 0.04, ord.title, {
              fontFamily: 'Fredoka, sans-serif', fontSize: '14px', fontStyle: 'bold', color: '#3B1F14',
              align: 'center', wordWrap: { width: cardW - 24 },
            }).setOrigin(0.5, 0);
            const sub = this.add.text(0, cardH * 0.25, `${ord.stepCount} soal • ${starStr}${masteryTag}`, {
              fontFamily: 'Nunito, sans-serif', fontSize: '12px', fontStyle: 'bold', color: '#7A4A35', align: 'center',
            }).setOrigin(0.5, 0);
            card.add([cakeImg, titleTxt, sub]);
          }
          if (!ord.isSpecial && stars >= 3) {
            const doneMark = this.add.circle(-cardW / 2 + 18, -cardH / 2 + 18, 11, 0x3ddbb2).setStrokeStyle(2, 0x3b1f14, 1);
            const chk = this.add.text(-cardW / 2 + 18, -cardH / 2 + 18, '✓', {
              fontFamily: 'Fredoka, sans-serif', fontSize: '12px', fontStyle: 'bold', color: '#3B1F14',
            }).setOrigin(0.5);
            card.add([doneMark, chk]);
          }

          if (ord.isNew) {
            const bdg = this.add.text(cardW * 0.32, -cardH * 0.42, S.hubNewBadge, {
              fontFamily: 'Fredoka, sans-serif', fontSize: '11px', color: '#fff', backgroundColor: '#FF4F81', padding: { x: 6, y: 2 },
            }).setOrigin(0.5);
            card.add(bdg);
          }

          card.setSize(cardW, cardH).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
            audio.playSfx('sfx_click');
            st.selectedOrderKey = ord.orderKey;
            this.layoutAndDraw();
          });
          this.stageLayer.add(card);
        }

        if (orders.length > visibleCount) {
          const prevBtn = uiKit.makeIconButton(this, padX + 18, carY, 38, '◀', {
            onClick: () => { this.carouselOffset = Math.max(0, this.carouselOffset - 1); this.layoutAndDraw(); },
          });
          const nextBtn = uiKit.makeIconButton(this, w - padX - 18, carY, 38, '▶', {
            onClick: () => { this.carouselOffset = Math.min(maxOff, this.carouselOffset + 1); this.layoutAndDraw(); },
          });
          this.stageLayer.add([prevBtn, nextBtn]);
        }
      }

      // Bottom action bar (Toko, Pantry, MASAK!, Misi/Album, Peringkat, Pengaturan)
      const hasMc = Boolean(st.adaptedDeck && st.adaptedDeck.hasQuizzes);
      const hasFc = Boolean(st.adaptedDeck && st.adaptedDeck.hasFlashcards);
      const pantryLbl = `📖 ${S.hubPantryBtn}${st.dueCount > 0 ? ` (${st.dueCount})` : ''}`;

      const hasClaimableMission = Boolean(
        st.accountState.missions &&
        Array.isArray(st.accountState.missions.list) &&
        st.accountState.missions.list.some((m) => {
          const def = root.ChefBC.missions.getMissionDef(m.id);
          return !m.claimed && m.p >= def.target;
        }),
      );

      if (isLandscape) {
        const cookW = compactLand ? 168 : 210;
        const btnH = compactLand ? 42 : 52;
        const cookH = compactLand ? 48 : 64;
        const cookBtn = uiKit.makeCandyButton(this, w / 2, botY, cookW, cookH, `🍰 ${S.hubCookBtn}`, {
          variant: hasMc ? 'raspberry' : 'disabled', disabled: !hasMc, breathe: hasMc, fontSize: compactLand ? '20px' : '24px',
          onClick: () => {
            audio.playVoice('voice_start_cook');
            root.ChefBC.sceneFlow.transitionTo(this, 'KitchenScene');
          },
        });
        const pantryW = compactLand ? 138 : 168;
        const pantryBtn = uiKit.makeCandyButton(this, w / 2 - cookW / 2 - (compactLand ? 78 : 96), botY, pantryW, btnH, pantryLbl, {
          variant: hasFc ? 'sky' : 'disabled', disabled: !hasFc, fontSize: compactLand ? '14px' : '16px',
          onClick: () => {
            audio.playVoice('voice_start_pantry');
            root.ChefBC.sceneFlow.transitionTo(this, 'PantryScene');
          },
        });
        const shopW = compactLand ? 106 : 128;
        const shopBtn = uiKit.makeCandyButton(this, w / 2 + cookW / 2 + (compactLand ? 62 : 76), botY, shopW, btnH, `🛍 ${S.hubShopBtn}`, {
          variant: 'butter', fontSize: compactLand ? '14px' : '16px',
          onClick: () => root.ChefBC.sceneFlow.transitionTo(this, 'ShopScene'),
        });
        const iSz = compactLand ? 40 : 50;
        const iGap = compactLand ? 46 : 58;
        const baseRight = w / 2 + cookW / 2 + (compactLand ? 140 : 170);
        const albumBtn = uiKit.makeIconButton(this, baseRight, botY, iSz, '🎯', {
          variant: 'mint',
          iconFrame: 'ico_album',
          onClick: () => root.ChefBC.sceneFlow.transitionTo(this, 'AlbumScene', { tab: 'missions' }),
        });
        if (hasClaimableMission) {
          albumBtn.add(this.add.circle(15, -15, 7, 0xff4f81).setStrokeStyle(2, 0xffffff));
        }
        const rankBtn = uiKit.makeIconButton(this, baseRight + iGap, botY, iSz, '🏆', {
          variant: 'cream',
          onClick: () => root.ChefBC.sceneFlow.transitionTo(this, 'LeaderboardScene'),
        });
        const setBtn = uiKit.makeIconButton(this, baseRight + iGap * 2, botY, iSz, '⚙', {
          variant: 'cream',
          iconFrame: 'ico_gear',
          onClick: () => root.ChefBC.sceneFlow.transitionTo(this, 'SettingsScene'),
        });
        this.stageLayer.add([cookBtn, pantryBtn, shopBtn, albumBtn, rankBtn, setBtn]);
      } else {
        const cookW = Math.min(w - padX * 2, 340);
        const cookBtn = uiKit.makeCandyButton(this, w / 2, botY, cookW, 56, `🍰 ${S.hubCookBtn}`, {
          variant: hasMc ? 'raspberry' : 'disabled', disabled: !hasMc, breathe: hasMc, fontSize: '22px',
          onClick: () => {
            audio.playVoice('voice_start_cook');
            root.ChefBC.sceneFlow.transitionTo(this, 'KitchenScene');
          },
        });
        const rowTopY = botY - 60;
        const pW = Math.min(134, Math.floor((cookW - 18) * 0.42));
        const sW = Math.min(96, Math.floor((cookW - 18) * 0.28));
        const iSz = 44;
        const totalRowW = pW + sW + iSz * 3 + 24;
        let rx = w / 2 - totalRowW / 2;

        const pantryBtn = uiKit.makeCandyButton(this, rx + pW / 2, rowTopY, pW, 46, pantryLbl, {
          variant: hasFc ? 'sky' : 'disabled', disabled: !hasFc, fontSize: '14px',
          onClick: () => {
            audio.playVoice('voice_start_pantry');
            root.ChefBC.sceneFlow.transitionTo(this, 'PantryScene');
          },
        });
        rx += pW + 6;
        const shopBtn = uiKit.makeCandyButton(this, rx + sW / 2, rowTopY, sW, 46, `🛍 ${S.hubShopBtn}`, {
          variant: 'butter', fontSize: '14px',
          onClick: () => root.ChefBC.sceneFlow.transitionTo(this, 'ShopScene'),
        });
        rx += sW + 6;
        const albumBtn = uiKit.makeIconButton(this, rx + iSz / 2, rowTopY, iSz, '🎯', {
          variant: 'mint',
          iconFrame: 'ico_album',
          onClick: () => root.ChefBC.sceneFlow.transitionTo(this, 'AlbumScene', { tab: 'missions' }),
        });
        if (hasClaimableMission) {
          albumBtn.add(this.add.circle(15, -15, 7, 0xff4f81).setStrokeStyle(2, 0xffffff));
        }
        rx += iSz + 6;
        const rankBtn = uiKit.makeIconButton(this, rx + iSz / 2, rowTopY, iSz, '🏆', {
          variant: 'cream',
          onClick: () => root.ChefBC.sceneFlow.transitionTo(this, 'LeaderboardScene'),
        });
        rx += iSz + 6;
        const setBtn = uiKit.makeIconButton(this, rx + iSz / 2, rowTopY, iSz, '⚙', {
          variant: 'cream',
          iconFrame: 'ico_gear',
          onClick: () => root.ChefBC.sceneFlow.transitionTo(this, 'SettingsScene'),
        });
        this.stageLayer.add([cookBtn, pantryBtn, shopBtn, albumBtn, rankBtn, setBtn]);
      }
    }

    openDeckModal() {
      const { layout, uiKit, appStore, orderBuilder, i18n, audio } = root.ChefBC;
      if (this.deckModal) return;
      audio.playSfx('sfx_modal_open');
      this.deckModal = true;
      this.deckPage = 0;
      this.deckSearchQuery = '';
      this.renderDeckModal();
    }

    renderDeckModal() {
      const { layout, uiKit, appStore, orderBuilder, i18n, audio } = root.ChefBC;
      if (!this.deckModal) return;
      // Preserve search input focus/value if already mounted
      const lay = layout.computeLayout(this.scale.width, this.scale.height);
      const { w, h } = lay;
      const S = i18n.STRINGS;
      const mw = Math.min(w * 0.92, 680);
      const mh = Math.min(h * 0.90, 540);
      const top = h / 2 - mh / 2;

      if (this.deckListLayer) {
        this.deckListLayer.removeAll(true);
      } else {
        this.modalLayer.removeAll(true);
        const blocker = this.add.rectangle(w / 2, h / 2, w, h, 0x3b1f14, 0.55).setInteractive();
        const panel = uiKit.makePanel(this, w / 2, h / 2, mw, mh, { radius: 28 });
        const title = this.add.text(w / 2 - mw / 2 + 26, top + 28, S.deckModalTitle, {
          fontFamily: 'Fredoka, sans-serif', fontSize: '21px', fontStyle: 'bold', color: '#3B1F14',
        }).setOrigin(0, 0.5);
        const closeBtn = uiKit.makeIconButton(this, w / 2 + mw / 2 - 34, top + 28, 40, '×', {
          onClick: () => this.closeDeckModal(),
        });

        // Search input DOM element (preserves typing focus across filtered redraws)
        const searchW = Math.min(mw - 52, 560);
        const safeVal = String(this.deckSearchQuery || '').replace(/"/g, '&quot;');
        const domHtml = `<input id="bc-deck-search" type="search" value="${safeVal}" placeholder="${S.deckSearchPlaceholder}" style="width:${searchW}px;padding:8px 14px;border-radius:16px;border:3px solid #3B1F14;background:#fff;font-family:Nunito,sans-serif;font-size:15px;font-weight:800;color:#3B1F14;outline:none;box-shadow:0 3px 0 rgba(59,31,20,0.12);" />`;
        this.deckDomInput = this.add.dom(w / 2, top + 72).createFromHTML(domHtml).setDepth(65);
        const inp = this.deckDomInput.node.querySelector('#bc-deck-search');
        if (inp) {
          inp.addEventListener('input', (e) => {
            this.deckSearchQuery = String(e.target.value || '');
            this.deckPage = 0;
            this.renderDeckModal();
          });
        }

        const refreshBtn = uiKit.makeCandyButton(this, w / 2, h / 2 + mh / 2 - 34, Math.min(200, mw - 160), 42, `🔄 ${S.deckRefreshBtn}`, {
          variant: 'mint', fontSize: '15px',
          onClick: () => { this.closeDeckModal(); this.syncFromServer(true); },
        });
        this.deckListLayer = this.add.container(0, 0);
        this.modalLayer.add([blocker, panel, title, closeBtn, this.deckDomInput, this.deckListLayer, refreshBtn]);
      }

      const q = String(this.deckSearchQuery || '').trim().toLowerCase();
      const allDecks = appStore.state.decks || [];
      const filtered = q
        ? allDecks.filter((d) => String(d.title || '').toLowerCase().includes(q) || String(d.description || '').toLowerCase().includes(q))
        : allDecks;

      const listTop = top + 104;
      const listBot = h / 2 + mh / 2 - 64;
      const rowH = h < 480 ? 46 : 52;
      const rowGap = 8;
      const pageSize = Math.max(1, Math.floor((listBot - listTop) / (rowH + rowGap)));
      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      this.deckPage = Math.max(0, Math.min(totalPages - 1, this.deckPage));
      const pageItems = filtered.slice(this.deckPage * pageSize, (this.deckPage + 1) * pageSize);

      const rowW = mw - 48;
      if (pageItems.length === 0) {
        this.deckListLayer.add(this.add.text(w / 2, (listTop + listBot) / 2, 'Tidak ada topik yang cocok.', {
          fontFamily: 'Fredoka, sans-serif', fontSize: '17px', color: '#7A4A35',
        }).setOrigin(0.5));
      } else {
        pageItems.forEach((d, idx) => {
          const cover = orderBuilder.computeDeckCover(d);
          const y = listTop + rowH / 2 + idx * (rowH + rowGap);
          const isCur = d.id === appStore.state.selectedDeckId;
          const row = uiKit.makePanel(this, w / 2, y, rowW, rowH, {
            radius: 16, fill: isCur ? 0xfffbeb : 0xffffff, rim: isCur ? 0xff4f81 : cover.palette.hex, pad: 4,
          });
          const badge = this.add.circle(-rowW / 2 + 26, 0, 16, cover.palette.hex).setStrokeStyle(2.5, 0x3b1f14, 1);
          const ini = this.add.text(-rowW / 2 + 26, 0, cover.initials, {
            fontFamily: 'Fredoka, sans-serif', fontSize: '12px', fontStyle: 'bold', color: '#fff',
          }).setOrigin(0.5);
          const counts = d.counts ? `${d.counts.flashcards || 0} kartu • ${d.counts.multipleChoice || 0} soal` : 'Siap';
          const dTxt = this.add.text(-rowW / 2 + 52, -8, d.title, {
            fontFamily: 'Fredoka, sans-serif', fontSize: '15px', color: '#3B1F14',
            wordWrap: { width: rowW - 80 },
          }).setOrigin(0, 0.5);
          const cTxt = this.add.text(-rowW / 2 + 52, 10, counts, {
            fontFamily: 'Nunito, sans-serif', fontSize: '12px', fontStyle: 'bold', color: '#7A4A35',
          }).setOrigin(0, 0.5);
          row.add([badge, ini, dTxt, cTxt]);
          row.setSize(rowW, rowH).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
            audio.playSfx('sfx_click');
            appStore.state.selectedDeckId = d.id;
            appStore.state.selectedOrderKey = '';
            appStore.state.adaptedDeck = null;
            this.closeDeckModal();
            this.syncFromServer(false);
          });
          this.deckListLayer.add(row);
        });
      }

      if (totalPages > 1) {
        const footY = h / 2 + mh / 2 - 34;
        const prevP = uiKit.makeIconButton(this, w / 2 - mw / 2 + 40, footY, 38, '◀', {
          onClick: () => { this.deckPage = Math.max(0, this.deckPage - 1); this.renderDeckModal(); },
        });
        const nextP = uiKit.makeIconButton(this, w / 2 + mw / 2 - 40, footY, 38, '▶', {
          onClick: () => { this.deckPage = Math.min(totalPages - 1, this.deckPage + 1); this.renderDeckModal(); },
        });
        const pageTxt = this.add.text(w / 2 + mw / 2 - 74, footY, `${this.deckPage + 1}/${totalPages}`, {
          fontFamily: 'Fredoka, sans-serif', fontSize: '13px', color: '#7A4A35',
        }).setOrigin(1, 0.5);
        this.deckListLayer.add([prevP, nextP, pageTxt]);
      }
    }

    closeDeckModal() {
      if (!this.deckModal) return;
      if (root.ChefBC.audio) root.ChefBC.audio.playSfx('sfx_modal_close');
      this.deckDomInput = null;
      this.deckListLayer = null;
      this.modalLayer.removeAll(true);
      this.deckModal = null;
    }
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.HubScene = HubScene;
})(typeof window !== 'undefined' ? window : globalThis);
