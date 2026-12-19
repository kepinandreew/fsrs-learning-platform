(function (root) {
  'use strict';

  class LoginScene extends Phaser.Scene {
    constructor() {
      super({ key: 'LoginScene' });
      this.authMode = 'login';
      this.domPanel = null;
      this.busy = false;
    }

    create() {
      const { sceneFlow, audio } = root.ChefBC;
      sceneFlow.fadeInScene(this);
      this.input.once('pointerdown', () => audio.playBgm('bgm_hub', this));

      this.bgLayer = this.add.container(0, 0).setDepth(0);
      this.floats = [];
      ['cupcake', 'shortcake', 'pancake', 'choco'].forEach((cid, i) => {
        const sp = root.ChefBC.sprites.makeCake(this, 0, 0, cid, { scale: 1 }).setDepth(2).setAlpha(0.92);
        this.floats.push({ sp, phase: i * 1.4 });
      });

      this.chefImg = root.ChefBC.sprites.makeChef(this, 0, 0, { pose: 'wave', scale: 1 }).setDepth(4);
      this.chefImg.setSize(160, 210).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
        audio.playSfx('sfx_pop');
        audio.playVoice('voice_greet_1');
        this.chefImg.setPose('happy');
        root.ChefBC.fx.squashStretch(this, this.chefImg, 1.15, 0.88);
      });

      this.boardContainer = this.add.container(0, 0).setDepth(10);
      this.buildDomForm();
      this.buildConfigTrigger();

      this.layoutScene();
      this.scale.on('resize', this.layoutScene, this);
      this.events.once('shutdown', () => {
        this.scale.off('resize', this.layoutScene, this);
        if (this.domPanel) {
          this.domPanel.destroy();
          this.domPanel = null;
        }
      });
    }

    update(time) {
      if (!this.floats) return;
      this.floats.forEach((f) => {
        f.sp.y = f.baseY + Math.sin(time * 0.002 + f.phase) * 10;
      });
    }

    buildDomForm() {
      const { i18n } = root.ChefBC;
      const S = i18n.STRINGS;
      const html = `
        <div id="bc-login-box" style="width:100%;box-sizing:border-box;font-family:Nunito,sans-serif;color:#3B1F14;">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#FFE8B8;padding:5px;border-radius:16px;border:2.5px solid #3B1F14;margin-bottom:12px;">
            <button type="button" id="bc-tab-login" style="padding:8px;border-radius:12px;border:none;font-family:Fredoka,sans-serif;font-weight:700;font-size:15px;cursor:pointer;background:#FF4F81;color:#fff;">${S.loginTab}</button>
            <button type="button" id="bc-tab-reg" style="padding:8px;border-radius:12px;border:none;font-family:Fredoka,sans-serif;font-weight:700;font-size:15px;cursor:pointer;background:transparent;color:#7A4A35;">${S.registerTab}</button>
          </div>
          <div id="bc-err" style="display:none;margin-bottom:10px;padding:8px 12px;border-radius:12px;background:#FFE4D6;border:2px solid #FF8A5B;font-size:13px;font-weight:800;color:#8B2B0E;"></div>
          <form id="bc-auth-form" style="display:flex;flex-direction:column;gap:9px;">
            <div id="bc-name-wrap" style="display:none;">
              <label id="bc-name-lbl" style="display:block;font-size:12px;font-weight:800;margin-bottom:3px;">${S.nameLabel}</label>
              <input id="bc-in-name" type="text" placeholder="Contoh: Koki Budi" style="width:100%;padding:10px 12px;border-radius:14px;border:2.5px solid #3B1F14;background:#fff;font-size:15px;font-weight:700;outline:none;" />
            </div>
            <div>
              <label style="display:block;font-size:12px;font-weight:800;margin-bottom:3px;">${S.emailLabel}</label>
              <input id="bc-in-email" type="email" required placeholder="nama@sekolah.sch.id" style="width:100%;padding:10px 12px;border-radius:14px;border:2.5px solid #3B1F14;background:#fff;font-size:15px;font-weight:700;outline:none;" />
            </div>
            <div>
              <label id="bc-pass-lbl" style="display:block;font-size:12px;font-weight:800;margin-bottom:3px;">${S.passLabel}</label>
              <div style="display:flex;gap:6px;">
                <input id="bc-in-pass" type="password" required minlength="4" placeholder="Minimal 4 karakter" style="flex:1;padding:10px 12px;border-radius:14px;border:2.5px solid #3B1F14;background:#fff;font-size:15px;font-weight:700;outline:none;" />
                <button type="button" id="bc-peek" style="padding:0 12px;border-radius:14px;border:2.5px solid #3B1F14;background:#FFF4E0;font-weight:800;font-size:13px;cursor:pointer;">${S.showPass}</button>
              </div>
            </div>
            <button type="submit" id="bc-submit" style="margin-top:4px;padding:12px;border-radius:18px;border:3px solid #3B1F14;border-bottom:6px solid #C72E5E;background:#FF4F81;color:#fff;font-family:Fredoka,sans-serif;font-size:19px;font-weight:700;cursor:pointer;">${S.loginBtn}</button>
            <button type="button" id="bc-forgot" style="background:none;border:none;color:#C72E5E;font-size:13px;font-weight:800;cursor:pointer;text-decoration:underline;padding:4px;">${S.forgotLink}</button>
          </form>
        </div>
      `;
      this.domPanel = this.add.dom(0, 0).createFromHTML(html).setDepth(12);
      const node = this.domPanel.node;

      node.querySelector('#bc-tab-login').addEventListener('click', () => this.setMode('login'));
      node.querySelector('#bc-tab-reg').addEventListener('click', () => this.setMode('register'));
      node.querySelector('#bc-forgot').addEventListener('click', () => {
        this.setMode(this.authMode === 'reset' ? 'login' : 'reset');
      });
      node.querySelector('#bc-peek').addEventListener('click', (e) => {
        const inp = node.querySelector('#bc-in-pass');
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        e.currentTarget.textContent = show ? S.hidePass : S.showPass;
      });
      node.querySelector('#bc-auth-form').addEventListener('submit', (e) => this.handleSubmit(e));
    }

    setMode(mode) {
      this.authMode = mode;
      const { STRINGS } = root.ChefBC.i18n;
      if (root.ChefBC.audio) root.ChefBC.audio.playSfx('sfx_click');
      const n = this.domPanel.node;
      const tLogin = n.querySelector('#bc-tab-login');
      const tReg = n.querySelector('#bc-tab-reg');
      const activeCss = 'background:#FF4F81;color:#fff;';
      const idleCss = 'background:transparent;color:#7A4A35;';
      tLogin.style.cssText = tLogin.style.cssText.replace(/background:[^;]+;color:[^;]+;/, mode === 'login' ? activeCss : idleCss);
      tReg.style.cssText = tReg.style.cssText.replace(/background:[^;]+;color:[^;]+;/, mode === 'register' ? activeCss : idleCss);

      const needName = mode === 'register' || mode === 'reset';
      n.querySelector('#bc-name-wrap').style.display = needName ? 'block' : 'none';
      n.querySelector('#bc-in-name').required = needName;
      n.querySelector('#bc-name-lbl').textContent = mode === 'reset' ? STRINGS.resetNameLabel : STRINGS.nameLabel;
      n.querySelector('#bc-pass-lbl').textContent = mode === 'reset' ? STRINGS.newPassLabel : STRINGS.passLabel;
      n.querySelector('#bc-submit').textContent =
        mode === 'login' ? STRINGS.loginBtn : mode === 'register' ? STRINGS.registerBtn : STRINGS.resetBtn;
      n.querySelector('#bc-forgot').textContent = mode === 'reset' ? STRINGS.backLoginLink : STRINGS.forgotLink;
      this.showErr('');
    }

    showErr(msg) {
      const el = this.domPanel && this.domPanel.node.querySelector('#bc-err');
      if (!el) return;
      el.style.display = msg ? 'block' : 'none';
      el.textContent = msg || '';
    }

    async handleSubmit(e) {
      e.preventDefault();
      if (this.busy) return;
      const { api, appStore, sceneFlow, audio, i18n } = root.ChefBC;
      audio.playBgm('bgm_hub', this);
      audio.playSfx('sfx_click');
      this.showErr('');

      const n = this.domPanel.node;
      const name = n.querySelector('#bc-in-name').value.trim();
      const email = n.querySelector('#bc-in-email').value.trim().toLowerCase();
      const password = n.querySelector('#bc-in-pass').value;
      const btn = n.querySelector('#bc-submit');

      this.busy = true;
      btn.disabled = true;
      try {
        let player;
        if (this.authMode === 'register') {
          player = await api.registerPlayer({ name, email, password });
        } else if (this.authMode === 'reset') {
          player = await api.resetPlayerPassword({ email, name, newPassword: password });
        } else {
          player = await api.loginPlayer({ email, password });
        }
        appStore.setUser({
          userId: player.externalUserId || email,
          displayName: player.displayName || name || email,
          email: player.email || email,
        });
        audio.playVoice('voice_greet_1');
        sceneFlow.transitionTo(this, 'HubScene');
      } catch (err) {
        audio.playSfx('sfx_wrong');
        this.showErr(err.message || i18n.STRINGS.loginFriendlyErr);
      } finally {
        this.busy = false;
        if (btn) btn.disabled = false;
      }
    }

    buildConfigTrigger() {
      const { uiKit } = root.ChefBC;
      let holdTimer = null;
      this.cfgBtn = uiKit.makeIconButton(this, 0, 0, 44, '⚙', {
        variant: 'cream',
        onPressStart: () => {
          holdTimer = this.time.delayedCall(1500, () => this.openDevConfigPrompt());
        },
        onPressEnd: () => {
          if (holdTimer) { holdTimer.remove(); holdTimer = null; }
        },
        onClick: () => {
          if (this.input.keyboard && this.input.keyboard.addKey('SHIFT').isDown) {
            this.openDevConfigPrompt();
          }
        },
      }).setDepth(20).setAlpha(0.7);
    }

    openDevConfigPrompt() {
      const { api, uiKit } = root.ChefBC;
      const cfg = api.getConfig();
      const nextUrl = window.prompt('Pengaturan Guru/Dev — API Base URL:', cfg.baseUrl);
      if (nextUrl === null) return;
      const nextKey = window.prompt('Pengaturan Guru/Dev — X-API-Key:', cfg.apiKey);
      if (nextKey === null) return;
      api.saveConfig({ baseUrl: nextUrl, apiKey: nextKey });
      uiKit.showToast(this, 'Pengaturan API tersimpan!', 0x3ddbb2);
    }

    layoutScene() {
      const { layout, uiKit, props, catalog, i18n } = root.ChefBC;
      const lay = layout.computeLayout(this.scale.width, this.scale.height);
      const { w, h } = lay;

      props.mountSceneBackground(this, this.bgLayer, 'hub', w, h, 0xffb3cf, catalog.getThemeById('strawberry'));

      if (this.titleLogo) this.titleLogo.destroy();
      const logoX = lay.isLandscape ? w * 0.28 : w * 0.5;
      const logoY = lay.isLandscape ? h * 0.22 : h * 0.13;
      const aScale = root.ChefBC.atlasScale || 1;
      if (this.textures.exists('cakes') && this.textures.get('cakes').has('game_logo')) {
        this.titleLogo = this.add.image(logoX, logoY, 'cakes', 'game_logo')
          .setScale((lay.isLandscape ? 0.56 : 0.44) * lay.scale * aScale)
          .setDepth(8);
      } else {
        this.titleLogo = this.add.text(logoX, logoY, i18n.STRINGS.appTitle, {
          fontFamily: 'Fredoka, Nunito, sans-serif',
          fontSize: lay.font(lay.isLandscape ? 42 : 34),
          fontStyle: 'bold',
          color: '#FF4F81',
          stroke: '#3B1F14',
          strokeThickness: 7,
          align: 'center',
          wordWrap: { width: lay.isLandscape ? w * 0.44 : w * 0.88 },
        }).setOrigin(0.5).setDepth(8);
      }

      const chefPos = lay.isLandscape
        ? { x: w * 0.28, y: h * 0.64, s: lay.scale * 1.18 * aScale }
        : { x: w * 0.5, y: h * 0.29, s: lay.scale * 0.72 * aScale };
      this.chefImg.setPosition(chefPos.x, chefPos.y).setScale(chefPos.s);

      const fCoords = lay.isLandscape
        ? [[0.09, 0.36], [0.46, 0.34], [0.11, 0.83], [0.45, 0.84]]
        : [[0.14, 0.22], [0.86, 0.22], [0.14, 0.39], [0.86, 0.39]];
      this.floats.forEach((f, idx) => {
        const [rx, ry] = fCoords[idx];
        f.sp.setPosition(w * rx, h * ry).setScale(lay.scale * 0.58 * aScale);
        f.baseY = f.sp.y;
      });

      const panelW = lay.isLandscape ? Math.min(430, w * 0.44) : Math.min(440, w * 0.88);
      const panelH = this.authMode === 'login' ? 335 : 405;
      const px = lay.isLandscape ? w * 0.72 : w * 0.5;
      const py = lay.isLandscape ? h * 0.55 : h * 0.68;

      this.boardContainer.removeAll(true);
      this.boardContainer.setPosition(px, py);
      this.boardContainer.add(uiKit.makePanel(this, 0, 0, panelW, panelH, { radius: 28 }));

      if (this.domPanel) {
        const box = this.domPanel.node;
        box.style.width = `${Math.round(panelW - 48)}px`;
        box.style.boxSizing = 'border-box';
        this.domPanel.updateSize();
        this.domPanel.setOrigin(0.5, 0.5);
        this.domPanel.setPosition(px, py);
      }

      if (this.cfgBtn) {
        const p = lay.anchor('bottom-right', -18, -18);
        this.cfgBtn.setPosition(p.x, p.y);
      }
    }
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.LoginScene = LoginScene;
})(typeof window !== 'undefined' ? window : globalThis);
