(function (root) {
  'use strict';

  class ResultScene extends Phaser.Scene {
    constructor() {
      super({ key: 'ResultScene' });
      this.outcome = null;
      this.session = null;
    }

    create(data) {
      const { appStore, recipeSession, scoring, missions, customers, progress, api, sceneFlow, audio } = root.ChefBC;
      sceneFlow.fadeInScene(this);

      this.session = (data && data.session) || null;
      if (!this.session) {
        sceneFlow.transitionTo(this, 'HubScene');
        return;
      }

      this.outcome = recipeSession.finalizeKitchenSession(appStore.state, this.session, {
        scoring, missions, customers, progress,
      });

      if (this.outcome.summary.stars >= 2) audio.playSfx('jingle_result_win');
      else audio.playSfx('jingle_result_try');

      if (this.outcome.leveledUp) {
        this.time.delayedCall(700, () => {
          audio.playSfx('jingle_levelup');
          audio.playVoice('voice_levelup');
        });
      }

      // Simpan progres terbaru ke server (otomatis masuk antrean retry jika gagal)
      if (appStore.state.selectedDeckId && appStore.state.user.userId) {
        appStore.saveProgressSafe(api, {
          externalUserId: appStore.state.user.userId,
          displayName: appStore.state.user.displayName,
          deckId: appStore.state.selectedDeckId,
          points: appStore.state.points,
          exp: appStore.state.exp,
          level: this.outcome.rank.level,
          clientState: this.outcome.payloadClientState,
        });
      }

      this.bgLayer = this.add.container(0, 0).setDepth(0);
      this.layer = this.add.container(0, 0).setDepth(5);
      this.layoutAndDraw();
      this.playStarCelebration();

      this.scale.on('resize', this.layoutAndDraw, this);
      this.events.once('shutdown', () => this.scale.off('resize', this.layoutAndDraw, this));
    }

    playStarCelebration() {
      const { audio, fx } = root.ChefBC;
      if (!this.outcome) return;
      const stars = this.outcome.summary.stars;
      for (let i = 0; i < stars; i++) {
        this.time.delayedCall(260 * (i + 1), () => {
          if (!this.scene || !this.scene.isActive()) return;
          audio.playSfx(`sfx_star_${i + 1}`);
          if (this.starNodes && this.starNodes[i]) {
            fx.squashStretch(this, this.starNodes[i], 1.35, 1.35);
            fx.burstStars(this, this.starNodes[i].x, this.starNodes[i].y, 0xffc83d, 8);
          }
          if (i === stars - 1 && stars >= 2) {
            audio.playSfx('sfx_confetti');
            fx.burstStars(this, this.scale.width / 2, this.scale.height * 0.28, 0xff4f81, 16, 'fx_confetti');
          }
        });
      }
    }

    layoutAndDraw() {
      const { layout, catalog, customers, uiKit, props, sprites, appStore, sceneFlow, audio } = root.ChefBC;
      const lay = layout.computeLayout(this.scale.width, this.scale.height);
      const { w, h, isLandscape } = lay;
      const st = appStore.state;
      const out = this.outcome;
      const sess = this.session;
      if (!out || !sess) return;

      const theme = catalog.getThemeById(st.accountState.equippedTheme);
      const cake = sess.order.cakeDesign;
      const aScale = root.ChefBC.atlasScale || 1;

      props.mountSceneBackground(this, this.bgLayer, 'result', w, h, cake.moodHex, theme);
      this.layer.removeAll(true);

      const boxW = Math.min(w * 0.92, 660);
      const boxH = Math.min(h * 0.88, 560);
      const panel = uiKit.makePanel(this, w / 2, h / 2, boxW, boxH, { radius: 30, fill: 0xfffdf9 });
      this.layer.add(panel);

      const topY = h / 2 - boxH / 2;

      // 3 Stars Row
      this.starNodes = [];
      for (let i = 0; i < 3; i++) {
        const filled = i < out.summary.stars;
        const starTxt = this.add.text(w / 2 + (i - 1) * 58, topY + 48, filled ? '⭐' : '☆', {
          fontSize: '42px', color: filled ? '#FFC83D' : '#D0C4B8',
        }).setOrigin(0.5);
        this.starNodes.push(starTxt);
        this.layer.add(starTxt);
      }

      const moodTitle = out.summary.stars === 3 ? 'Sempurna!' : out.summary.stars === 2 ? 'Lezat Sekali!' : 'Ayo Coba Lagi!';
      this.layer.add(this.add.text(w / 2, topY + 96, `${sess.order.title} — ${moodTitle}`, {
        fontFamily: 'Fredoka, sans-serif', fontSize: isLandscape ? '24px' : '19px', fontStyle: 'bold', color: '#C72E5E',
        align: 'center', wordWrap: { width: boxW - 44 },
      }).setOrigin(0.5));

      const heroY = topY + 188;
      if (out.summary.stars >= 2) {
        const aura = this.add.circle(w / 2 - 74, heroY, isLandscape ? 78 : 60, out.summary.stars === 3 ? 0xffc83d : 0xffb3cf, out.summary.stars === 3 ? 0.34 : 0.22);
        this.layer.add(aura);
        if (out.summary.stars === 3 && !st.settings.reduceMotion) {
          this.tweens.add({ targets: aura, scale: 1.14, alpha: 0.14, duration: 900, yoyo: true, repeat: -1 });
          const spk = props.makeIcon(this, w / 2 - 118, heroY - 48, 'fx_sparkle', 34);
          if (spk) this.layer.add(spk);
        }
      }
      const cakeImg = sprites.makeCake(this, w / 2 - 74, heroY, cake.id, {
        scale: (isLandscape ? 0.72 : 0.56) * aScale,
        tintHex: out.summary.stars === 1 ? 0xded6ce : sess.order.tintHex,
      });
      const chefImg = sprites.makeChef(this, w / 2 + 78, heroY, {
        pose: out.leveledUp || out.summary.stars === 3 ? 'celebrate' : 'happy',
        hatId: st.accountState.equippedHat,
        scale: (isLandscape ? 0.66 : 0.52) * aScale,
      });
      this.layer.add([cakeImg, chefImg]);

      // Stats + Rewards
      const statsY = topY + 286;
      const statsStr = `Ketepatan: ${sess.correct}/${sess.total} (${out.summary.acc}%)  •  Streak Terbaik: x${sess.maxCombo || 1}\n+${out.summary.coins} Koin  •  +${out.summary.exp} EXP  •  Lv.${out.rank.level} ${out.rank.title}`;
      this.layer.add(this.add.text(w / 2, statsY, statsStr, {
        fontFamily: 'Nunito, sans-serif', fontSize: isLandscape ? '16px' : '14px', fontStyle: 'bold', color: '#3B1F14',
        align: 'center', wordWrap: { width: boxW - 48 },
      }).setOrigin(0.5));

      const expBar = uiKit.makeProgressBar(this, w / 2 - Math.min(180, boxW * 0.34), statsY + 34, Math.min(360, boxW * 0.68), 16, out.rank.pct / 100, 0x3ddbb2);
      this.layer.add(expBar);

      // Highlights (Level Up / New Customer / New Album Cake)
      const badges = [];
      if (out.leveledUp) badges.push(`🎉 LEVEL UP! Lv.${out.rank.level} (+🪙${out.levelBonusCoins})`);
      if (out.newlyUnlockedCustomers.length > 0) {
        const names = out.newlyUnlockedCustomers.map((id) => customers.CUSTOMERS[id].name).join(', ');
        badges.push(`🐾 Pelanggan Baru: ${names}!`);
      }
      if (out.isNewCakeInAlbum) badges.push(`📖 Kue baru masuk Album!`);
      if (badges.length > 0) {
        this.layer.add(this.add.text(w / 2, statsY + 72, badges.join('  •  '), {
          fontFamily: 'Fredoka, sans-serif', fontSize: '14px', color: '#1FA583',
          backgroundColor: '#D1FAE5', padding: { x: 10, y: 4 },
          align: 'center', wordWrap: { width: boxW - 40 },
        }).setOrigin(0.5));
      }

      // Action Buttons (adds optional "Ulangi Salah (N)" when there are missed items)
      const missed = Array.isArray(sess.missedItems) ? sess.missedItems : [];
      const hasMissed = missed.length > 0;
      const startRetryMissed = () => {
        audio.playVoice('voice_start_cook');
        const retryOrder = {
          ...sess.order,
          orderKey: `${sess.order.orderKey}_retry`,
          title: `Latihan Ulang (${missed.length} Soal)`,
          items: missed,
          allPool: missed,
          stepCount: missed.length,
          isSpecial: true,
          isRetry: true,
        };
        sceneFlow.transitionTo(this, 'KitchenScene', { retryOrder });
      };

      const botY = h / 2 + boxH / 2 - 42;
      if (isLandscape) {
        if (hasMissed) {
          const retryBtn = uiKit.makeCandyButton(this, w / 2, botY - 54, Math.min(280, boxW - 64), 42, `🔁 Ulangi Soal Salah (${missed.length})`, {
            variant: 'cream', fontSize: '15px', onClick: startRetryMissed,
          });
          this.layer.add(retryBtn);
        }
        const btnW = Math.min(174, Math.floor((boxW - 64) / 3));
        const bAgain = uiKit.makeCandyButton(this, w / 2 - btnW - 12, botY, btnW, 48, '🍰 Masak Lagi', {
          variant: 'raspberry', breathe: true, fontSize: '16px',
          onClick: () => { audio.playVoice('voice_start_cook'); sceneFlow.transitionTo(this, 'KitchenScene'); },
        });
        const bShop = uiKit.makeCandyButton(this, w / 2, botY, btnW, 48, '🛍 Toko', {
          variant: 'butter', fontSize: '16px',
          onClick: () => sceneFlow.transitionTo(this, 'ShopScene'),
        });
        const bHub = uiKit.makeCandyButton(this, w / 2 + btnW + 12, botY, btnW, 48, '🏠 Ke Hub', {
          variant: 'sky', fontSize: '16px',
          onClick: () => sceneFlow.transitionTo(this, 'HubScene'),
        });
        this.layer.add([bAgain, bShop, bHub]);
      } else {
        const fullW = Math.min(280, boxW - 44);
        const halfW = Math.floor((fullW - 12) / 2);
        if (hasMissed) {
          const retryBtn = uiKit.makeCandyButton(this, w / 2, botY - 104, fullW, 42, `🔁 Ulangi Soal Salah (${missed.length})`, {
            variant: 'cream', fontSize: '14px', onClick: startRetryMissed,
          });
          this.layer.add(retryBtn);
        }
        const bAgain = uiKit.makeCandyButton(this, w / 2, botY - 54, fullW, 48, '🍰 Masak Lagi', {
          variant: 'raspberry', breathe: true, fontSize: '17px',
          onClick: () => { audio.playVoice('voice_start_cook'); sceneFlow.transitionTo(this, 'KitchenScene'); },
        });
        const bShop = uiKit.makeCandyButton(this, w / 2 - halfW / 2 - 6, botY, halfW, 44, '🛍 Toko', {
          variant: 'butter', fontSize: '15px',
          onClick: () => sceneFlow.transitionTo(this, 'ShopScene'),
        });
        const bHub = uiKit.makeCandyButton(this, w / 2 + halfW / 2 + 6, botY, halfW, 44, '🏠 Ke Hub', {
          variant: 'sky', fontSize: '15px',
          onClick: () => sceneFlow.transitionTo(this, 'HubScene'),
        });
        this.layer.add([bAgain, bShop, bHub]);
      }
    }
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.ResultScene = ResultScene;
})(typeof window !== 'undefined' ? window : globalThis);
