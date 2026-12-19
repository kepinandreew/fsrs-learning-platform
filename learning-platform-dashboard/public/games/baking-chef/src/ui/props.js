(function (root) {
  'use strict';

  function hasProp(scene, frame) {
    return Boolean(scene && scene.textures && scene.textures.exists('props') && scene.textures.get('props').has(frame));
  }

  // Latar belakang WebP beresolusi penuh (Landscape + Portrait) + mood tint + kanopi tema + parallax ringan
  function mountSceneBackground(scene, container, bgKind, w, h, moodHex, theme) {
    container.removeAll(true);
    const isLandscape = w / h >= 1.2;
    const key = `bg_${bgKind || 'hub'}_${isLandscape ? 'landscape' : 'portrait'}`;

    if (scene.textures.exists(key)) {
      const bg = scene.add.image(w / 2, h / 2, key);
      const scale = Math.max(w / bg.width, h / bg.height) * 1.03; // +3% ruang untuk parallax
      bg.setScale(scale);
      container.add(bg);

      // Subtle pointer parallax (dimatikan jika Reduce Motion)
      const reduce = Boolean(root.ChefBC.appStore && root.ChefBC.appStore.state.settings.reduceMotion);
      if (!reduce && scene.input && !scene._parallaxBound) {
        scene._parallaxBound = true;
        scene.input.on('pointermove', (ptr) => {
          if (!scene._activeParallaxBg || !scene._activeParallaxBg.scene) return;
          const nx = (ptr.x / (scene.scale.width || 1) - 0.5) * 12;
          const ny = (ptr.y / (scene.scale.height || 1) - 0.5) * 8;
          scene._activeParallaxBg.setPosition(scene.scale.width / 2 - nx, scene.scale.height / 2 - ny);
        });
      }
      scene._activeParallaxBg = bg;
    } else {
      const g = scene.add.graphics();
      g.fillStyle(0xfff4e0, 1);
      g.fillRect(0, 0, w, h);
      container.add(g);
    }

    // Mood tint lembut per desain kue agar tiap pesanan punya suasana berbeda
    if (moodHex) {
      container.add(scene.add.rectangle(0, 0, w, h, moodHex, 0.12).setOrigin(0));
    }

    // Kanopi tema toko di bagian atas
    if (theme) {
      const g = scene.add.graphics();
      const canopyH = isLandscape ? 24 : 18;
      const stripeW = Math.max(32, Math.round(w / 14));
      for (let x = 0, i = 0; x < w; x += stripeW, i++) {
        g.fillStyle(i % 2 === 0 ? theme.awningA : theme.awningB, 1);
        g.fillRect(x, 0, stripeW + 1, canopyH);
        g.fillCircle(x + stripeW / 2, canopyH, stripeW / 2);
      }
      container.add(g);
    }
  }

  function paintSceneBackdrop(gfx, w, h, moodHex, theme) {
    gfx.clear();
    gfx.fillStyle(0xfff4e0, 1);
    gfx.fillRect(0, 0, w, h);
    gfx.fillStyle(moodHex || 0xffb3cf, 0.22);
    gfx.fillCircle(w * 0.5, h * 0.42, Math.max(w, h) * 0.58);
    if (theme) {
      const canopyH = w / h >= 1.2 ? 24 : 18;
      const stripeW = Math.max(32, Math.round(w / 14));
      for (let x = 0, i = 0; x < w; x += stripeW, i++) {
        gfx.fillStyle(i % 2 === 0 ? theme.awningA : theme.awningB, 1);
        gfx.fillRect(x, 0, stripeW + 1, canopyH);
        gfx.fillCircle(x + stripeW / 2, canopyH, stripeW / 2);
      }
    }
  }

  function makeIngredientJar(scene, x, y, w, h, opts) {
    const o = opts || {};
    const shape = o.shape || 'star';
    const lidFrame = `lid_${shape}`;
    const aScale = root.ChefBC.atlasScale || 1;
    const c = scene.add.container(x, y);
    const g = scene.add.graphics();

    const drawJar = (state) => {
      g.clear();
      const fill = state === 'correct' ? 0xd1fae5 : state === 'wrong' ? 0xffe4d6 : state === 'eliminated' ? 0xe5e7eb : 0xfffdf9;
      const border = state === 'correct' ? 0x1fa583 : state === 'wrong' ? 0xff8a5b : 0x3b1f14;

      g.fillStyle(0x3b1f14, 0.16);
      g.fillRoundedRect(-w / 2, -h / 2 + 5, w, h, 18);
      g.fillStyle(fill, 0.96);
      g.fillRoundedRect(-w / 2, -h / 2, w, h, 18);
      g.lineStyle(3.5, border, 1);
      g.strokeRoundedRect(-w / 2, -h / 2, w, h, 18);
      // Inner paper label highlight
      g.fillStyle(0xffffff, 0.55);
      g.fillRoundedRect(-w / 2 + 8, -h / 2 + 5, w - 16, 8, 4);
    };

    drawJar('idle');
    c.add(g);

    // Pasang ikon toples + tutup permen asli dari atlas 'props'
    if (hasProp(scene, 'jar_body') && hasProp(scene, lidFrame)) {
      const jarGroupX = o.listMode ? (-w / 2 + 30) : (-w / 2 + 28);
      const jarGroupY = o.listMode ? 2 : (-h / 2 + 24);
      const jarSpr = scene.add.image(jarGroupX, jarGroupY, 'props', 'jar_body').setScale(0.20 * aScale);
      const lidSpr = scene.add.image(jarGroupX, jarGroupY - 12, 'props', lidFrame).setScale(0.18 * aScale);
      c.add([jarSpr, lidSpr]);
    }

    const textX = o.listMode ? -w / 2 + 60 : 12;
    const textY = 0;
    const wrapW = o.listMode ? w - 82 : w - 58;
    const txt = scene.add.text(textX, textY, o.label || '', {
      fontFamily: 'Nunito, sans-serif',
      fontSize: o.fontSize || '17px',
      fontStyle: 'bold',
      color: '#3B1F14',
      align: o.listMode ? 'left' : 'center',
      wordWrap: { width: wrapW },
    }).setOrigin(o.listMode ? 0 : 0.5, 0.5);
    c.add(txt);

    c.setStateVisual = drawJar;
    c.labelTxt = txt;
    return c;
  }

  function makeMixingBowl(scene, x, y, scale, batterHex) {
    const aScale = root.ChefBC.atlasScale || 1;
    const c = scene.add.container(x, y).setScale(scale || 1);
    const shadow = scene.add.ellipse(0, 44, 150, 26, 0x3b1f14, 0.18);
    c.add(shadow);

    const batterGfx = scene.add.graphics();
    let ratio = 0;
    let color = batterHex || 0xfde68a;

    if (hasProp(scene, 'prop_bowl')) {
      const bowlSpr = scene.add.image(0, 8, 'props', 'prop_bowl').setScale(0.92 * aScale);
      const whiskSpr = hasProp(scene, 'prop_whisk')
        ? scene.add.image(34, -38, 'props', 'prop_whisk').setScale(0.55 * aScale).setAngle(14)
        : scene.add.rectangle(0, 0, 1, 1, 0, 0);
      c.add([bowlSpr, batterGfx, whiskSpr]);
      c.whisk = whiskSpr;
    } else {
      c.add(batterGfx);
    }

    const redraw = (fillRatio, nextColor) => {
      if (fillRatio !== undefined) ratio = Math.max(0, Math.min(1, fillRatio));
      if (nextColor !== undefined) color = nextColor;
      batterGfx.clear();
      if (ratio > 0) {
        const bw = 96 + ratio * 30;
        const bh = 18 + ratio * 16;
        const by = -18 - ratio * 6;
        batterGfx.fillStyle(color, 0.95);
        batterGfx.fillEllipse(0, by, bw, bh);
        batterGfx.lineStyle(2.5, 0x3b1f14, 0.55);
        batterGfx.strokeEllipse(0, by, bw, bh);
        batterGfx.fillStyle(0xffffff, 0.45);
        batterGfx.fillEllipse(-bw * 0.16, by - 3, bw * 0.34, bh * 0.28);
      }
    };

    redraw(0, color);
    c.setFill = (r, col) => redraw(r, col);
    return c;
  }

  function makeOven(scene, x, y, scale) {
    const aScale = root.ChefBC.atlasScale || 1;
    const c = scene.add.container(x, y).setScale(scale || 1);
    const shadow = scene.add.ellipse(0, 102, 230, 34, 0x3b1f14, 0.2);
    c.add(shadow);

    let spr = null;
    if (hasProp(scene, 'oven_closed')) {
      spr = scene.add.image(0, 0, 'props', 'oven_closed').setScale(0.95 * aScale);
      c.add(spr);
    }

    c.setOvenState = (mode) => {
      if (!spr) return;
      const frame = mode === 'baking' ? 'oven_baking' : mode === 'open' ? 'oven_open' : 'oven_closed';
      if (hasProp(scene, frame)) spr.setFrame(frame);
    };
    return c;
  }

  function makePropSprite(scene, x, y, frame, scale) {
    const aScale = root.ChefBC.atlasScale || 1;
    if (hasProp(scene, frame)) {
      return scene.add.image(x, y, 'props', frame).setScale((scale || 1) * aScale);
    }
    return scene.add.circle(x, y, 16, 0xffc83d).setStrokeStyle(2, 0x3b1f14);
  }

  function makeIcon(scene, x, y, frame, pxHeight) {
    if (!hasProp(scene, frame)) return null;
    const img = scene.add.image(x, y, 'props', frame);
    const targetH = pxHeight || 22;
    const baseH = img.height || 64;
    img.setScale(targetH / baseH);
    return img;
  }

  function makeIconValueChip(scene, x, y, w, h, frame, text, opts) {
    const o = opts || {};
    const uiKit = root.ChefBC.uiKit;
    const chip = uiKit.makePanel(scene, x, y, w, h, {
      radius: o.radius || 18,
      pad: o.pad !== undefined ? o.pad : 4,
      fill: o.fill !== undefined ? o.fill : 0xfff4e0,
      rim: o.rim !== undefined ? o.rim : 0xe8c59e,
    });
    const iconH = Math.min(h - 14, o.iconSize || 22);
    const icon = makeIcon(scene, 0, 0, frame, iconH);
    const txt = scene.add.text(0, 0, String(text !== undefined ? text : ''), {
      fontFamily: 'Fredoka, sans-serif',
      fontSize: o.fontSize || '15px',
      fontStyle: 'bold',
      color: o.color || '#3B1F14',
    }).setOrigin(0, 0.5);
    if (icon) {
      const iconW = icon.displayWidth;
      const gap = 5;
      const totalW = iconW + gap + txt.width;
      icon.setPosition(-totalW / 2 + iconW / 2, 0);
      txt.setPosition(-totalW / 2 + iconW + gap, 0);
      chip.add([icon, txt]);
      chip.iconImg = icon;
    } else {
      txt.setOrigin(0.5);
      chip.add(txt);
    }
    chip.valueText = txt;
    return chip;
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.props = {
    hasProp,
    mountSceneBackground,
    paintSceneBackdrop,
    makeIngredientJar,
    makeMixingBowl,
    makeOven,
    makePropSprite,
    makeIcon,
    makeIconValueChip,
  };
})(typeof window !== 'undefined' ? window : globalThis);
