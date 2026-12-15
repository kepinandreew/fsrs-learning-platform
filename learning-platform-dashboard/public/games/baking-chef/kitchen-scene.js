(function () {
  const svgCache = new Map();
  const TIPS = ['Ayo pilih bahan yang tepat!', 'Aduk adonan sampai rata!', 'Kue buatanmu pasti lezat!'];

  function loadSvg(key, markup) {
    if (svgCache.has(key)) return svgCache.get(key);
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
    svgCache.set(key, img);
    return img;
  }

  class KitchenScene extends Phaser.Scene {
    constructor() {
      super({ key: 'KitchenScene' });
      this.ready = false;
      this.tipIdx = 0;
      this.kitchenState = {
        mood: 'normal',
        fillRatio: 0,
        recipeTitle: 'Vanilla Cupcake',
        recipeId: 'cupcake',
        completed: false,
      };
    }

    create() {
      this.bgG = this.add.graphics();
      this.steamLayer = this.add.container(0, 0).setDepth(5);
      this.chefWrap = this.add.container(0, 0).setDepth(6);
      this.counterG = this.add.graphics().setDepth(8);
      this.bowlWrap = this.add.container(0, 0).setDepth(10);
      this.bannerTxt = this.add.text(0, 0, '', {
        fontFamily: 'Baloo 2, DM Sans, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#fff7ed',
        backgroundColor: '#9a3412',
        padding: { x: 12, y: 4 },
      }).setOrigin(0.5).setDepth(14);

      this.chefWrap.setSize(120, 120).setInteractive({ useHandCursor: true });
      this.chefWrap.on('pointerdown', () => this.onChefTapped());

      this.ready = true;
      this.refreshKitchen();

      this.scale.on('resize', () => {
        if (this.scene && this.scene.isActive()) this.refreshKitchen();
      });

      if (window.onKitchenReady) window.onKitchenReady(this);
    }

    onChefTapped() {
      if (!this.ready) return;
      window.ChefSprites.SoundFX.pop();
      this.tweens.add({ targets: this.chefWrap, y: this.chefWrap.y - 14, duration: 130, yoyo: true });
      const msg = TIPS[this.tipIdx++ % TIPS.length];
      const tip = this.add.text(this.chefWrap.x, this.chefWrap.y - 62, msg, {
        fontFamily: 'Baloo 2, DM Sans, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#9a3412',
        backgroundColor: '#ffffff',
        padding: { x: 8, y: 3 },
      }).setOrigin(0.5).setDepth(25);
      this.tweens.add({ targets: tip, y: tip.y - 24, alpha: 0, duration: 850, onComplete: () => tip.destroy() });
    }

    setKitchenState(partial) {
      const wasCompleted = this.kitchenState.completed;
      this.kitchenState = { ...this.kitchenState, ...partial };
      if (this.ready) {
        this.refreshKitchen();
        if (this.kitchenState.completed && !wasCompleted) {
          window.ChefSprites.SoundFX.victory?.();
          if (window.ChefKitchenFX) {
            window.ChefKitchenFX.celebrateBake(this, this.scale.width || 640, this.scale.height || 310);
          }
        }
      }
    }

    mountSvg(container, texKey, markup, size) {
      const place = () => {
        if (!this.scene || !container.scene) return;
        const spr = this.add.image(0, 0, texKey);
        spr.setDisplaySize(size, size);
        container.add(spr);
      };
      if (this.textures.exists(texKey)) {
        place();
        return;
      }
      const img = loadSvg(texKey, markup);
      const done = () => {
        if (!this.scene || !this.textures) return;
        if (!this.textures.exists(texKey) && img.naturalWidth > 0) {
          this.textures.addImage(texKey, img);
        }
        if (this.textures.exists(texKey)) place();
      };
      if (img.complete && img.naturalWidth > 0) done();
      else img.addEventListener('load', done, { once: true });
    }

    refreshKitchen() {
      const w = Math.max(280, this.scale.width || 640);
      const h = Math.max(230, this.scale.height || 310);
      const counterY = Math.round(h * 0.65);
      const st = this.kitchenState;

      if (window.ChefKitchenFX) {
        window.ChefKitchenFX.drawKitchenRoom(this.bgG, this.counterG, w, h, counterY);
        window.ChefKitchenFX.buildSteam(this, this.steamLayer, w, counterY);
      }

      const chefBaseY = counterY - 36;
      this.chefWrap.removeAll(true);
      this.chefWrap.setPosition(Math.round(w * 0.5), chefBaseY);
      this.mountSvg(this.chefWrap, `bc_chef_${st.mood}`, window.ChefSprites.renderChefSvg(st.mood, 190), 138);

      if (this.chefTween) this.chefTween.remove();
      this.chefTween = this.tweens.add({
        targets: this.chefWrap,
        y: chefBaseY - 4,
        duration: 1050,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      this.bowlWrap.removeAll(true);
      this.bowlWrap.setPosition(Math.round(w * 0.5), counterY + 26).setScale(1);
      if (st.completed) {
        const halo = this.add.circle(0, 0, 56, 0xfef08a, 0.45);
        this.bowlWrap.add(halo);
        this.mountSvg(this.bowlWrap, `bc_cake_${st.recipeId}`, window.ChefSprites.renderCakeSvg(st.recipeId, 190), 128);
      } else {
        const stepBucket = Math.round((st.fillRatio || 0) * 5);
        this.mountSvg(this.bowlWrap, `bc_bowl_${stepBucket}`, window.ChefSprites.renderBowlSvg(st.fillRatio, 190), 126);
      }

      const pct = Math.round((st.fillRatio || 0) * 100);
      this.bannerTxt.setPosition(Math.round(w * 0.5), 22);
      this.bannerTxt.setText(st.completed ? `${st.recipeTitle} — Matang Sempurna!` : `Resep: ${st.recipeTitle} • Adonan ${pct}%`);
    }

    playAddIngredient(wordLabel, onDone) {
      if (!this.ready) {
        if (onDone) onDone();
        return;
      }
      const w = this.scale.width || 640;
      const h = this.scale.height || 310;
      const counterY = Math.round(h * 0.65);
      const startX = Math.round(w * 0.2);
      const startY = Math.round(h * 0.26);
      const targetX = Math.round(w * 0.5);
      const targetY = counterY + 14;

      const token = this.add.container(startX, startY).setDepth(21);
      const badgeBg = this.add.circle(0, 0, 18, 0xfef3c7).setStrokeStyle(3, 0xd97706);
      const lbl = this.add.text(0, -24, `+ ${wordLabel}`, {
        fontFamily: 'Baloo 2, DM Sans, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#15803d',
        stroke: '#ffffff',
        strokeThickness: 4,
      }).setOrigin(0.5);
      token.add([badgeBg, lbl]);

      // Kurva parabola dari rak bahan masuk ke mangkuk adonan
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 480,
        ease: 'Quad.easeIn',
        onUpdate: (tw) => {
          const t = tw.getValue();
          const arc = Math.sin(Math.PI * t) * 58;
          token.setPosition(startX + (targetX - startX) * t, startY + (targetY - startY) * t - arc);
          badgeBg.setRotation(t * 3.2);
        },
        onComplete: () => {
          token.destroy();
          if (window.ChefKitchenFX) window.ChefKitchenFX.splashBatter(this, targetX, targetY, true);
          this.tweens.add({
            targets: this.bowlWrap,
            scaleX: 1.12,
            scaleY: 0.9,
            duration: 110,
            yoyo: true,
            onComplete: () => {
              if (onDone) onDone();
            },
          });
        },
      });
    }

    playWrongIngredient() {
      if (!this.ready) return;
      const w = this.scale.width || 640;
      const counterY = Math.round((this.scale.height || 310) * 0.65);
      this.cameras.main.shake(150, 0.009);
      if (window.ChefKitchenFX) window.ChefKitchenFX.splashBatter(this, Math.round(w * 0.5), counterY + 10, false);
      this.tweens.add({ targets: this.bowlWrap, x: Math.round(w * 0.5) + 10, duration: 48, yoyo: true, repeat: 2 });
    }
  }

  window.KitchenScene = KitchenScene;
})();
