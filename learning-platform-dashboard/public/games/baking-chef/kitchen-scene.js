(function () {
  const TIPS = [
    'Ayo pilih bahan yang tepat!',
    'Aduk terus sampai mengembang!',
    'Pelanggan pasti suka kue buatanmu!',
  ];

  class KitchenScene extends Phaser.Scene {
    constructor() {
      super({ key: 'KitchenScene' });
      this.ready = false;
      this.tipIdx = 0;
      this.kitchenState = {
        mood: 'normal',
        fillRatio: 0,
        recipeTitle: 'Vanilla Berry Cupcake',
        recipeId: 'cupcake',
        completed: false,
        hatId: 'none',
        themeId: 'strawberry',
        combo: 0,
      };
    }

    preload() {
      if (window.ChefSprites) window.ChefSprites.preloadPhaserAssets(this);
    }

    create() {
      this.bgLayer = this.add.container(0, 0).setDepth(0);
      this.tintRect = this.add.rectangle(0, 0, 800, 400, 0xffe4ec, 0.04).setOrigin(0).setDepth(1);
      this.ovenGlowLayer = this.add.container(0, 0).setDepth(3);
      this.steamLayer = this.add.container(0, 0).setDepth(5);
      this.chefWrap = this.add.container(0, 0).setDepth(8);
      this.bowlWrap = this.add.container(0, 0).setDepth(11);
      this.bannerTxt = this.add.text(0, 0, '', {
        fontFamily: 'Fredoka, Nunito, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fffdf9',
        backgroundColor: '#c93664',
        padding: { x: 14, y: 5 },
      }).setOrigin(0.5).setDepth(16);

      this.chefWrap.setSize(124, 130).setInteractive({ useHandCursor: true });
      this.chefWrap.on('pointerdown', () => this.onChefTapped());

      this.ready = true;
      this.refreshKitchen(true);

      this.scale.on('resize', () => {
        if (this.scene && this.scene.isActive()) this.refreshKitchen(true);
      });

      if (window.onKitchenReady) window.onKitchenReady(this);
    }

    onChefTapped() {
      if (!this.ready) return;
      window.ChefAudio?.SFX?.pop();
      this.tweens.add({ targets: this.chefWrap, y: this.chefBaseY - 14, duration: 120, yoyo: true });
      const msg = TIPS[this.tipIdx++ % TIPS.length];
      const tip = this.add.text(this.chefWrap.x, this.chefBaseY - 72, msg, {
        fontFamily: 'Fredoka, Nunito, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#4a2511',
        backgroundColor: '#fef08a',
        padding: { x: 9, y: 4 },
      }).setOrigin(0.5).setDepth(25);
      this.tweens.add({ targets: tip, y: tip.y - 24, alpha: 0, duration: 900, onComplete: () => tip.destroy() });
    }

    setKitchenState(partial) {
      const wasCompleted = this.kitchenState.completed;
      this.kitchenState = { ...this.kitchenState, ...partial };
      if (this.ready) {
        this.refreshKitchen(false);
        if (this.kitchenState.completed && !wasCompleted) {
          window.ChefAudio?.SFX?.victory();
          if (window.ChefKitchenFX) {
            window.ChefKitchenFX.celebrateBake(this, this.scale.width || 640, this.scale.height || 310);
          }
        }
      }
    }

    mountVisual(container, imgKey, fallbackSvgKey, fallbackMarkup, size) {
      if (this.textures.exists(imgKey)) {
        const spr = this.add.image(0, 0, imgKey);
        spr.setDisplaySize(size, size);
        container.add(spr);
      } else if (window.ChefSprites) {
        window.ChefSprites.mountSvgFallback(this, container, fallbackSvgKey, fallbackMarkup, size);
      }
    }

    refreshKitchen(rebuildBg) {
      const w = Math.max(280, this.scale.width || 640);
      const h = Math.max(230, this.scale.height || 310);
      const counterY = Math.round(h * 0.71);
      const st = this.kitchenState;
      const recipe = window.ChefCatalog?.getRecipeById(st.recipeId);
      const theme = window.ChefCatalog?.getThemeById(st.themeId);

      // Background illustration cover-fit
      this.bgLayer.removeAll(true);
      if (this.textures.exists('bc_bg_kitchen')) {
        const bg = this.add.image(w / 2, h / 2, 'bc_bg_kitchen');
        const scale = Math.max(w / bg.width, h / bg.height);
        bg.setScale(scale);
        this.bgLayer.add(bg);
      } else {
        const g = this.add.graphics();
        g.fillStyle(0xfff7ed, 1);
        g.fillRect(0, 0, w, h);
        this.bgLayer.add(g);
      }

      this.tintRect.setSize(w, h);
      this.tintRect.setFillStyle(theme ? theme.tintHex : 0xffe4ec, st.themeId === 'strawberry' ? 0.03 : 0.14);

      if (rebuildBg || this.steamLayer.length === 0) {
        if (window.ChefKitchenFX) {
          window.ChefKitchenFX.buildOvenGlow(this, this.ovenGlowLayer, w, h);
          window.ChefKitchenFX.buildAmbientSteam(this, this.steamLayer, w, h, counterY);
        }
      }

      // Chef at center-left behind marble counter
      this.chefBaseY = counterY - 26;
      const chefX = Math.round(w * 0.41);
      const chefSize = Math.min(136, Math.max(100, Math.round(h * 0.46)));
      this.chefWrap.removeAll(true);
      this.chefWrap.setPosition(chefX, this.chefBaseY);
      this.mountVisual(
        this.chefWrap,
        `bc_chef_img_${st.mood}`,
        `bc_chef_svg_${st.mood}`,
        window.ChefSprites.renderChefSvg(st.mood, 145),
        chefSize,
      );
      if (window.drawPhaserHatOverlay) {
        window.drawPhaserHatOverlay(this, this.chefWrap, st.hatId, -chefSize * 0.36, chefSize / 120);
      }

      if (this.chefTween) this.chefTween.remove();
      this.chefTween = this.tweens.add({
        targets: this.chefWrap,
        y: this.chefBaseY - 4,
        duration: 1020,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      // Mixing bowl / finished glossy cake at center-right on marble counter
      const bowlX = Math.round(w * 0.64);
      const bowlY = counterY + 14;
      this.bowlWrap.removeAll(true);
      this.bowlWrap.setPosition(bowlX, bowlY).setScale(1).setAlpha(1);
      const bowlSize = Math.min(132, Math.max(96, Math.round(h * 0.43)));

      if (st.completed) {
        const halo = this.add.circle(0, 0, bowlSize * 0.48, 0xfef08a, 0.55);
        this.bowlWrap.add(halo);
        this.tweens.add({ targets: halo, scale: 1.15, alpha: 0.3, duration: 750, yoyo: true, repeat: -1 });
        this.mountVisual(
          this.bowlWrap,
          `bc_cake_img_${st.recipeId}`,
          `bc_cake_svg_${st.recipeId}`,
          window.ChefSprites.renderCakeSvg(st.recipeId, 140),
          bowlSize,
        );
      } else {
        const stepBucket = Math.round((st.fillRatio || 0) * 5);
        const bowlKey = `bc_bowl_${st.recipeId}_${stepBucket}`;
        const svg = window.ChefSprites.renderBowlSvg(
          st.fillRatio,
          190,
          recipe?.batterColor,
          recipe?.batterRim,
        );
        window.ChefSprites.mountSvgFallback(this, this.bowlWrap, bowlKey, svg, bowlSize);
      }

      const pct = Math.round((st.fillRatio || 0) * 100);
      this.bannerTxt.setPosition(Math.round(w * 0.5), 22);
      this.bannerTxt.setStyle({ backgroundColor: theme ? theme.bannerBg : '#c93664' });
      this.bannerTxt.setText(
        st.completed
          ? `✨ ${st.recipeTitle} — Matang Sempurna!`
          : `Resep: ${st.recipeTitle} • Adonan ${pct}%`,
      );
    }

    playAddIngredient(wordLabel, onDone) {
      if (!this.ready) {
        if (onDone) onDone();
        return;
      }
      const w = this.scale.width || 640;
      const h = this.scale.height || 310;
      const counterY = Math.round(h * 0.71);
      const startX = Math.round(w * 0.24);
      const startY = Math.round(h * 0.24);
      const targetX = Math.round(w * 0.64);
      const targetY = counterY + 4;
      const recipe = window.ChefCatalog?.getRecipeById(this.kitchenState.recipeId);

      const token = this.add.container(startX, startY).setDepth(23);
      const badgeBg = this.add.circle(0, 0, 18, 0xfef3c7).setStrokeStyle(3, 0xff5d8f);
      const star = this.add.star(0, 0, 5, 5, 10, 0xffb703);
      const lbl = this.add.text(0, -26, `+ ${wordLabel}`, {
        fontFamily: 'Fredoka, Nunito, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#047857',
        stroke: '#ffffff',
        strokeThickness: 5,
      }).setOrigin(0.5);
      token.add([badgeBg, star, lbl]);

      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 460,
        ease: 'Quad.easeIn',
        onUpdate: (tw) => {
          const t = tw.getValue();
          const arc = Math.sin(Math.PI * t) * 58;
          token.setPosition(startX + (targetX - startX) * t, startY + (targetY - startY) * t - arc);
          star.setRotation(t * 4.5);
        },
        onComplete: () => {
          token.destroy();
          window.ChefAudio?.SFX?.plop();
          if (window.ChefKitchenFX) {
            window.ChefKitchenFX.splashBatter(this, targetX, targetY, true, recipe?.batterHex);
          }
          this.tweens.add({
            targets: this.bowlWrap,
            scaleX: 1.15,
            scaleY: 0.88,
            duration: 115,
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
      const counterY = Math.round((this.scale.height || 310) * 0.71);
      const targetX = Math.round(w * 0.64);
      this.cameras.main.shake(140, 0.008);
      if (window.ChefKitchenFX) window.ChefKitchenFX.splashBatter(this, targetX, counterY + 4, false);
      this.tweens.add({ targets: this.bowlWrap, x: targetX + 10, duration: 48, yoyo: true, repeat: 2 });
    }

    playFlavorBoost() {
      if (!this.ready || !window.ChefKitchenFX) return;
      window.ChefKitchenFX.playFlavorBoostFX(this, this.scale.width || 640, this.scale.height || 310);
    }

    playBakeClimax(onDone) {
      if (!this.ready || !window.ChefKitchenFX) {
        if (onDone) onDone();
        return;
      }
      const w = this.scale.width || 640;
      const h = this.scale.height || 310;
      window.ChefKitchenFX.playOvenBakeSequence(this, w, h, this.bowlWrap, () => {
        this.setKitchenState({ mood: 'happy', fillRatio: 1, completed: true });
        if (onDone) onDone();
      });
    }
  }

  window.KitchenScene = KitchenScene;
})();
