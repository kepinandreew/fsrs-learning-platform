(function (root) {
  'use strict';

  class BootScene extends Phaser.Scene {
    constructor() {
      super({ key: 'BootScene' });
    }

    preload() {
      const { i18n, uiKit, audio, layout } = root.ChefBC;
      const w = this.scale.width;
      const h = this.scale.height;
      const lay = layout.computeLayout(w, h);

      this.cameras.main.setBackgroundColor('#FFF4E0');

      const title = this.add.text(w / 2, h * 0.34, i18n.STRINGS.appTitle, {
        fontFamily: 'Fredoka, Nunito, sans-serif',
        fontSize: lay.font(40),
        fontStyle: 'bold',
        color: '#3B1F14',
        align: 'center',
        wordWrap: { width: w * 0.85 },
      }).setOrigin(0.5);

      const statusTxt = this.add.text(w / 2, h * 0.48, i18n.STRINGS.bootLoading, {
        fontFamily: 'Nunito, sans-serif',
        fontSize: lay.font(22),
        fontStyle: 'bold',
        color: '#7A4A35',
      }).setOrigin(0.5);

      const barW = Math.min(w * 0.72, 460);
      const barH = 26;
      const barX = w / 2 - barW / 2;
      const barY = h * 0.56;
      const barBg = this.add.graphics();
      barBg.fillStyle(0xffe8b8, 1);
      barBg.fillRoundedRect(barX, barY, barW, barH, 13);
      barBg.lineStyle(3, 0x3b1f14, 1);
      barBg.strokeRoundedRect(barX, barY, barW, barH, 13);

      const barFill = this.add.graphics();
      const tips = i18n.STRINGS.bootTips;
      let tipIdx = 0;
      const tipTxt = this.add.text(w / 2, h * 0.67, tips[0], {
        fontFamily: 'Nunito, sans-serif',
        fontSize: lay.font(18),
        fontStyle: 'bold',
        color: '#C72E5E',
        align: 'center',
        wordWrap: { width: w * 0.8 },
      }).setOrigin(0.5);

      const tipTimer = this.time.addEvent({
        delay: 1800,
        loop: true,
        callback: () => {
          tipIdx = (tipIdx + 1) % tips.length;
          if (tipTxt.scene) tipTxt.setText(tips[tipIdx]);
        },
      });

      this.load.on('progress', (val) => {
        barFill.clear();
        const fw = Math.max(barH, Math.round((barW - 6) * Math.max(0.05, val)));
        barFill.fillStyle(0xff4f81, 1);
        barFill.fillRoundedRect(barX + 3, barY + 3, fw, barH - 6, 10);
      });

      this.load.on('complete', () => {
        tipTimer.remove();
        title.setAlpha(1);
        statusTxt.setAlpha(1);
      });

      this.load.on('loaderror', () => {
        // Non-fatal: continue with available assets, show retry only if critical
      });

      // Load Fase 1b real audio + Fase 1 packed atlases (@2x for retina DPR > 1.35, @1x otherwise)
      audio.queueAudioAssets(this);
      const hiDpi = typeof window !== 'undefined' && (window.devicePixelRatio || 1) > 1.35;
      const suffix = hiDpi ? '@2x' : '';
      this.atlasScale = hiDpi ? 0.5 : 1.0;
      root.ChefBC.atlasScale = this.atlasScale;

      const base = (root.CHEF_ASSET_BASE || './').replace(/\/?$/, '/');
      const vq = root.CHEF_ASSET_VERSION ? `?v=${encodeURIComponent(String(root.CHEF_ASSET_VERSION))}` : '';
      if (!this.textures.exists('chars')) {
        this.load.atlas('chars', `${base}assets/atlas/chars${suffix}.png${vq}`, `${base}assets/atlas/chars${suffix}.json${vq}`);
      }
      if (!this.textures.exists('cakes')) {
        this.load.atlas('cakes', `${base}assets/atlas/cakes${suffix}.png${vq}`, `${base}assets/atlas/cakes${suffix}.json${vq}`);
      }
      if (!this.textures.exists('items')) {
        this.load.atlas('items', `${base}assets/atlas/items${suffix}.png${vq}`, `${base}assets/atlas/items${suffix}.json${vq}`);
      }
      if (!this.textures.exists('props')) {
        this.load.atlas('props', `${base}assets/atlas/props${suffix}.png${vq}`, `${base}assets/atlas/props${suffix}.json${vq}`);
      }
      ['hub', 'kitchen', 'pantry', 'result'].forEach((kind) => {
        ['landscape', 'portrait'].forEach((ori) => {
          const k = `bg_${kind}_${ori}`;
          if (!this.textures.exists(k)) this.load.image(k, `${base}assets/bg/${k}.webp${vq}`);
        });
      });
    }

    create() {
      const { appStore, sceneFlow, audio } = root.ChefBC;
      if (!this.textures.exists('chars') || !this.textures.exists('cakes')) {
        this.buildPlaceholderTextures();
      }
      audio.attach(this.game);

      const hasUser = Boolean(appStore.state.user && appStore.state.user.userId);
      sceneFlow.transitionTo(this, hasUser ? 'HubScene' : 'LoginScene');
    }

    // Tekstur pengganti sementara bertema Candy-Gloss untuk item yang masih menunggu kuota Fase 1
    buildPlaceholderTextures() {
      const { catalog, customers } = root.ChefBC;
      catalog.CAKE_DESIGNS.forEach((cake) => {
        const key = `cake_ph_${cake.id}`;
        if (this.textures.exists(key)) return;
        const g = this.make.graphics({ x: 0, y: 0, add: false });
        // Wrapper / base
        g.fillStyle(0xffe8b8, 1);
        g.fillRoundedRect(24, 66, 80, 44, 14);
        g.lineStyle(5, 0x3b1f14, 1);
        g.strokeRoundedRect(24, 66, 80, 44, 14);
        // Glossy cake dome
        g.fillStyle(cake.moodHex, 1);
        g.fillCircle(64, 56, 36);
        g.lineStyle(5, 0x3b1f14, 1);
        g.strokeCircle(64, 56, 36);
        // Berry/Star topping
        g.fillStyle(0xff4f81, 1);
        g.fillCircle(64, 24, 13);
        g.lineStyle(4, 0x3b1f14, 1);
        g.strokeCircle(64, 24, 13);
        // Specular gloss
        g.fillStyle(0xffffff, 0.55);
        g.fillEllipse(50, 44, 18, 10);
        g.generateTexture(key, 128, 128);
        g.destroy();
      });

      customers.CUSTOMER_ORDER.forEach((cid) => {
        const cust = customers.CUSTOMERS[cid];
        const key = `cust_ph_${cid}`;
        if (this.textures.exists(key)) return;
        const g = this.make.graphics({ x: 0, y: 0, add: false });
        // Ears / crest
        g.fillStyle(cust.colorHex, 1);
        if (cid === 'bunny') {
          g.fillEllipse(44, 26, 20, 42);
          g.fillEllipse(84, 26, 20, 42);
          g.lineStyle(4, 0x3b1f14, 1);
          g.strokeEllipse(44, 26, 20, 42);
          g.strokeEllipse(84, 26, 20, 42);
        } else if (cid === 'cat' || cid === 'fox') {
          g.fillTriangle(30, 50, 42, 16, 56, 42);
          g.fillTriangle(98, 50, 86, 16, 72, 42);
          g.lineStyle(4, 0x3b1f14, 1);
          g.strokeTriangle(30, 50, 42, 16, 56, 42);
          g.strokeTriangle(98, 50, 86, 16, 72, 42);
        } else {
          g.fillCircle(34, 34, 14);
          g.fillCircle(94, 34, 14);
          g.lineStyle(4, 0x3b1f14, 1);
          g.strokeCircle(34, 34, 14);
          g.strokeCircle(94, 34, 14);
        }
        // Chibi head
        g.fillStyle(cust.colorHex, 1);
        g.fillCircle(64, 68, 40);
        g.lineStyle(5, 0x3b1f14, 1);
        g.strokeCircle(64, 68, 40);
        // Eyes + gloss
        g.fillStyle(0x3b1f14, 1);
        g.fillCircle(49, 64, 6);
        g.fillCircle(79, 64, 6);
        g.fillStyle(0xffffff, 1);
        g.fillCircle(47, 62, 2.5);
        g.fillCircle(77, 62, 2.5);
        // Blush + smile
        g.fillStyle(0xff4f81, 0.45);
        g.fillEllipse(39, 76, 14, 8);
        g.fillEllipse(89, 76, 14, 8);
        g.generateTexture(key, 128, 128);
        g.destroy();
      });
    }
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.BootScene = BootScene;
})(typeof window !== 'undefined' ? window : globalThis);
