(function (root) {
  'use strict';

  class SettingsScene extends Phaser.Scene {
    constructor() {
      super({ key: 'SettingsScene' });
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
    }

    layoutAndDraw() {
      const { layout, catalog, uiKit, props, appStore, sceneFlow, api } = root.ChefBC;
      const lay = layout.computeLayout(this.scale.width, this.scale.height);
      const { w, h, isLandscape } = lay;
      const st = appStore.state;
      const s = st.settings;
      const theme = catalog.getThemeById(st.accountState.equippedTheme);

      props.mountSceneBackground(this, this.bgLayer, 'hub', w, h, theme.tintHex, theme);
      this.layer.removeAll(true);

      const padX = Math.max(14, lay.safe.left);
      const topY = (isLandscape ? 24 : 18) + 34;

      const backBtn = uiKit.makeIconButton(this, padX + 24, topY, 48, '←', {
        sfx: 'sfx_back',
        onClick: () => sceneFlow.transitionTo(this, 'HubScene'),
      });
      const title = this.add.text(padX + 62, topY, 'Pengaturan', {
        fontFamily: 'Fredoka, sans-serif', fontSize: '26px', fontStyle: 'bold', color: '#3B1F14',
      }).setOrigin(0, 0.5);
      this.layer.add([backBtn, title]);

      const boxW = Math.min(w - padX * 2, 560);
      const boxH = Math.min(h - topY - 60, 480);
      const boxY = topY + 36 + boxH / 2;
      const panel = uiKit.makePanel(this, w / 2, boxY, boxW, boxH, { radius: 28, fill: 0xfffdf9 });
      this.layer.add(panel);

      const rows = [
        { label: '🎵 Volume Musik', type: 'cycle', val: Math.round(s.musicVol * 100) + '%', next: () => {
          const steps = [0, 0.35, 0.65, 1.0];
          const cur = steps.findIndex((v) => Math.abs(v - s.musicVol) < 0.15);
          appStore.updateSettings({ musicVol: steps[(cur + 1) % steps.length], muted: false });
        }},
        { label: '🔔 Efek Suara', type: 'cycle', val: Math.round(s.sfxVol * 100) + '%', next: () => {
          const steps = [0, 0.5, 0.9, 1.0];
          const cur = steps.findIndex((v) => Math.abs(v - s.sfxVol) < 0.15);
          appStore.updateSettings({ sfxVol: steps[(cur + 1) % steps.length], muted: false });
        }},
        { label: '🗣️ Suara Chef Pip', type: 'toggle', on: s.voiceEnabled, next: () => appStore.updateSettings({ voiceEnabled: !s.voiceEnabled }) },
        { label: '🔊 Baca Soal Otomatis', type: 'toggle', on: s.autoRead, next: () => appStore.updateSettings({ autoRead: !s.autoRead }) },
        { label: '🐢 Kurangi Gerakan', type: 'toggle', on: s.reduceMotion, next: () => appStore.updateSettings({ reduceMotion: !s.reduceMotion }) },
      ];

      const rowH = Math.min(58, Math.floor((boxH - 110) / rows.length) - 8);
      const startY = boxY - boxH / 2 + 44;

      rows.forEach((r, i) => {
        const y = startY + i * (rowH + 10);
        this.layer.add(this.add.text(w / 2 - boxW / 2 + 28, y, r.label, {
          fontFamily: 'Fredoka, sans-serif', fontSize: isLandscape ? '18px' : '16px', color: '#3B1F14',
        }).setOrigin(0, 0.5));

        const lbl = r.type === 'cycle' ? r.val : (r.on ? 'AKTIF' : 'MATI');
        const variant = r.type === 'cycle' ? 'butter' : (r.on ? 'mint' : 'cream');
        const btn = uiKit.makeCandyButton(this, w / 2 + boxW / 2 - 78, y, 108, 42, lbl, {
          variant,
          fontSize: '15px',
          onClick: () => { r.next(); this.layoutAndDraw(); },
        });
        this.layer.add(btn);
      });

      const logoutBtn = uiKit.makeCandyButton(this, w / 2, boxY + boxH / 2 - 44, Math.min(220, boxW - 60), 48, '🚪 Keluar Akun', {
        variant: 'raspberry',
        fontSize: '17px',
        onClick: () => {
          appStore.setUser(null);
          sceneFlow.transitionTo(this, 'LoginScene');
        },
      });
      this.layer.add(logoutBtn);

      // Hidden Dev/Teacher API Config (hold 1.5s)
      let holdTimer = null;
      const devBtn = uiKit.makeIconButton(this, w - padX - 24, h - 28, 38, '🔧', {
        onPressStart: () => {
          holdTimer = this.time.delayedCall(1500, () => {
            const cfg = api.getConfig();
            const nu = window.prompt('API Base URL:', cfg.baseUrl);
            if (nu === null) return;
            const nk = window.prompt('X-API-Key:', cfg.apiKey);
            if (nk === null) return;
            api.saveConfig({ baseUrl: nu, apiKey: nk });
            uiKit.showToast(this, 'Konfigurasi API diperbarui!', 0x3ddbb2);
          });
        },
        onPressEnd: () => { if (holdTimer) { holdTimer.remove(); holdTimer = null; } },
      }).setAlpha(0.55);
      this.layer.add(devBtn);
    }
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.SettingsScene = SettingsScene;
})(typeof window !== 'undefined' ? window : globalThis);
