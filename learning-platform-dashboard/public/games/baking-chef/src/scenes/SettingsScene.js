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
      const topY = (isLandscape ? 48 : 42) + 26;

      const backBtn = uiKit.makeIconButton(this, padX + 24, topY, 48, '←', {
        sfx: 'sfx_back',
        onClick: () => sceneFlow.transitionTo(this, 'HubScene'),
      });
      const titlePill = uiKit.makePanel(this, padX + 58 + 86, topY, 172, 44, { radius: 18, pad: 3, fill: 0xfff4e0, rim: 0xe8c59e });
      const title = this.add.text(0, 0, 'Pengaturan', {
        fontFamily: 'Fredoka, sans-serif', fontSize: '22px', fontStyle: 'bold', color: '#3B1F14',
      }).setOrigin(0.5).setInteractive();
      // Hidden Dev/Teacher API Config: tahan 1.5 detik pada judul "Pengaturan"
      let holdTimer = null;
      title.on('pointerdown', () => {
        holdTimer = this.time.delayedCall(1500, () => {
          const cfg = api.getConfig();
          const nu = window.prompt('API Base URL:', cfg.baseUrl);
          if (nu === null) return;
          const nk = window.prompt('X-API-Key (Publishable Client Key):', cfg.apiKey);
          if (nk === null) return;
          api.saveConfig({ baseUrl: nu, apiKey: nk });
          uiKit.showToast(this, 'Konfigurasi API diperbarui!', 0x3ddbb2);
        });
      });
      title.on('pointerup', () => { if (holdTimer) { holdTimer.remove(); holdTimer = null; } });
      title.on('pointerout', () => { if (holdTimer) { holdTimer.remove(); holdTimer = null; } });
      titlePill.add(title);
      this.layer.add([backBtn, titlePill]);

      const boxW = Math.min(w - padX * 2, 600);
      const boxH = Math.min(h - topY - 56, 510);
      const boxY = topY + 34 + boxH / 2;
      const panel = uiKit.makePanel(this, w / 2, boxY, boxW, boxH, { radius: 28, fill: 0xfffdf9 });
      this.layer.add(panel);

      const voiceVolVal = s.voiceVol !== undefined ? Number(s.voiceVol) : 0.95;
      const rows = [
        { label: '🎵 Musik (BGM)', type: 'slider', key: 'musicVol', value: s.musicVol, color: 0xff4f81 },
        { label: '🔔 Efek Suara', type: 'slider', key: 'sfxVol', value: s.sfxVol, color: 0xffc83d, testSfx: 'sfx_coin' },
        { label: '🗣️ Suara Pip', type: 'slider', key: 'voiceVol', value: voiceVolVal, color: 0x3ddbb2, testVoice: 'voice_good_1' },
        { label: '🔊 Baca Soal Otomatis', type: 'toggle', on: s.autoRead, next: () => appStore.updateSettings({ autoRead: !s.autoRead }) },
        { label: '🐢 Kurangi Gerakan', type: 'toggle', on: s.reduceMotion, next: () => appStore.updateSettings({ reduceMotion: !s.reduceMotion }) },
      ];

      const rowH = Math.min(62, Math.floor((boxH - 110) / rows.length) - 8);
      const startY = boxY - boxH / 2 + 48;
      this._sliderZones = [];
      if (this._sliderCleanup) {
        this._sliderCleanup.forEach((fn) => fn());
      }
      this._sliderCleanup = [];

      rows.forEach((r, i) => {
        const y = startY + i * (rowH + 10);
        this.layer.add(this.add.text(w / 2 - boxW / 2 + 26, y, r.label, {
          fontFamily: 'Fredoka, sans-serif', fontSize: isLandscape ? '18px' : '15px', color: '#3B1F14',
        }).setOrigin(0, 0.5));

        if (r.type === 'slider') {
          const hasTest = Boolean(r.testSfx || r.testVoice) && isLandscape;
          const testW = hasTest ? 52 : 0;
          const testGap = hasTest ? 10 : 0;
          const trackW = isLandscape ? Math.min(180, boxW * 0.30) : Math.min(128, boxW * 0.32);
          const pctW = 50;
          const trackLeft = w / 2 + boxW / 2 - 24 - testW - testGap - pctW - trackW;
          const trackH = 16;

          const trackGfx = this.add.graphics();
          const knob = this.add.circle(0, y, 13, r.color).setStrokeStyle(3, 0x3b1f14, 1);
          const pctTxt = this.add.text(w / 2 + boxW / 2 - 22 - testW - testGap, y, `${Math.round(r.value * 100)}%`, {
            fontFamily: 'Fredoka, sans-serif', fontSize: isLandscape ? '15px' : '13px', fontStyle: 'bold', color: '#3B1F14',
          }).setOrigin(1, 0.5);

          if (hasTest) {
            const tBtn = uiKit.makeCandyButton(this, w / 2 + boxW / 2 - 22 - testW / 2, y, testW, 34, 'Tes', {
              variant: 'sky', fontSize: '12px', radius: 12,
              onClick: () => {
                if (!root.ChefBC.audio) return;
                if (r.testVoice) root.ChefBC.audio.playVoice(r.testVoice);
                else if (r.testSfx) root.ChefBC.audio.playSfx(r.testSfx);
              },
            });
            this.layer.add(tBtn);
          }

          const drawSlider = (val) => {
            const v = Math.max(0, Math.min(1, Number(val) || 0));
            const fillW = Math.max(0, Math.round(trackW * v));
            trackGfx.clear();
            trackGfx.fillStyle(0xf0e0cd, 1);
            trackGfx.fillRoundedRect(trackLeft, y - trackH / 2, trackW, trackH, trackH / 2);
            trackGfx.lineStyle(2.5, 0x3b1f14, 1);
            trackGfx.strokeRoundedRect(trackLeft, y - trackH / 2, trackW, trackH, trackH / 2);
            if (fillW > 2) {
              trackGfx.fillStyle(r.color, 1);
              trackGfx.fillRoundedRect(trackLeft + 2, y - trackH / 2 + 2, Math.max(trackH - 4, fillW - 4), trackH - 4, (trackH - 4) / 2);
              trackGfx.fillStyle(0xffffff, 0.38);
              trackGfx.fillRoundedRect(trackLeft + 6, y - trackH / 2 + 3, Math.max(4, fillW - 14), 4, 2);
            }
            knob.setPosition(trackLeft + fillW, y);
            pctTxt.setText(`${Math.round(v * 100)}%`);
          };
          drawSlider(r.value);

          const applyVal = (nextVal, playPreview) => {
            const clamped = Math.max(0, Math.min(1, Math.round(nextVal * 100) / 100));
            drawSlider(clamped);
            const patch = { muted: false };
            patch[r.key] = clamped;
            if (r.key === 'voiceVol') patch.voiceEnabled = clamped > 0;
            appStore.updateSettings(patch);
            if (playPreview && root.ChefBC.audio) {
              if (r.key === 'sfxVol') root.ChefBC.audio.playSfx('sfx_pop');
              else if (r.key === 'voiceVol' && clamped > 0) root.ChefBC.audio.playVoice('voice_good_1');
            }
          };

          const hit = this.add.rectangle(trackLeft + trackW / 2, y, trackW + 28, 42, 0x000000, 0)
            .setInteractive({ useHandCursor: true, draggable: false });
          let dragging = false;
          const setFromPointer = (ptr, isEnd) => {
            const ratio = (ptr.x - trackLeft) / trackW;
            applyVal(ratio, isEnd);
          };
          hit.on('pointerdown', (ptr) => {
            dragging = true;
            setFromPointer(ptr, false);
          });
          const onMove = (ptr) => {
            if (!dragging) return;
            setFromPointer(ptr, false);
          };
          const onUp = (ptr) => {
            if (!dragging) return;
            dragging = false;
            setFromPointer(ptr, true);
          };
          this.input.on('pointermove', onMove);
          this.input.on('pointerup', onUp);
          this._sliderCleanup.push(() => {
            this.input.off('pointermove', onMove);
            this.input.off('pointerup', onUp);
          });

          // Mouse scroll wheel support anywhere on the slider row (±5% per notch)
          this._sliderZones.push({
            yMin: y - rowH / 2 - 4,
            yMax: y + rowH / 2 + 4,
            xMin: w / 2 - boxW / 2,
            xMax: w / 2 + boxW / 2,
            step: (deltaY) => {
              const cur = Number(appStore.state.settings[r.key]) || 0;
              applyVal(cur + (deltaY < 0 ? 0.05 : -0.05), r.key === 'sfxVol');
            },
          });

          this.layer.add([trackGfx, knob, pctTxt, hit]);
        } else {
          const lbl = r.on ? 'AKTIF' : 'MATI';
          const variant = r.on ? 'mint' : 'cream';
          const btn = uiKit.makeCandyButton(this, w / 2 + boxW / 2 - 78, y, 108, 42, lbl, {
            variant,
            fontSize: '15px',
            onClick: () => { r.next(); this.layoutAndDraw(); },
          });
          this.layer.add(btn);
        }
      });

      if (!this._wheelBound) {
        this._wheelBound = true;
        this._onWheel = (ptr, _objs, _dx, dy) => {
          if (!this._sliderZones || !dy) return;
          const zone = this._sliderZones.find((z) => ptr.x >= z.xMin && ptr.x <= z.xMax && ptr.y >= z.yMin && ptr.y <= z.yMax);
          if (zone) zone.step(dy);
        };
        this.input.on('wheel', this._onWheel);
        this.events.once('shutdown', () => {
          if (this._sliderCleanup) this._sliderCleanup.forEach((fn) => fn());
          this._sliderCleanup = [];
          if (this._onWheel) this.input.off('wheel', this._onWheel);
          this._wheelBound = false;
        });
      }

      this.layer.add(this.add.text(w / 2, boxY + boxH / 2 - 80, 'Tip: geser atau scroll roda mouse pada slider volume', {
        fontFamily: 'Nunito, sans-serif', fontSize: '12px', fontStyle: 'bold', color: '#8A6352',
      }).setOrigin(0.5));

      const logoutBtn = uiKit.makeCandyButton(this, w / 2, boxY + boxH / 2 - 44, Math.min(220, boxW - 60), 48, '🚪 Keluar Akun', {
        variant: 'raspberry',
        fontSize: '17px',
        onClick: () => {
          appStore.setUser(null);
          sceneFlow.transitionTo(this, 'LoginScene');
        },
      });
      this.layer.add(logoutBtn);
    }
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.SettingsScene = SettingsScene;
})(typeof window !== 'undefined' ? window : globalThis);
