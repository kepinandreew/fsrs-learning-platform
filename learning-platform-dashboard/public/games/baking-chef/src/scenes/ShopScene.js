(function (root) {
  'use strict';

  class ShopScene extends Phaser.Scene {
    constructor() {
      super({ key: 'ShopScene' });
      this.tab = 'hats'; // 'hats' | 'themes'
      this.previewHatId = null;
      this.busy = false;
    }

    create() {
      const { sceneFlow, audio, appStore } = root.ChefBC;
      sceneFlow.fadeInScene(this);
      audio.playBgm('bgm_hub', this);
      this.previewHatId = appStore.state.accountState.equippedHat || 'none';

      this.bgLayer = this.add.container(0, 0).setDepth(0);
      this.layer = this.add.container(0, 0).setDepth(5);
      this.layoutAndDraw();
      this.scale.on('resize', this.layoutAndDraw, this);
      this.events.once('shutdown', () => this.scale.off('resize', this.layoutAndDraw, this));
    }

    layoutAndDraw() {
      const { layout, catalog, uiKit, props, sprites, appStore, sceneFlow, audio } = root.ChefBC;
      const lay = layout.computeLayout(this.scale.width, this.scale.height);
      const { w, h, isLandscape } = lay;
      const st = appStore.state;
      const acct = st.accountState;
      const theme = catalog.getThemeById(acct.equippedTheme);
      const aScale = root.ChefBC.atlasScale || 1;

      props.mountSceneBackground(this, this.bgLayer, 'hub', w, h, theme.tintHex, theme);
      this.layer.removeAll(true);

      const padX = Math.max(14, lay.safe.left);
      const topY = (isLandscape ? 48 : 42) + 26;

      const backBtn = uiKit.makeIconButton(this, padX + 24, topY, 48, '←', {
        sfx: 'sfx_back',
        onClick: () => sceneFlow.transitionTo(this, 'HubScene'),
      });
      const titlePill = uiKit.makePanel(this, padX + 58 + 104, topY, 208, 44, { radius: 18, pad: 3, fill: 0xfff4e0, rim: 0xe8c59e });
      const title = this.add.text(0, 0, 'Toko Dandanan', {
        fontFamily: 'Fredoka, sans-serif', fontSize: isLandscape ? '22px' : '19px', fontStyle: 'bold', color: '#3B1F14',
      }).setOrigin(0.5);
      titlePill.add(title);

      const coinChip = props.makeIconValueChip(this, w - padX - 58, topY, 116, 44, 'ico_coin', acct.coins, {
        radius: 20, fontSize: '18px', iconSize: 24,
      });
      this.layer.add([backBtn, titlePill, coinChip]);

      // Live Chef Pip Preview Panel
      const prevW = isLandscape ? Math.min(280, w * 0.27) : Math.min(w - padX * 2, 420);
      const prevH = isLandscape ? h - topY - 64 : 148;
      const prevX = isLandscape ? padX + prevW / 2 : w / 2;
      const prevY = isLandscape ? topY + 38 + prevH / 2 : topY + 36 + prevH / 2;

      const prevPanel = uiKit.makePanel(this, prevX, prevY, prevW, prevH, { radius: 26, fill: 0xfffdf9 });
      const chefX = isLandscape ? 0 : -prevW * 0.26;
      const chefY = isLandscape ? -16 : 6;
      const chef = sprites.makeChef(this, chefX, chefY, {
        pose: 'happy',
        hatId: this.previewHatId || acct.equippedHat,
        scale: (isLandscape ? 0.95 : 0.56) * aScale,
      });
      const hatObj = catalog.getHatById(this.previewHatId || acct.equippedHat);
      const prevTxt = this.add.text(
        isLandscape ? 0 : prevW * 0.16,
        isLandscape ? prevH * 0.34 : 0,
        `Pratinjau:\n${hatObj.name}`,
        {
          fontFamily: 'Fredoka, sans-serif', fontSize: isLandscape ? '17px' : '15px', color: '#3B1F14',
          align: 'center', wordWrap: { width: isLandscape ? prevW - 30 : prevW * 0.5 },
        },
      ).setOrigin(0.5);
      prevPanel.add([chef, prevTxt]);
      this.layer.add(prevPanel);

      // Right / Bottom Cabinet Area
      const areaX = isLandscape ? padX + prevW + 18 : padX;
      const areaW = isLandscape ? w - areaX - padX : w - padX * 2;
      const tabY = isLandscape ? topY + 60 : prevY + prevH / 2 + 34;

      const tabW = Math.min(180, Math.floor((areaW - 14) / 2));
      const tabHats = uiKit.makeCandyButton(this, areaX + tabW / 2, tabY, tabW, 46, '👒 Topi & Gaya', {
        variant: this.tab === 'hats' ? 'raspberry' : 'cream',
        fontSize: '16px',
        onClick: () => { this.tab = 'hats'; this.layoutAndDraw(); },
      });
      const tabThemes = uiKit.makeCandyButton(this, areaX + tabW + 14 + tabW / 2, tabY, tabW, 46, '🎨 Tema Toko', {
        variant: this.tab === 'themes' ? 'raspberry' : 'cream',
        fontSize: '16px',
        onClick: () => { this.tab = 'themes'; this.layoutAndDraw(); },
      });
      this.layer.add([tabHats, tabThemes]);

      const list = this.tab === 'hats' ? catalog.SHOP_HATS : catalog.SHOP_THEMES;
      const startY = tabY + 42;
      const availH = h - startY - 18;
      const cols = isLandscape ? 2 : 1;
      const gap = 12;
      const cardW = Math.floor((areaW - gap * (cols - 1)) / cols);
      const rows = Math.ceil(list.length / cols);
      const cardH = Math.min(isLandscape ? 148 : 88, Math.floor((availH - gap * (rows - 1)) / rows));

      list.forEach((item, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = areaX + col * (cardW + gap) + cardW / 2;
        const cy = startY + row * (cardH + gap) + cardH / 2;

        const isHat = this.tab === 'hats';
        const owned = isHat ? acct.ownedHats.includes(item.id) : acct.ownedThemes.includes(item.id);
        const equipped = isHat ? acct.equippedHat === item.id : acct.equippedTheme === item.id;
        const canBuy = acct.coins >= item.price;

        const panel = uiKit.makePanel(this, cx, cy, cardW, cardH, {
          radius: 20,
          fill: equipped ? 0xd1fae5 : 0xffffff,
          rim: equipped ? 0x1fa583 : 0xe8c59e,
          pad: 5,
        });

        if (isHat) {
          const accMap = { 'berry-bow': 'acc_berry_bow', 'star-glasses': 'acc_star_glasses', 'gold-crown': 'acc_gold_crown' };
          const fr = accMap[item.id];
          if (fr && this.textures.exists('chars') && this.textures.get('chars').has(fr)) {
            panel.add(this.add.image(-cardW / 2 + 40, 0, 'chars', fr).setScale(0.32 * aScale));
          } else {
            panel.add(this.add.text(-cardW / 2 + 40, 0, item.badge, { fontSize: '28px' }).setOrigin(0.5));
          }
        } else {
          const sw = this.add.circle(-cardW / 2 + 40, 0, 20, item.awningA).setStrokeStyle(3, 0x3b1f14, 1);
          panel.add(sw);
        }

        const btnW = Math.min(116, cardW * 0.34);
        const txtX = -cardW / 2 + 74;
        const txtW = cardW - 74 - btnW - 18;

        panel.add(this.add.text(txtX, -14, item.name, {
          fontFamily: 'Fredoka, sans-serif', fontSize: '16px', fontStyle: 'bold', color: '#3B1F14',
          wordWrap: { width: txtW },
        }).setOrigin(0, 0.5));
        panel.add(this.add.text(txtX, 14, item.desc, {
          fontFamily: 'Nunito, sans-serif', fontSize: '12px', fontStyle: 'bold', color: '#7A4A35',
          wordWrap: { width: txtW },
        }).setOrigin(0, 0.5));

        const btnLabel = equipped ? '✓ Dipakai' : owned ? 'Pakai' : String(item.price);
        const btnVar = equipped ? 'mint' : owned ? 'sky' : (canBuy ? 'butter' : 'disabled');
        const btnIcon = (!equipped && !owned) ? (canBuy ? 'ico_coin' : 'ico_lock') : null;
        const actBtn = uiKit.makeCandyButton(this, cardW / 2 - btnW / 2 - 12, 0, btnW, 44, btnLabel, {
          variant: btnVar,
          disabled: equipped,
          fontSize: '15px',
          iconFrame: btnIcon,
          iconSize: 20,
          onClick: () => {
            if (!owned && !canBuy) {
              audio.playSfx('sfx_wrong');
              uiKit.showToast(this, 'Koin belum cukup! Ayo masak lebih banyak kue!', 0xffc83d);
              return;
            }
            this.handleBuyOrEquip(isHat ? 'hat' : 'theme', item, panel);
          },
        });
        panel.add(actBtn);

        if (isHat) {
          panel.setSize(cardW - btnW - 20, cardH).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
            this.previewHatId = item.id;
            this.layoutAndDraw();
          });
        }
        this.layer.add(panel);
      });
    }

    async handleBuyOrEquip(kind, item, cardContainer) {
      if (this.busy) return;
      this.busy = true;
      const { appStore, api, progress, scoring, audio, fx, uiKit } = root.ChefBC;
      const st = appStore.state;
      const acct = st.accountState;

      try {
        if (kind === 'hat') {
          if (!acct.ownedHats.includes(item.id)) {
            if (acct.coins < item.price) return;
            acct.coins -= item.price;
            acct.ownedHats.push(item.id);
            audio.playSfx('sfx_buy');
            fx.burstStars(this, cardContainer.x, cardContainer.y, 0xffc83d, 12);
          } else {
            audio.playSfx('sfx_pop');
          }
          acct.equippedHat = item.id;
          this.previewHatId = item.id;
        } else {
          if (!acct.ownedThemes.includes(item.id)) {
            if (acct.coins < item.price) return;
            acct.coins -= item.price;
            acct.ownedThemes.push(item.id);
            audio.playSfx('sfx_buy');
            fx.burstStars(this, cardContainer.x, cardContainer.y, 0xff4f81, 12);
          } else {
            audio.playSfx('sfx_pop');
          }
          acct.equippedTheme = item.id;
        }

        this.layoutAndDraw();
        const rank = scoring.getRankForExp(st.exp);
        if (st.selectedDeckId && st.user.userId) {
          await appStore.saveProgressSafe(api, {
            externalUserId: st.user.userId,
            displayName: st.user.displayName,
            deckId: st.selectedDeckId,
            points: st.points,
            exp: st.exp,
            level: rank.level,
            clientState: progress.buildClientStatePayload(acct, st.deckState),
          });
        }
      } catch {
        uiKit.showToast(this, 'Gagal menyimpan barang baru.', 0xff8a5b);
      } finally {
        this.busy = false;
      }
    }
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.ShopScene = ShopScene;
})(typeof window !== 'undefined' ? window : globalThis);
