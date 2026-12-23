(function (root) {
  'use strict';

  class AlbumScene extends Phaser.Scene {
    constructor() {
      super({ key: 'AlbumScene' });
      this.tab = 'missions'; // 'missions' | 'cakes' | 'customers'
    }

    create(data) {
      const { sceneFlow, audio } = root.ChefBC;
      if (data && data.tab) this.tab = data.tab;
      sceneFlow.fadeInScene(this);
      audio.playBgm('bgm_hub', this);

      this.bgLayer = this.add.container(0, 0).setDepth(0);
      this.layer = this.add.container(0, 0).setDepth(5);
      this.layoutAndDraw();
      this.scale.on('resize', this.layoutAndDraw, this);
      this.events.once('shutdown', () => this.scale.off('resize', this.layoutAndDraw, this));
    }

    layoutAndDraw() {
      const { layout, catalog, customers, missions, uiKit, props, sprites, appStore, sceneFlow } = root.ChefBC;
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
      const coinW = isLandscape ? 108 : 96;
      const titleMaxW = Math.max(120, w - padX * 2 - 80 - coinW - 16);
      const titleStr = isLandscape ? 'Album & Misi Harian' : 'Album & Misi';
      const title = this.add.text(0, 0, titleStr, {
        fontFamily: 'Fredoka, sans-serif', fontSize: isLandscape ? '22px' : '18px', fontStyle: 'bold', color: '#3B1F14',
        wordWrap: { width: titleMaxW - 24 },
      }).setOrigin(0.5);
      const titlePillW = Math.min(titleMaxW, Math.max(140, title.width + 28));
      const titlePill = uiKit.makePanel(this, padX + 58 + titlePillW / 2, topY, titlePillW, 44, { radius: 18, pad: 3, fill: 0xfff4e0, rim: 0xe8c59e });
      titlePill.add(title);
      const coinChip = props.makeIconValueChip(this, w - padX - coinW / 2, topY, coinW, 42, 'ico_coin', acct.coins, {
        radius: 20, fontSize: isLandscape ? '17px' : '15px', iconSize: 22,
      });
      this.layer.add([backBtn, titlePill, coinChip]);

      // Tabs
      const tabY = topY + 58;
      const areaW = Math.min(w - padX * 2, 820);
      const startX = w / 2 - areaW / 2;
      const tW = Math.floor((areaW - 20) / 3);
      const tabs = [
        { id: 'missions', label: '🎯 Misi' },
        { id: 'cakes', label: '🍰 Kue' },
        { id: 'customers', label: '🐾 Pelanggan' },
      ];
      tabs.forEach((t, i) => {
        const b = uiKit.makeCandyButton(this, startX + i * (tW + 10) + tW / 2, tabY, tW, 44, t.label, {
          variant: this.tab === t.id ? 'raspberry' : 'cream',
          fontSize: isLandscape ? '16px' : '14px',
          onClick: () => { this.tab = t.id; this.layoutAndDraw(); },
        });
        this.layer.add(b);
      });

      const bodyY = tabY + 38;
      if (this.tab === 'missions') {
        const streakCount = acct.streak ? acct.streak.count : 0;
        const streakPanel = uiKit.makePanel(this, w / 2, bodyY + 42, areaW, 74, { radius: 22, fill: 0xfffbeb, rim: 0xffc83d });
        const flameIco = props.makeIcon(this, -areaW / 2 + 34, -4, 'ico_flame', 36);
        const txtX = flameIco ? (-areaW / 2 + 60) : (-areaW / 2 + 24);
        if (flameIco) streakPanel.add(flameIco);
        streakPanel.add(this.add.text(txtX, -10, `Streak Harian: ${streakCount} Hari`, {
          fontFamily: 'Fredoka, sans-serif', fontSize: isLandscape ? '20px' : '17px', fontStyle: 'bold', color: '#C72E5E',
        }).setOrigin(0, 0.5));
        streakPanel.add(this.add.text(txtX, 15, 'Main setiap hari untuk bonus koin di hari ke-3, 7, & 14!', {
          fontFamily: 'Nunito, sans-serif', fontSize: '13px', fontStyle: 'bold', color: '#7A4A35',
          wordWrap: { width: areaW - (flameIco ? 84 : 48) },
        }).setOrigin(0, 0.5));
        this.layer.add(streakPanel);

        const today = missions.getLocalDayKey();
        acct.missions = missions.ensureDailyMissions(acct.missions, today);
        const rowStart = bodyY + 136;
        const rowH = Math.min(92, Math.floor((h - rowStart - 20) / 3) - 10);

        acct.missions.list.forEach((m, idx) => {
          const def = missions.getMissionDef(m.id);
          const ry = rowStart + idx * (rowH + 12);
          const done = m.p >= def.target;
          const panel = uiKit.makePanel(this, w / 2, ry, areaW, rowH, {
            radius: 20, fill: m.claimed ? 0xd1fae5 : 0xffffff, rim: done ? 0x3ddbb2 : 0xe8c59e, pad: 5,
          });
          const btnW = 114;
          const infoW = areaW - btnW - 48;
          panel.add(this.add.text(-areaW / 2 + 20, -16, def.title, {
            fontFamily: 'Fredoka, sans-serif', fontSize: isLandscape ? '17px' : '15px', color: '#3B1F14',
            wordWrap: { width: infoW },
          }).setOrigin(0, 0.5));
          panel.add(uiKit.makeProgressBar(this, -areaW / 2 + 20, 8, Math.min(240, infoW - 70), 14, m.p / def.target, 0xffc83d));
          panel.add(this.add.text(-areaW / 2 + 20 + Math.min(240, infoW - 70) + 12, 14, `${m.p}/${def.target}`, {
            fontFamily: 'Nunito, sans-serif', fontSize: '13px', fontStyle: 'bold', color: '#7A4A35',
          }).setOrigin(0, 0.5));

          const claimLbl = m.claimed ? '✓ Diambil' : (done ? `Ambil ${def.rewardCoins}` : String(def.rewardCoins));
          const claimVar = m.claimed ? 'mint' : (done ? 'butter' : 'disabled');
          const cBtn = uiKit.makeCandyButton(this, areaW / 2 - btnW / 2 - 14, 0, btnW, 44, claimLbl, {
            variant: claimVar,
            disabled: m.claimed || !done,
            breathe: done && !m.claimed,
            fontSize: '14px',
            iconFrame: m.claimed ? null : 'ico_coin',
            iconSize: 18,
            onClick: () => this.claimMission(m, def, panel),
          });
          panel.add(cBtn);
          this.layer.add(panel);
        });
      } else if (this.tab === 'cakes') {
        const cakes = catalog.CAKE_DESIGNS;
        const cols = isLandscape ? 3 : 2;
        const rows = Math.ceil(cakes.length / cols);
        const gap = 14;
        const cardW = Math.floor((areaW - gap * (cols - 1)) / cols);
        const availH = h - bodyY - 24;
        const cardH = Math.min(186, Math.floor((availH - gap * (rows - 1)) / rows));

        cakes.forEach((cake, idx) => {
          const c = idx % cols;
          const r = Math.floor(idx / cols);
          const cx = startX + c * (cardW + gap) + cardW / 2;
          const cy = bodyY + 12 + r * (cardH + gap) + cardH / 2;
          const collected = acct.album.cakes.includes(cake.id);
          const panel = uiKit.makePanel(this, cx, cy, cardW, cardH, {
            radius: 22, fill: collected ? 0xfffbeb : 0xf1ece4, rim: collected ? cake.moodHex : 0xd0c4b8, pad: 5,
          });
          const cakeSprite = sprites.makeCake(this, 0, -14, cake.id, { scale: (isLandscape ? 0.56 : 0.44) * aScale });
          if (!collected) {
            cakeSprite.list.forEach((child) => { if (child.setTint) child.setTint(0x6b5b52).setAlpha(0.35); });
          }
          panel.add(cakeSprite);
          panel.add(this.add.text(0, cardH / 2 - 26, collected ? cake.title : '??? (Belum Dimasak)', {
            fontFamily: 'Fredoka, sans-serif', fontSize: '14px', fontStyle: 'bold', color: collected ? '#3B1F14' : '#7A4A35',
            align: 'center', wordWrap: { width: cardW - 20 },
          }).setOrigin(0.5));
          this.layer.add(panel);
        });
      } else {
        const list = customers.CUSTOMER_ORDER;
        const cols = isLandscape ? 3 : 2;
        const rows = Math.ceil(list.length / cols);
        const gap = 12;
        const cardW = Math.floor((areaW - gap * (cols - 1)) / cols);
        const availH = h - bodyY - 24;
        const cardH = Math.min(184, Math.floor((availH - gap * (rows - 1)) / rows));

        list.forEach((cid, idx) => {
          const cust = customers.CUSTOMERS[cid];
          const c = idx % cols;
          const r = Math.floor(idx / cols);
          const cx = startX + c * (cardW + gap) + cardW / 2;
          const cy = bodyY + 10 + r * (cardH + gap) + cardH / 2;
          const unlocked = acct.unlockedCustomers.includes(cid);
          const panel = uiKit.makePanel(this, cx, cy, cardW, cardH, {
            radius: 22, fill: unlocked ? 0xffffff : 0xf1ece4, rim: unlocked ? cust.colorHex : 0xd0c4b8, pad: 5,
          });
          const spr = sprites.makeCustomer(this, 0, -28, cid, unlocked ? 'happy' : 'wait', (isLandscape ? 0.52 : 0.42) * aScale);
          if (!unlocked) spr.bodyImg.setTint(0x6b5b52).setAlpha(0.35);
          panel.add(spr);
          panel.add(this.add.text(0, cardH / 2 - 44, cust.name, {
            fontFamily: 'Fredoka, sans-serif', fontSize: '15px', fontStyle: 'bold', color: '#3B1F14',
          }).setOrigin(0.5));
          panel.add(this.add.text(0, cardH / 2 - 22, unlocked ? '✓ Terbuka' : cust.unlockText, {
            fontFamily: 'Nunito, sans-serif', fontSize: '11px', fontStyle: 'bold', color: unlocked ? '#1FA583' : '#7A4A35',
            align: 'center', wordWrap: { width: cardW - 18 },
          }).setOrigin(0.5));
          this.layer.add(panel);
        });
      }
    }

    async claimMission(entry, def, card) {
      if (entry.claimed || entry.p < def.target) return;
      const { appStore, api, progress, scoring, audio, fx, uiKit } = root.ChefBC;
      const st = appStore.state;
      entry.claimed = true;
      st.accountState.coins += def.rewardCoins;
      st.accountState.flavorBoost = Math.min(100, (st.accountState.flavorBoost || 0) + def.rewardBoost);

      audio.playSfx('sfx_coin');
      fx.burstStars(this, card.x, card.y, 0xffc83d, 14);
      uiKit.showToast(this, `+🪙${def.rewardCoins} Koin & +✨${def.rewardBoost}% Boost!`, 0x3ddbb2);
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
          clientState: progress.buildClientStatePayload(st.accountState, st.deckState),
        });
      }
    }
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.AlbumScene = AlbumScene;
})(typeof window !== 'undefined' ? window : globalThis);
