// Reusable Candy-Fantasy Toon Phaser UI Components (Kenney CC0 + Warm Cream Panels, ≥64px tap targets)
import { PALETTE, FONTS } from '../data/palette.js';
import { gameAudio } from '../core/audio.js';

export function createToonPanel(scene, {
  x = 0,
  y = 0,
  w = 320,
  h = 120,
  radius = 22,
  fill = PALETTE.creamBg,
  stroke = PALETTE.toonBrown,
  strokeWidth = 5,
  alpha = 0.97,
  shadowAlpha = 0.25,
} = {}) {
  const container = scene.add.container(x, y);
  const g = scene.add.graphics();
  if (shadowAlpha > 0) {
    g.fillStyle(0x0f172a, shadowAlpha);
    g.fillRoundedRect(-w / 2, -h / 2 + 6, w, h, radius);
  }
  g.fillStyle(fill, alpha);
  g.fillRoundedRect(-w / 2, -h / 2, w, h, radius);

  // Subtle top glossy highlight strip
  g.fillStyle(0xffffff, 0.35);
  g.fillRoundedRect(-w / 2 + 8, -h / 2 + 5, w - 16, Math.min(18, h * 0.22), Math.max(6, radius - 8));

  if (strokeWidth > 0) {
    g.lineStyle(strokeWidth, stroke, 1);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, radius);
  }
  container.add(g);
  container.panelGraphics = g;
  return container;
}

export function createGlossyButton(scene, {
  x = 0,
  y = 0,
  w = 240,
  h = 70,
  color = 'yellow',
  label = 'MAIN',
  prefixBadge = '',
  fontSize = 22,
  iconKey = null,
  onClick = null,
  disabled = false,
} = {}) {
  const safeH = Math.max(64, h); // Locked rule §5b: touch target >= 64px
  const texKey = `btn_${color}`;
  const container = scene.add.container(x, y);

  let bg;
  if (scene.textures.exists(texKey) && scene.game.renderer.type === Phaser.WEBGL && typeof scene.add.nineslice === 'function') {
    bg = scene.add.nineslice(0, 0, texKey, undefined, w, safeH, 24, 24, 24, 24);
  } else if (scene.textures.exists(texKey)) {
    bg = scene.add.image(0, 0, texKey).setDisplaySize(w, safeH);
  } else {
    bg = scene.add.rectangle(0, 0, w, safeH, PALETTE.actionOrange);
  }
  container.add(bg);

  const isLightBtn = color === 'yellow' || color === 'grey';
  const textColor = isLightBtn ? PALETTE.css.toonBrown : '#FFFFFF';
  const strokeColor = isLightBtn ? '#FFFBEB' : '#1E293B';

  let leftOffset = 0;
  if (prefixBadge) {
    const pill = scene.add.graphics();
    pill.fillStyle(0x0f172a, isLightBtn ? 0.16 : 0.28);
    pill.fillRoundedRect(-w / 2 + 14, -20, 40, 40, 11);
    const pTxt = scene.add.text(-w / 2 + 34, 0, prefixBadge, {
      fontFamily: FONTS.display,
      fontSize: `${Math.max(18, fontSize - 2)}px`,
      fontStyle: 'bold',
      color: textColor,
    }).setOrigin(0.5);
    container.add([pill, pTxt]);
    leftOffset = 26;
  }

  let iconSpr = null;
  if (iconKey && scene.textures.exists(iconKey)) {
    iconSpr = scene.add.image(prefixBadge ? -w / 2 + 72 : -w / 2 + 34, 0, iconKey).setDisplaySize(28, 28);
    container.add(iconSpr);
    leftOffset += 18;
  }

  const txt = scene.add.text(leftOffset, -2, label, {
    fontFamily: FONTS.display,
    fontSize: `${fontSize}px`,
    fontStyle: 'bold',
    color: textColor,
    stroke: strokeColor,
    strokeThickness: isLightBtn ? 2 : 4,
    align: prefixBadge ? 'left' : 'center',
    wordWrap: { width: w - (prefixBadge ? 92 : 34), useAdvancedWrap: true },
  }).setOrigin(prefixBadge ? 0 : 0.5, 0.5);
  if (prefixBadge) txt.setX(-w / 2 + 66);
  container.add(txt);

  // Accessibility right/wrong icon badge (✓ / ✗)
  const statusBadge = scene.add.image(w / 2 - 28, 0, 'badge_check').setDisplaySize(36, 36).setVisible(false);
  container.add(statusBadge);

  container.setSize(w, safeH);
  container.isDisabled = Boolean(disabled);
  container._tapping = false;
  if (container.isDisabled) container.setAlpha(0.78);

  // Explicit centered hitArea aligned with Container displayOrigin (w/2, safeH/2)
  container.setInteractive({
    hitArea: new Phaser.Geom.Rectangle(0, 0, w, safeH),
    hitAreaCallback: Phaser.Geom.Rectangle.Contains,
    useHandCursor: true,
  });
  container.on('pointerdown', (_ptr, _lx, _ly, ev) => {
    ev?.stopPropagation?.();
    if (container.isDisabled || container._tapping) return;
    container._tapping = true;
    gameAudio.playClick();
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(10); } catch {}
    }
    if (scene?.time?.paused || scene?.isPaused) {
      container._tapping = false;
      if (scene?._alive !== false && !container.isDisabled && onClick) onClick();
      return;
    }
    scene.tweens.add({
      targets: container,
      scaleX: 1.05,
      scaleY: 0.92,
      duration: 65,
      yoyo: true,
      onComplete: () => {
        container._tapping = false;
        if (scene?._alive === false) return;
        if (!container.isDisabled && onClick) onClick();
      },
    });
  });

  container.setLabel = (newText) => txt.setText(newText);
  container.setDisabled = (flag) => {
    container.isDisabled = Boolean(flag);
    container.setAlpha(flag ? 0.78 : 1);
  };
  container.setButtonColor = (newCol) => {
    const k = `btn_${newCol}`;
    if (scene.textures.exists(k) && bg.setTexture) bg.setTexture(k);
    const light = newCol === 'yellow' || newCol === 'grey';
    txt.setColor(light ? PALETTE.css.toonBrown : '#FFFFFF');
    txt.setStroke(light ? '#FFFBEB' : '#1E293B', light ? 2 : 4);
  };
  container.showOutcomeBadge = (isCorrect) => {
    const key = isCorrect ? 'badge_check' : 'badge_cross';
    if (scene.textures.exists(key)) {
      statusBadge.setTexture(key).setDisplaySize(36, 36).setVisible(true);
      statusBadge.setScale(0.3);
      scene.tweens.add({ targets: statusBadge, scaleX: 0.56, scaleY: 0.56, duration: 180, ease: 'Back.easeOut' });
    }
  };
  container.hideOutcomeBadge = () => statusBadge.setVisible(false);

  return container;
}

export function createProgressBar(scene, {
  x = 0,
  y = 0,
  w = 220,
  h = 22,
  fillHex = PALETTE.candyGreen,
  bgHex = 0x334155,
  borderHex = PALETTE.toonBrown,
  ratio = 1,
} = {}) {
  const wrap = scene.add.container(x, y);
  const bg = scene.add.graphics();
  const fg = scene.add.graphics();
  wrap.add([bg, fg]);

  let currentRatio = Math.max(0, Math.min(1, ratio));
  let currentColor = fillHex;

  function redraw(r, col = currentColor) {
    currentRatio = Math.max(0, Math.min(1, r));
    currentColor = col;
    bg.clear();
    bg.fillStyle(bgHex, 0.92);
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    bg.lineStyle(3, borderHex, 1);
    bg.strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);

    fg.clear();
    if (currentRatio > 0.01) {
      const fw = Math.max(h, (w - 6) * currentRatio);
      fg.fillStyle(currentColor, 1);
      fg.fillRoundedRect(-w / 2 + 3, -h / 2 + 3, fw, h - 6, (h - 6) / 2);
      fg.fillStyle(0xffffff, 0.32);
      fg.fillRoundedRect(-w / 2 + 6, -h / 2 + 5, Math.max(6, fw - 6), Math.max(4, (h - 6) * 0.35), 4);
    }
  }

  redraw(currentRatio, fillHex);
  wrap.setRatio = (nextRatio, nextHex = currentColor) => redraw(nextRatio, nextHex);
  return wrap;
}

// Parent Gate Modal (§5b & §9.13) — Multiplication prompt so children don't accidentally edit API URL/Key
export function openParentGate(scene, onSuccess) {
  const { width, height } = scene.scale;
  const a = 3 + Math.floor(Math.random() * 6);
  const b = 4 + Math.floor(Math.random() * 5);
  const ans = a * b;
  const optSet = new Set([ans]);
  for (const c of [ans + a, ans - 2, ans + 5, ans - b, ans + 3, ans + 7, ans - 4]) {
    if (optSet.size >= 4) break;
    if (c > 0) optSet.add(c);
  }
  const opts = Array.from(optSet).sort(() => Math.random() - 0.5);

  const modal = scene.add.container(0, 0).setDepth(200);
  const shade = scene.add.rectangle(width / 2, height / 2, width, height, 0x0f172a, 0.72).setInteractive();
  const cardW = Math.min(480, width - 40);
  const cardH = 408;
  const card = createToonPanel(scene, { x: width / 2, y: height / 2, w: cardW, h: cardH });

  const title = scene.add.text(width / 2 - 22, height / 2 - 152, '🔒 Gerbang Orang Tua / Penguji', {
    fontFamily: FONTS.display,
    fontSize: cardW < 420 ? '18px' : '21px',
    fontStyle: 'bold',
    color: PALETTE.css.toonBrown,
  }).setOrigin(0.5);

  const closeBtn = createGlossyButton(scene, {
    x: width / 2 + cardW / 2 - 42,
    y: height / 2 - cardH / 2 + 42,
    w: 64,
    h: 64,
    color: 'red',
    label: '×',
    fontSize: 28,
    onClick: () => modal.destroy(),
  });

  const desc = scene.add.text(width / 2, height / 2 - 96, `Jawab soal perkalian ini untuk membuka Pengaturan:\nBerapa hasil  ${a} × ${b} ?`, {
    fontFamily: FONTS.body,
    fontSize: '17px',
    fontStyle: 'bold',
    color: '#334155',
    wordWrap: { width: cardW - 44 },
    align: 'center',
  }).setOrigin(0.5);

  const errTxt = scene.add.text(width / 2, height / 2 - 48, '', {
    fontFamily: FONTS.body,
    fontSize: '14px',
    fontStyle: 'bold',
    color: '#BE123C',
  }).setOrigin(0.5);

  const cancelBtn = createGlossyButton(scene, {
    x: width / 2,
    y: height / 2 + cardH / 2 - 46,
    w: 190,
    h: 64,
    color: 'grey',
    label: 'Batal',
    fontSize: 18,
    onClick: () => modal.destroy(),
  });

  modal.add([shade, card, title, closeBtn, desc, errTxt, cancelBtn]);

  opts.forEach((val, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const bx = width / 2 + (col === 0 ? -105 : 105);
    const by = height / 2 - 2 + row * 74;
    const btn = createGlossyButton(scene, {
      x: bx,
      y: by,
      w: 190,
      h: 64,
      color: 'blue',
      label: String(val),
      fontSize: 24,
      onClick: () => {
        if (val === ans) {
          modal.destroy();
          if (onSuccess) onSuccess();
        } else {
          gameAudio.playSoftHurt();
          errTxt.setText('❌ Belum tepat, coba lagi!');
          scene.tweens.add({ targets: card, x: width / 2 + 8, duration: 45, yoyo: true, repeat: 2 });
        }
      },
    });
    modal.add(btn);
  });

  shade.on('pointerdown', (_ptr, _lx, _ly, ev) => {
    ev?.stopPropagation?.();
    modal.destroy();
  });
  return modal;
}
