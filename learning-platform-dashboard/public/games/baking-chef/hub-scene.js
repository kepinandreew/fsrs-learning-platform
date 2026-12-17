(function () {
  const HUB_QUOTES = [
    'Klik kue untuk menerima pesanan!',
    'Isi Flavor Boost di Pantry dulu yuk!',
    'Ayo kumpulkan 3 bintang di tiap resep!',
    'Belanja topi koki lucu di Toko!',
  ];

  function drawPhaserHatOverlay(scene, container, hatId, yTop, scale) {
    if (!hatId || hatId === 'none') return;
    const s = scale || 1;
    if (hatId === 'berry-bow') {
      const g = scene.add.graphics();
      g.fillStyle(0xff5d8f, 1);
      g.lineStyle(2, 0x4a2511, 1);
      g.fillTriangle(0, yTop, -18 * s, yTop - 10 * s, -14 * s, yTop + 8 * s);
      g.strokeTriangle(0, yTop, -18 * s, yTop - 10 * s, -14 * s, yTop + 8 * s);
      g.fillTriangle(0, yTop, 18 * s, yTop - 10 * s, 14 * s, yTop + 8 * s);
      g.strokeTriangle(0, yTop, 18 * s, yTop - 10 * s, 14 * s, yTop + 8 * s);
      g.fillStyle(0xffb703, 1);
      g.fillCircle(0, yTop, 5.5 * s);
      g.strokeCircle(0, yTop, 5.5 * s);
      container.add(g);
    } else if (hatId === 'star-glasses') {
      const starL = scene.add.star(-14 * s, yTop + 28 * s, 5, 4 * s, 9 * s, 0xfde047).setStrokeStyle(2, 0x9a3412);
      const starR = scene.add.star(14 * s, yTop + 28 * s, 5, 4 * s, 9 * s, 0xfde047).setStrokeStyle(2, 0x9a3412);
      const bridge = scene.add.rectangle(0, yTop + 28 * s, 12 * s, 3 * s, 0x9a3412);
      container.add([bridge, starL, starR]);
    } else if (hatId === 'gold-crown') {
      const g = scene.add.graphics();
      g.fillStyle(0xfbbf24, 1);
      g.lineStyle(2.5, 0x78350f, 1);
      const w = 22 * s;
      const h = 16 * s;
      g.beginPath();
      g.moveTo(-w, yTop + 6 * s);
      g.lineTo(-w * 0.7, yTop - h);
      g.lineTo(-w * 0.25, yTop - 4 * s);
      g.lineTo(0, yTop - h * 1.25);
      g.lineTo(w * 0.25, yTop - 4 * s);
      g.lineTo(w * 0.7, yTop - h);
      g.lineTo(w, yTop + 6 * s);
      g.closePath();
      g.fillPath();
      g.strokePath();
      container.add(g);
    }
  }

  class BakeryHubScene extends Phaser.Scene {
    constructor() {
      super({ key: 'BakeryHubScene' });
      this.ready = false;
      this.quoteIdx = 0;
      this.hubState = {
        recipeId: 'cupcake',
        customerId: 'bunny',
        customerName: 'Mimi Kelinci',
        orderQuote: 'Aku mau Vanilla Berry Cupcake yang manis!',
        hatId: 'none',
        themeId: 'strawberry',
        bakedCounts: {},
        recipeStars: {},
      };
      this.lastCustomerId = '';
      this.lastRecipeId = '';
    }

    preload() {
      if (window.ChefSprites) window.ChefSprites.preloadPhaserAssets(this);
    }

    create() {
      this.bgLayer = this.add.container(0, 0).setDepth(0);
      this.tintRect = this.add.rectangle(0, 0, 800, 400, 0xffe4ec, 0.08).setOrigin(0).setDepth(2);
      this.ambientLayer = this.add.container(0, 0).setDepth(4);
      this.showcaseLayer = this.add.container(0, 0).setDepth(7);
      this.customerWrap = this.add.container(0, 0).setDepth(9);
      this.bubbleLayer = this.add.container(0, 0).setDepth(15);
      this.chefWrap = this.add.container(0, 0).setDepth(12);
      this.fxLayer = this.add.container(0, 0).setDepth(20);

      this.chefWrap.setSize(120, 130).setInteractive({ useHandCursor: true });
      this.chefWrap.on('pointerdown', () => this.pokeChef());

      this.customerWrap.setSize(110, 120).setInteractive({ useHandCursor: true });
      this.customerWrap.on('pointerdown', () => this.pokeCustomer());

      this.ready = true;
      this.refreshHub(true);

      this.scale.on('resize', () => {
        if (this.scene && this.scene.isActive()) this.refreshHub(true);
      });

      if (window.onBakeryHubReady) window.onBakeryHubReady(this);
    }

    setHubState(partial) {
      const prevRecipe = this.hubState.recipeId;
      const prevCust = this.hubState.customerId;
      this.hubState = { ...this.hubState, ...partial };
      if (this.ready) {
        const slideIn = prevRecipe !== this.hubState.recipeId || prevCust !== this.hubState.customerId;
        this.refreshHub(false, slideIn);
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

    pokeChef() {
      if (!this.ready) return;
      window.ChefAudio?.SFX?.pop();
      this.tweens.add({
        targets: this.chefWrap,
        y: this.chefBaseY - 18,
        scaleX: 1.08,
        scaleY: 0.94,
        duration: 130,
        yoyo: true,
      });
      for (let i = 0; i < 6; i++) {
        const ang = -Math.PI * 0.85 + (Math.PI * 0.7 * i) / 5;
        const dot = this.add.star(this.chefWrap.x, this.chefWrap.y - 24, 5, 3, 6, i % 2 === 0 ? 0xff5d8f : 0xffb703).setDepth(22);
        this.tweens.add({
          targets: dot,
          x: this.chefWrap.x + Math.cos(ang) * 44,
          y: this.chefWrap.y - 44 + Math.sin(ang) * 28,
          alpha: 0,
          duration: 520,
          onComplete: () => dot.destroy(),
        });
      }
      const msg = HUB_QUOTES[this.quoteIdx++ % HUB_QUOTES.length];
      const tip = this.add.text(this.chefWrap.x, this.chefBaseY - 76, msg, {
        fontFamily: 'Fredoka, Nunito, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#4a2511',
        backgroundColor: '#fef08a',
        padding: { x: 10, y: 5 },
      }).setOrigin(0.5).setDepth(25);
      this.tweens.add({ targets: tip, y: tip.y - 24, alpha: 0, duration: 1150, onComplete: () => tip.destroy() });
    }

    pokeCustomer() {
      if (!this.ready) return;
      window.ChefAudio?.SFX?.click();
      this.tweens.add({
        targets: this.customerWrap,
        y: this.custBaseY - 14,
        duration: 120,
        yoyo: true,
      });
      if (this.bubbleLayer) {
        this.tweens.add({
          targets: this.bubbleLayer,
          scaleX: 1.06,
          scaleY: 1.06,
          duration: 110,
          yoyo: true,
        });
      }
    }

    refreshHub(rebuildBg, slideCustomer) {
      const w = Math.max(300, this.scale.width || 680);
      const h = Math.max(220, this.scale.height || 280);
      const counterY = Math.round(h * 0.72);
      const st = this.hubState;
      const theme = window.ChefCatalog?.getThemeById(st.themeId);

      // Background illustration cover-fit
      this.bgLayer.removeAll(true);
      if (this.textures.exists('bc_bg_bakery')) {
        const bg = this.add.image(w / 2, h / 2, 'bc_bg_bakery');
        const scale = Math.max(w / bg.width, h / bg.height);
        bg.setScale(scale);
        this.bgLayer.add(bg);
      } else {
        const g = this.add.graphics();
        g.fillStyle(0xfff5e9, 1);
        g.fillRect(0, 0, w, h);
        this.bgLayer.add(g);
      }

      // Theme tint overlay
      this.tintRect.setSize(w, h);
      this.tintRect.setFillStyle(theme ? theme.tintHex : 0xffe4ec, st.themeId === 'strawberry' ? 0.04 : 0.16);

      // Ambient sparkles under pendant lights
      if (rebuildBg || this.ambientLayer.length === 0) {
        this.ambientLayer.removeAll(true);
        const lightSpots = [0.28, 0.5, 0.72];
        lightSpots.forEach((rx, idx) => {
          const halo = this.add.circle(w * rx, h * 0.24, 24, 0xfef08a, 0.22);
          this.ambientLayer.add(halo);
          this.tweens.add({
            targets: halo,
            alpha: 0.42,
            scale: 1.18,
            duration: 1300 + idx * 240,
            yoyo: true,
            repeat: -1,
          });
        });
      }

      // Showcase shelf of baked cakes on left counter
      this.showcaseLayer.removeAll(true);
      const recipes = window.ChefCatalog?.RECIPES || [];
      const bakedList = recipes.filter((r) => (st.bakedCounts?.[r.id] || 0) > 0 || (st.recipeStars?.[r.id] || 0) > 0);
      const showItems = bakedList.length > 0 ? bakedList.slice(0, 3) : [recipes[0]].filter(Boolean);
      const trayW = Math.min(132, Math.max(84, Math.round(w * 0.22)));
      const trayX = Math.round(w * 0.14);
      const trayY = counterY + 4;
      const trayG = this.add.graphics();
      trayG.fillStyle(0xffffff, 0.9);
      trayG.lineStyle(2, 0xe8c5b0, 1);
      trayG.fillRoundedRect(trayX - trayW / 2, trayY - 26, trayW, 38, 12);
      trayG.strokeRoundedRect(trayX - trayW / 2, trayY - 26, trayW, 38, 12);
      this.showcaseLayer.add(trayG);

      showItems.forEach((r, idx) => {
        const cx = trayX + (idx - (showItems.length - 1) / 2) * 32;
        const wrap = this.add.container(cx, trayY - 10);
        this.mountVisual(wrap, `bc_cake_img_${r.id}`, `bc_cake_svg_${r.id}`, window.ChefSprites.renderCakeSvg(r.id, 64), 34);
        this.showcaseLayer.add(wrap);
      });

      // Customer on left-center counter
      this.custBaseY = counterY - 24;
      const custX = Math.round(w * 0.34);
      this.customerWrap.removeAll(true);
      this.customerWrap.setPosition(slideCustomer ? custX - 36 : custX, this.custBaseY);
      const custSize = Math.min(118, Math.max(84, Math.round(h * 0.42)));
      this.mountVisual(
        this.customerWrap,
        `bc_cust_img_${st.customerId}`,
        `bc_cust_svg_${st.customerId}`,
        window.ChefSprites.renderCustomerSvg(st.customerId, 120),
        custSize,
      );
      if (slideCustomer) {
        this.customerWrap.setAlpha(0);
        this.tweens.add({ targets: this.customerWrap, x: custX, alpha: 1, duration: 280, ease: 'Back.easeOut' });
      }
      if (this.custTween) this.custTween.remove();
      this.custTween = this.tweens.add({
        targets: this.customerWrap,
        y: this.custBaseY - 4,
        duration: 1150,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      // Order speech bubble above customer
      this.bubbleLayer.removeAll(true);
      const bx = Math.round(w * 0.42);
      const by = Math.max(36, Math.round(h * 0.16));
      const bubbleW = Math.min(240, Math.round(w * 0.42));
      const bgBubble = this.add.graphics();
      bgBubble.fillStyle(0xfffdf9, 0.96);
      bgBubble.lineStyle(2.5, 0xff5d8f, 1);
      bgBubble.fillRoundedRect(-bubbleW / 2, -26, bubbleW, 52, 14);
      bgBubble.strokeRoundedRect(-bubbleW / 2, -26, bubbleW, 52, 14);
      const titleTxt = this.add.text(0, -11, `${st.customerName || 'Pelanggan'} memesan:`, {
        fontFamily: 'Nunito, sans-serif',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#c93664',
      }).setOrigin(0.5);
      const quoteTxt = this.add.text(0, 7, st.orderQuote || '', {
        fontFamily: 'Fredoka, Nunito, sans-serif',
        fontSize: w < 440 ? '11px' : '12px',
        fontStyle: 'bold',
        color: '#4a2511',
        wordWrap: { width: bubbleW - 18 },
        align: 'center',
      }).setOrigin(0.5);
      this.bubbleLayer.setPosition(bx, by);
      this.bubbleLayer.add([bgBubble, titleTxt, quoteTxt]);

      // Chef on right-center behind counter
      this.chefBaseY = counterY - 22;
      this.chefWrap.removeAll(true);
      this.chefWrap.setPosition(Math.round(w * 0.74), this.chefBaseY);
      const chefSize = Math.min(132, Math.max(96, Math.round(h * 0.47)));
      this.mountVisual(
        this.chefWrap,
        'bc_chef_img_happy',
        'bc_chef_svg_happy',
        window.ChefSprites.renderChefSvg('happy', 140),
        chefSize,
      );
      drawPhaserHatOverlay(this, this.chefWrap, st.hatId, -chefSize * 0.36, chefSize / 120);

      if (this.chefTween) this.chefTween.remove();
      this.chefTween = this.tweens.add({
        targets: this.chefWrap,
        y: this.chefBaseY - 5,
        duration: 980,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  window.BakeryHubScene = BakeryHubScene;
  window.drawPhaserHatOverlay = drawPhaserHatOverlay;
})();
