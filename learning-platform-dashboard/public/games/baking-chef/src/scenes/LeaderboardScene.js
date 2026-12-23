(function (root) {
  'use strict';

  class LeaderboardScene extends Phaser.Scene {
    constructor() {
      super({ key: 'LeaderboardScene' });
      this.rows = null;
      this.err = '';
    }

    create() {
      const { sceneFlow, audio } = root.ChefBC;
      sceneFlow.fadeInScene(this);
      audio.playBgm('bgm_hub', this);

      this.bgLayer = this.add.container(0, 0).setDepth(0);
      this.layer = this.add.container(0, 0).setDepth(5);
      this.layoutAndDraw();
      this.scale.on('resize', this.layoutAndDraw, this);
      this.events.once('shutdown', () => this.scale.off('resize', this.layoutAndDraw, this));
      this.loadRows();
    }

    async loadRows() {
      const { api, appStore } = root.ChefBC;
      this.rows = null;
      this.err = '';
      try {
        this.rows = await api.fetchLeaderboard(appStore.state.selectedDeckId);
      } catch {
        this.err = 'Belum bisa memuat papan peringkat.';
        this.rows = [];
      }
      if (this.scene && this.scene.isActive()) this.layoutAndDraw();
    }

    layoutAndDraw() {
      const { layout, catalog, uiKit, props, appStore, sceneFlow } = root.ChefBC;
      const lay = layout.computeLayout(this.scale.width, this.scale.height);
      const { w, h, isLandscape } = lay;
      const st = appStore.state;
      const theme = catalog.getThemeById(st.accountState.equippedTheme);

      props.mountSceneBackground(this, this.bgLayer, 'result', w, h, theme.tintHex, theme);
      this.layer.removeAll(true);

      const padX = Math.max(14, lay.safe.left);
      const topY = (isLandscape ? 48 : 42) + 26;

      const backBtn = uiKit.makeIconButton(this, padX + 24, topY, 48, '←', {
        sfx: 'sfx_back',
        onClick: () => sceneFlow.transitionTo(this, 'HubScene'),
      });
      const deckTitle = (st.adaptedDeck && st.adaptedDeck.deck && st.adaptedDeck.deck.title) || 'Topik';
      const maxTitleW = Math.max(140, w - padX * 2 - 80);
      const title = this.add.text(0, 0, `Peringkat • ${deckTitle}`, {
        fontFamily: 'Fredoka, sans-serif', fontSize: isLandscape ? '21px' : '17px', fontStyle: 'bold', color: '#3B1F14',
        wordWrap: { width: maxTitleW - 28 },
      }).setOrigin(0.5);
      const tPillW = Math.min(maxTitleW, Math.max(160, title.width + 28));
      const titlePill = uiKit.makePanel(this, padX + 58 + tPillW / 2, topY, tPillW, 44, { radius: 18, pad: 3, fill: 0xfff4e0, rim: 0xe8c59e });
      titlePill.add(title);
      this.layer.add([backBtn, titlePill]);

      const boxW = Math.min(w - padX * 2, 720);
      const boxH = h - topY - 56;
      const boxY = topY + 34 + boxH / 2;
      const panel = uiKit.makePanel(this, w / 2, boxY, boxW, boxH, { radius: 26, fill: 0xfffdf9 });
      this.layer.add(panel);

      if (this.rows === null) {
        this.layer.add(this.add.text(w / 2, boxY, 'Memuat daftar koki terbaik...', {
          fontFamily: 'Fredoka, sans-serif', fontSize: '20px', color: '#7A4A35',
        }).setOrigin(0.5));
        return;
      }

      if (this.rows.length === 0) {
        this.layer.add(this.add.text(w / 2, boxY, this.err || 'Belum ada koki di papan peringkat.\nAyo jadi yang pertama!', {
          fontFamily: 'Fredoka, sans-serif', fontSize: '20px', color: '#7A4A35', align: 'center', wordWrap: { width: boxW - 60 },
        }).setOrigin(0.5));
        return;
      }

      // Top 3 Podium
      const top3 = this.rows.slice(0, 3);
      const podY = topY + 128;
      const podW = Math.min(180, Math.floor((boxW - 60) / 3));
      const order = top3.length >= 3 ? [1, 0, 2] : top3.map((_, i) => i);
      order.forEach((rankIdx, slotIdx) => {
        const r = top3[rankIdx];
        if (!r) return;
        const px = w / 2 + (slotIdx - (order.length - 1) / 2) * (podW + 10);
        const hOff = rankIdx === 0 ? -12 : 8;
        const medals = ['🥇', '🥈', '🥉'];
        const pCard = uiKit.makePanel(this, px, podY + hOff, podW, 92, {
          radius: 18,
          fill: r.externalUserId === st.user.userId ? 0xffe4ec : 0xfffbeb,
          rim: rankIdx === 0 ? 0xffc83d : 0xe8c59e,
          pad: 4,
        });
        pCard.add(this.add.text(0, -24, `${medals[rankIdx]} #${rankIdx + 1}`, {
          fontFamily: 'Fredoka, sans-serif', fontSize: '18px', color: '#3B1F14',
        }).setOrigin(0.5));
        pCard.add(this.add.text(0, 2, r.displayName || 'Koki', {
          fontFamily: 'Fredoka, sans-serif', fontSize: '14px', color: '#3B1F14',
          wordWrap: { width: podW - 18 }, align: 'center',
        }).setOrigin(0.5));
        pCard.add(this.add.text(0, 24, `${r.points || 0} pts`, {
          fontFamily: 'Nunito, sans-serif', fontSize: '13px', fontStyle: 'bold', color: '#C72E5E',
        }).setOrigin(0.5));
        this.layer.add(pCard);
      });

      // Ranks 4..10
      const rest = this.rows.slice(3, 10);
      const listTop = podY + 76;
      const rowH = Math.min(44, Math.floor((boxY + boxH / 2 - listTop - 16) / Math.max(1, rest.length)) - 6);
      rest.forEach((r, idx) => {
        const y = listTop + idx * (rowH + 6) + rowH / 2;
        const isMe = r.externalUserId === st.user.userId;
        const row = uiKit.makePanel(this, w / 2, y, boxW - 44, rowH, {
          radius: 14, fill: isMe ? 0xffe4ec : 0xffffff, rim: isMe ? 0xff4f81 : 0xf0d6be, pad: 3,
        });
        row.add(this.add.text(-boxW / 2 + 40, 0, `#${idx + 4}  ${r.displayName || 'Koki'}${isMe ? ' (Kamu)' : ''}`, {
          fontFamily: 'Nunito, sans-serif', fontSize: '14px', fontStyle: 'bold', color: '#3B1F14',
        }).setOrigin(0, 0.5));
        row.add(this.add.text(boxW / 2 - 42, 0, `${r.points || 0} pts`, {
          fontFamily: 'Fredoka, sans-serif', fontSize: '15px', color: '#C72E5E',
        }).setOrigin(1, 0.5));
        this.layer.add(row);
      });
    }
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.LeaderboardScene = LeaderboardScene;
})(typeof window !== 'undefined' ? window : globalThis);
