(function () {
  const svgCache = new Map();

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
      this.chefWrap = this.add.container(0, 0).setDepth(6);
      this.counterG = this.add.graphics().setDepth(8);
      this.bowlWrap = this.add.container(0, 0).setDepth(10);
      this.bannerTxt = this.add.text(0, 0, '', {
        fontFamily: 'Nunito, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#78350f',
        backgroundColor: '#fef3c7',
        padding: { x: 10, y: 4 },
      }).setOrigin(0.5).setDepth(12);

      this.ready = true;
      this.refreshKitchen();

      this.scale.on('resize', () => {
        if (this.scene && this.scene.isActive()) this.refreshKitchen();
      });

      if (window.onKitchenReady) window.onKitchenReady(this);
    }

    setKitchenState(partial) {
      this.kitchenState = { ...this.kitchenState, ...partial };
      if (this.ready) this.refreshKitchen();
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
      const h = Math.max(220, this.scale.height || 280);
      const counterY = Math.round(h * 0.64);
      const st = this.kitchenState;

      // Dinding dapur krem hangat & rak sederhana (mengikuti Mockup Gambar 3 Proposal)
      this.bgG.clear();
      this.bgG.fillStyle(0xfef3c7, 1);
      this.bgG.fillRect(0, 0, w, counterY);
      this.bgG.lineStyle(2, 0xfde68a, 1);
      for (let x = 32; x < w; x += 48) {
        this.bgG.lineBetween(x, 0, x, counterY);
      }

      // Rak bumbu kiri & kanan
      this.bgG.fillStyle(0xd97706, 1);
      this.bgG.fillRoundedRect(24, Math.round(h * 0.28), Math.round(w * 0.22), 8, 4);
      this.bgG.fillRoundedRect(Math.round(w * 0.74), Math.round(h * 0.28), Math.round(w * 0.22), 8, 4);

      // Meja dapur kayu & marmer
      this.counterG.clear();
      this.counterG.fillStyle(0xb45309, 1);
      this.counterG.fillRect(0, counterY, w, h - counterY);
      this.counterG.fillStyle(0xffffff, 1);
      this.counterG.fillRect(0, counterY, w, 14);
      this.counterG.lineStyle(2, 0xf59e0b, 1);
      this.counterG.lineBetween(0, counterY + 14, w, counterY + 14);

      // Karakter Koki di belakang meja
      this.chefWrap.removeAll(true);
      this.chefWrap.setPosition(Math.round(w * 0.5), counterY - 34);
      const chefKey = `bc_chef_${st.mood}`;
      this.mountSvg(this.chefWrap, chefKey, window.ChefSprites.renderChefSvg(st.mood, 180), 130);

      // Mangkuk Adonan atau Kue Matang di atas meja
      this.bowlWrap.removeAll(true);
      this.bowlWrap.setPosition(Math.round(w * 0.5), counterY + 26);
      if (st.completed) {
        const cakeKey = `bc_cake_${st.recipeId}`;
        this.mountSvg(this.bowlWrap, cakeKey, window.ChefSprites.renderCakeSvg(st.recipeId, 180), 120);
      } else {
        const stepBucket = Math.round((st.fillRatio || 0) * 5);
        const bowlKey = `bc_bowl_${stepBucket}`;
        this.mountSvg(this.bowlWrap, bowlKey, window.ChefSprites.renderBowlSvg(st.fillRatio, 180), 122);
      }

      this.bannerTxt.setPosition(Math.round(w * 0.5), 22);
      this.bannerTxt.setText(`Resep: ${st.recipeTitle} (${Math.round((st.fillRatio || 0) * 100)}%)`);
    }

    playAddIngredient(wordLabel, onDone) {
      if (!this.ready) {
        if (onDone) onDone();
        return;
      }
      const w = this.scale.width || 640;
      const counterY = Math.round((this.scale.height || 280) * 0.64);
      const drop = this.add.text(w * 0.5, counterY - 50, `+ ${wordLabel}`, {
        fontFamily: 'Nunito, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#15803d',
        stroke: '#ffffff',
        strokeThickness: 4,
      }).setOrigin(0.5).setDepth(20);

      this.tweens.add({
        targets: drop,
        y: counterY + 10,
        alpha: 0,
        duration: 550,
        onComplete: () => {
          drop.destroy();
          this.tweens.add({
            targets: this.bowlWrap,
            scaleX: 1.08,
            scaleY: 0.94,
            duration: 110,
            yoyo: true,
            onComplete: () => {
              if (onDone) onDone();
            },
          });
        },
      });
    }
  }

  window.KitchenScene = KitchenScene;
})();
