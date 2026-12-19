(function (root) {
  'use strict';

  const BTN_STYLES = {
    raspberry: { face: 0xff4f81, lip: 0xc72e5e, text: '#FFFFFF' },
    butter: { face: 0xffc83d, lip: 0xd9961a, text: '#3B1F14' },
    mint: { face: 0x3ddbb2, lip: 0x1fa583, text: '#3B1F14' },
    sky: { face: 0x6ec6ff, lip: 0x2b8cd6, text: '#3B1F14' },
    cream: { face: 0xfff4e0, lip: 0xd9b99b, text: '#3B1F14' },
    disabled: { face: 0xd8cfc4, lip: 0xb5a899, text: '#7A4A35' },
  };

  function makePanel(scene, x, y, w, h, opts) {
    const o = opts || {};
    const r = Math.min(o.radius || 26, Math.min(w, h) / 2);
    const fill = o.fill !== undefined ? o.fill : 0xfff4e0;
    const border = o.border !== undefined ? o.border : 0x3b1f14;
    const rim = o.rim !== undefined ? o.rim : 0xe8c59e;

    const c = scene.add.container(x, y);
    const g = scene.add.graphics();
    // Soft ground shadow
    g.fillStyle(0x3b1f14, 0.16);
    g.fillRoundedRect(-w / 2, -h / 2 + 6, w, h, r);
    // Outer wood/caramel border rim
    g.fillStyle(rim, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, r);
    g.lineStyle(4, border, 1);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, r);
    // Inner cream body
    const pad = o.pad !== undefined ? o.pad : 7;
    if (w > pad * 2 + 10 && h > pad * 2 + 10) {
      g.fillStyle(fill, 1);
      g.fillRoundedRect(-w / 2 + pad, -h / 2 + pad, w - pad * 2, h - pad * 2, Math.max(8, r - 5));
      // Top glossy sheen
      g.fillStyle(0xffffff, 0.45);
      g.fillRoundedRect(-w / 2 + pad + 8, -h / 2 + pad + 4, w - (pad + 8) * 2, Math.min(10, h * 0.12), 5);
    }
    c.add(g);
    c.panelSize = { w, h };
    return c;
  }

  function makeCandyButton(scene, x, y, w, h, label, opts) {
    const o = opts || {};
    const variant = o.disabled ? 'disabled' : (o.variant || 'raspberry');
    const st = BTN_STYLES[variant] || BTN_STYLES.raspberry;
    const lipH = Math.max(5, Math.round(h * 0.1));
    const r = Math.min(o.radius || 22, h / 2);

    const c = scene.add.container(x, y);
    const g = scene.add.graphics();

    function draw(pressed) {
      g.clear();
      const yOff = pressed ? lipH - 2 : 0;
      // Drop shadow
      g.fillStyle(0x3b1f14, 0.18);
      g.fillRoundedRect(-w / 2, -h / 2 + lipH + 3, w, h - lipH, r);
      // 3D bottom lip
      g.fillStyle(st.lip, 1);
      g.fillRoundedRect(-w / 2, -h / 2 + lipH, w, h - lipH, r);
      g.lineStyle(3.5, 0x3b1f14, 1);
      g.strokeRoundedRect(-w / 2, -h / 2 + lipH, w, h - lipH, r);
      // Top face
      g.fillStyle(st.face, 1);
      g.fillRoundedRect(-w / 2, -h / 2 + yOff, w, h - lipH, r);
      g.lineStyle(3.5, 0x3b1f14, 1);
      g.strokeRoundedRect(-w / 2, -h / 2 + yOff, w, h - lipH, r);
      // Glossy highlight strip
      g.fillStyle(0xffffff, 0.36);
      g.fillRoundedRect(-w / 2 + 12, -h / 2 + yOff + 5, w - 24, Math.max(6, (h - lipH) * 0.24), Math.max(4, r * 0.4));
    }

    draw(false);
    c.add(g);

    const txt = scene.add.text(0, -lipH / 2, label || '', {
      fontFamily: 'Fredoka, Nunito, sans-serif',
      fontSize: o.fontSize || `${Math.max(18, Math.round(h * 0.36))}px`,
      fontStyle: 'bold',
      color: st.text,
      align: 'center',
    }).setOrigin(0.5);
    let btnIcon = null;
    if (o.iconFrame && root.ChefBC.props && root.ChefBC.props.hasProp(scene, o.iconFrame)) {
      btnIcon = root.ChefBC.props.makeIcon(scene, 0, -lipH / 2, o.iconFrame, Math.min(h - 16, o.iconSize || 22));
      const gap = 5;
      const totalW = btnIcon.displayWidth + gap + txt.width;
      btnIcon.setPosition(-totalW / 2 + btnIcon.displayWidth / 2, -lipH / 2);
      txt.setOrigin(0, 0.5).setPosition(-totalW / 2 + btnIcon.displayWidth + gap, -lipH / 2);
      c.add([btnIcon, txt]);
    } else {
      c.add(txt);
    }
    c.labelText = txt;

    if (!o.disabled) {
      c.setSize(w, h).setInteractive({ useHandCursor: true });
      c.on('pointerdown', () => {
        draw(true);
        txt.y = lipH / 2 - 2;
        if (btnIcon) btnIcon.y = lipH / 2 - 2;
        c.setScale(0.97);
        if (root.ChefBC.audio) root.ChefBC.audio.playSfx('sfx_click');
      });
      c.on('pointerup', () => {
        draw(false);
        txt.y = -lipH / 2;
        if (btnIcon) btnIcon.y = -lipH / 2;
        c.setScale(1);
        if (typeof o.onClick === 'function') o.onClick();
      });
      c.on('pointerout', () => {
        draw(false);
        txt.y = -lipH / 2;
        if (btnIcon) btnIcon.y = -lipH / 2;
        c.setScale(1);
      });
      if (o.breathe && scene.tweens && !(root.ChefBC.appStore && root.ChefBC.appStore.state.settings.reduceMotion)) {
        scene.tweens.add({
          targets: c,
          scaleX: 1.03,
          scaleY: 1.03,
          duration: 1400,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }

    return c;
  }

  function makeIconButton(scene, x, y, size, iconText, opts) {
    const o = opts || {};
    const r = size / 2;
    const variant = o.variant || 'cream';
    const st = BTN_STYLES[variant] || BTN_STYLES.cream;

    const c = scene.add.container(x, y);
    const g = scene.add.graphics();
    const draw = (pressed) => {
      g.clear();
      const yOff = pressed ? 3 : 0;
      g.fillStyle(0x3b1f14, 0.16);
      g.fillCircle(0, 5, r);
      g.fillStyle(st.lip, 1);
      g.fillCircle(0, 4, r);
      g.lineStyle(3, 0x3b1f14, 1);
      g.strokeCircle(0, 4, r);
      g.fillStyle(st.face, 1);
      g.fillCircle(0, yOff, r);
      g.lineStyle(3, 0x3b1f14, 1);
      g.strokeCircle(0, yOff, r);
      g.fillStyle(0xffffff, 0.4);
      g.fillEllipse(-r * 0.18, yOff - r * 0.35, r * 0.9, r * 0.42);
    };
    draw(false);
    c.add(g);

    let lbl = null;
    let muteSlash = null;
    if (o.iconFrame && root.ChefBC.props && root.ChefBC.props.hasProp(scene, o.iconFrame)) {
      lbl = root.ChefBC.props.makeIcon(scene, 0, 0, o.iconFrame, Math.round(size * 0.56));
      if (o.iconMuted) lbl.setAlpha(0.42);
      c.add(lbl);
      if (o.iconMuted) {
        muteSlash = scene.add.graphics();
        muteSlash.lineStyle(3.5, 0xffffff, 0.95);
        muteSlash.strokeCircle(0, 0, r * 0.52);
        muteSlash.lineBetween(-r * 0.36, -r * 0.36, r * 0.36, r * 0.36);
        muteSlash.lineStyle(2.5, 0xc72e5e, 1);
        muteSlash.strokeCircle(0, 0, r * 0.52);
        muteSlash.lineBetween(-r * 0.36, -r * 0.36, r * 0.36, r * 0.36);
        c.add(muteSlash);
      }
    } else {
      lbl = scene.add.text(0, 0, iconText, {
        fontFamily: 'Fredoka, Nunito, sans-serif',
        fontSize: `${Math.round(size * 0.46)}px`,
        color: st.text,
      }).setOrigin(0.5);
      c.add(lbl);
    }
    c.iconText = lbl;

    c.setSize(size, size).setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => {
      draw(true);
      lbl.y = 3;
      if (muteSlash) muteSlash.y = 3;
      if (root.ChefBC.audio) root.ChefBC.audio.playSfx(o.sfx || 'sfx_click');
      if (typeof o.onPressStart === 'function') o.onPressStart();
    });
    c.on('pointerup', () => {
      draw(false);
      lbl.y = 0;
      if (muteSlash) muteSlash.y = 0;
      if (typeof o.onPressEnd === 'function') o.onPressEnd();
      if (typeof o.onClick === 'function') o.onClick();
    });
    c.on('pointerout', () => {
      draw(false);
      lbl.y = 0;
      if (muteSlash) muteSlash.y = 0;
      if (typeof o.onPressEnd === 'function') o.onPressEnd();
    });
    return c;
  }

  function makeProgressBar(scene, x, y, w, h, pct, fillHex) {
    const c = scene.add.container(x, y);
    const g = scene.add.graphics();
    const r = h / 2;
    const clamped = Math.max(0.06, Math.min(1, Number(pct) || 0));

    g.fillStyle(0x3b1f14, 0.16);
    g.fillRoundedRect(0, 0, w, h, r);
    g.lineStyle(2.5, 0x3b1f14, 1);
    g.strokeRoundedRect(0, 0, w, h, r);

    const fillW = Math.max(h, Math.round((w - 4) * clamped));
    g.fillStyle(fillHex || 0xffc83d, 1);
    g.fillRoundedRect(2, 2, fillW, h - 4, Math.max(4, r - 2));
    g.fillStyle(0xffffff, 0.42);
    g.fillRoundedRect(6, 4, Math.max(8, fillW - 12), Math.max(3, (h - 6) * 0.35), 4);
    c.add(g);
    return c;
  }

  function showToast(scene, message, colorHex) {
    if (!scene || !scene.add) return;
    const w = scene.scale ? scene.scale.width : 800;
    const boxW = Math.min(w * 0.86, 460);
    const c = scene.add.container(w / 2, -40).setDepth(900);
    const g = scene.add.graphics();
    g.fillStyle(colorHex || 0xffc83d, 1);
    g.fillRoundedRect(-boxW / 2, -22, boxW, 44, 22);
    g.lineStyle(3, 0x3b1f14, 1);
    g.strokeRoundedRect(-boxW / 2, -22, boxW, 44, 22);
    c.add(g);
    const txt = scene.add.text(0, 0, message, {
      fontFamily: 'Fredoka, Nunito, sans-serif',
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#3B1F14',
      wordWrap: { width: boxW - 28 },
      align: 'center',
    }).setOrigin(0.5);
    c.add(txt);

    if (root.ChefBC.audio) root.ChefBC.audio.playSfx('sfx_toast');
    scene.tweens.add({
      targets: c,
      y: 44,
      duration: 240,
      ease: 'Back.easeOut',
      onComplete: () => {
        scene.time.delayedCall(1800, () => {
          if (!c.scene) return;
          scene.tweens.add({
            targets: c,
            y: -44,
            alpha: 0,
            duration: 220,
            onComplete: () => c.destroy(),
          });
        });
      },
    });
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.uiKit = {
    BTN_STYLES,
    makePanel,
    makeCandyButton,
    makeIconButton,
    makeProgressBar,
    showToast,
  };
})(typeof window !== 'undefined' ? window : globalThis);
