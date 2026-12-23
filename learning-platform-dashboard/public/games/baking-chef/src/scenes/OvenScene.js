(function (root) {
  'use strict';

  class OvenScene extends Phaser.Scene {
    constructor() {
      super({ key: 'OvenScene' });
      this.session = null;
      this.done = false;
    }

    create(data) {
      const { layout, catalog, props, sprites, appStore, sceneFlow, audio, fx } = root.ChefBC;
      sceneFlow.fadeInScene(this);
      this.session = (data && data.session) || null;
      this.done = false;

      if (!this.session) {
        sceneFlow.transitionTo(this, 'HubScene');
        return;
      }

      const w = this.scale.width;
      const h = this.scale.height;
      const lay = layout.computeLayout(w, h);
      const st = appStore.state;
      const theme = catalog.getThemeById(st.accountState.equippedTheme);
      const cake = this.session.order.cakeDesign;
      const aScale = root.ChefBC.atlasScale || 1;

      const bgLayer = this.add.container(0, 0).setDepth(0);
      props.mountSceneBackground(this, bgLayer, 'kitchen', w, h, cake.moodHex, theme);

      const title = this.add.text(w / 2, h * 0.14, 'Sedang Memanggang...', {
        fontFamily: 'Fredoka, sans-serif', fontSize: lay.font(32), fontStyle: 'bold', color: '#3B1F14',
        stroke: '#FFF4E0', strokeThickness: 5,
      }).setOrigin(0.5);

      const oven = props.makeOven(this, w / 2, h * 0.62, lay.isLandscape ? 1.12 : 0.86);
      const chef = sprites.makeChef(this, lay.isLandscape ? w * 0.22 : w * 0.22, h * 0.66, {
        pose: 'think',
        hatId: st.accountState.equippedHat,
        scale: (lay.isLandscape ? 0.85 : 0.56) * aScale,
      });
      const hourglass = props.makePropSprite(this, lay.isLandscape ? w * 0.78 : w * 0.78, h * 0.64, 'prop_hourglass', lay.isLandscape ? 0.65 : 0.48);

      audio.playSfx('sfx_oven_close');
      audio.playVoice('voice_oven');
      oven.setOvenState('baking');

      const tickEv = this.time.addEvent({
        delay: 520,
        repeat: 3,
        callback: () => {
          audio.playSfx('sfx_oven_tick');
          fx.squashStretch(this, oven, 1.04, 0.96);
          fx.squashStretch(this, hourglass, 1.08, 0.92);
          if (!st.settings.reduceMotion) {
            const puff = props.makePropSprite(this, oven.x + (Math.random() - 0.5) * 60, oven.y - 105, 'fx_steam', 0.55);
            this.tweens.add({ targets: puff, y: puff.y - 70, alpha: 0, scale: puff.scaleX * 1.4, duration: 750, onComplete: () => puff.destroy() });
          }
        },
      });

      const finishBake = () => {
        if (this.done) return;
        this.done = true;
        tickEv.remove();
        audio.playSfx('sfx_oven_ding');
        oven.setOvenState('open');
        title.setText('Ting! Kue Sudah Matang!');
        chef.setPose('celebrate');

        const accPct = this.session.total > 0 ? Math.round((this.session.correct / this.session.total) * 100) : 0;
        const estStars = accPct >= 85 ? 3 : accPct >= 50 ? 2 : 1;
        if (estStars >= 2) {
          const halo = this.add.circle(oven.x, oven.y - 10, lay.isLandscape ? 115 : 88, estStars === 3 ? 0xffc83d : 0xffb3cf, estStars === 3 ? 0.34 : 0.24);
          this.tweens.add({ targets: halo, scale: 1.12, alpha: 0.14, duration: 600, yoyo: true, repeat: -1 });
        }
        const bakedCake = sprites.makeCake(this, oven.x, oven.y + 20, cake.id, {
          scale: 0.2 * aScale,
          tintHex: estStars === 1 ? 0xded6ce : this.session.order.tintHex,
        });
        this.tweens.add({
          targets: bakedCake,
          scale: (lay.isLandscape ? 1.0 : 0.78) * aScale,
          y: oven.y - 10,
          duration: 420,
          ease: 'Back.easeOut',
        });
        fx.burstStars(this, oven.x, oven.y - 10, 0xffc83d, estStars === 3 ? 22 : 12, estStars === 3 ? 'fx_sparkle' : undefined);

        this.time.delayedCall(1100, () => {
          sceneFlow.transitionTo(this, 'ServeScene', { session: this.session });
        });
      };

      const autoTimer = this.time.delayedCall(2500, finishBake);

      // Tap anywhere after 900ms to skip waiting
      this.time.delayedCall(900, () => {
        if (!this.scene || !this.scene.isActive()) return;
        this.input.once('pointerdown', () => {
          autoTimer.remove();
          finishBake();
        });
      });
    }
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.OvenScene = OvenScene;
})(typeof window !== 'undefined' ? window : globalThis);
