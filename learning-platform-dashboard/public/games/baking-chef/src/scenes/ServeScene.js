(function (root) {
  'use strict';

  class ServeScene extends Phaser.Scene {
    constructor() {
      super({ key: 'ServeScene' });
    }

    create(data) {
      const { layout, catalog, customers, scoring, props, sprites, uiKit, appStore, sceneFlow, audio, fx } = root.ChefBC;
      sceneFlow.fadeInScene(this);

      const session = (data && data.session) || null;
      if (!session) {
        sceneFlow.transitionTo(this, 'HubScene');
        return;
      }

      const w = this.scale.width;
      const h = this.scale.height;
      const lay = layout.computeLayout(w, h);
      const st = appStore.state;
      const theme = catalog.getThemeById(st.accountState.equippedTheme);
      const order = session.order;
      const cake = order.cakeDesign;
      const custObj = customers.CUSTOMERS[order.customerId] || customers.CUSTOMERS.bear;
      const summary = scoring.computeSessionSummary(session.correct, session.total, session.maxCombo, order.baseCoinReward);
      const aScale = root.ChefBC.atlasScale || 1;

      const bgLayer = this.add.container(0, 0).setDepth(0);
      props.mountSceneBackground(this, bgLayer, 'hub', w, h, cake.moodHex, theme);

      const counterY = Math.round(h * (lay.isLandscape ? 0.62 : 0.50));

      const cust = sprites.makeCustomer(
        this,
        lay.isLandscape ? w * 0.68 : w * 0.64,
        counterY - 28,
        order.customerId,
        'wait',
        (lay.isLandscape ? 1.05 : 0.78) * aScale,
      );
      const chef = sprites.makeChef(
        this,
        lay.isLandscape ? w * 0.24 : w * 0.22,
        counterY - 24,
        { pose: 'wave', hatId: st.accountState.equippedHat, scale: (lay.isLandscape ? 0.88 : 0.58) * aScale },
      );

      const plate = props.makePropSprite(this, chef.x + 70, counterY - 6, 'prop_plate', lay.isLandscape ? 0.68 : 0.52);
      const cakeSprite = sprites.makeCake(this, chef.x + 70, counterY - 26, cake.id, {
        scale: (lay.isLandscape ? 0.76 : 0.58) * aScale,
        tintHex: order.tintHex,
      });
      const dome = props.makePropSprite(this, chef.x + 70, counterY - 36, 'prop_dome', lay.isLandscape ? 0.65 : 0.50);

      const quoteBubble = uiKit.makePanel(this, w / 2, h * 0.2, Math.min(w * 0.88, 460), 86, { radius: 22 });
      const quoteTxt = this.add.text(0, 0, `${custObj.name}: "Wah, kueku sudah datang!"`, {
        fontFamily: 'Fredoka, sans-serif', fontSize: lay.font(18), color: '#3B1F14',
        align: 'center', wordWrap: { width: Math.min(w * 0.82, 410) },
      }).setOrigin(0.5);
      quoteBubble.add(quoteTxt);

      // Step 1: Slide plated cake & dome to customer -> Lift dome -> Eat -> React!
      const targetX = cust.x - (lay.isLandscape ? 105 : 58);
      this.tweens.add({
        targets: [plate, cakeSprite, dome],
        x: targetX,
        duration: 600,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          this.tweens.add({ targets: dome, y: dome.y - 70, alpha: 0, duration: 350 });
          cust.setExpression('eat');
          fx.squashStretch(this, cust, 1.1, 0.9);
          this.time.delayedCall(750, () => {
            const expr = summary.stars === 3 ? 'happy' : summary.stars === 2 ? 'ok' : 'try';
            const pool = summary.stars === 3 ? custObj.happyQuotes : summary.stars === 2 ? custObj.okQuotes : custObj.tryQuotes;
            const quote = pool[Math.floor(Math.random() * pool.length)];

            cust.setExpression(expr);
            chef.setPose(summary.stars >= 2 ? 'happy' : 'idle');
            quoteTxt.setText(`${custObj.name}: "${quote}"`);
            if (summary.stars === 3) audio.playVoice('voice_serve_happy');
            audio.playSfx('sfx_coin');
            fx.burstStars(this, cust.x, cust.y - 60, 0xffc83d, 14);
            fx.floatText(this, cust.x, cust.y - 80, `+🪙${summary.coins} Tip!`, '#C72E5E');

            this.time.delayedCall(1250, () => {
              sceneFlow.transitionTo(this, 'ResultScene', { session });
            });
          });
        },
      });
    }
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.ServeScene = ServeScene;
})(typeof window !== 'undefined' ? window : globalThis);
