(function () {
  function drawKitchenRoom(bgG, counterG, w, h, counterY) {
    bgG.clear();
    // Dinding krem hangat dengan garis wallpaper bakery lembut
    bgG.fillStyle(0xfff7ed, 1);
    bgG.fillRect(0, 0, w, counterY);
    bgG.lineStyle(2, 0xffedd5, 1);
    for (let x = 28; x < w; x += 44) {
      bgG.lineBetween(x, 0, x, counterY);
    }

    // Panel kayu bawah dinding (wainscoting)
    bgG.fillStyle(0xfed7aa, 0.7);
    bgG.fillRect(0, counterY - 36, w, 36);
    bgG.lineStyle(2, 0xfdba74, 1);
    bgG.lineBetween(0, counterY - 36, w, counterY - 36);

    // Jendela dapur cerah di kanan-tengah
    const winW = Math.min(92, Math.round(w * 0.16));
    const winX = Math.round(w * 0.82) - Math.round(winW / 2);
    const winY = Math.round(h * 0.14);
    bgG.fillStyle(0xbae6fd, 1);
    bgG.fillRoundedRect(winX, winY, winW, 68, 8);
    bgG.fillStyle(0xffffff, 0.85);
    bgG.fillEllipse(winX + winW * 0.45, winY + 24, 38, 14);
    bgG.lineStyle(4, 0xd97706, 1);
    bgG.strokeRoundedRect(winX, winY, winW, 68, 8);
    bgG.lineBetween(winX + winW / 2, winY, winX + winW / 2, winY + 68);
    bgG.lineBetween(winX, winY + 34, winX + winW, winY + 34);

    // Oven bakery menyala di kiri belakang
    const ovW = Math.min(104, Math.round(w * 0.19));
    const ovX = Math.max(16, Math.round(w * 0.06));
    const ovY = counterY - 76;
    bgG.fillStyle(0x334155, 1);
    bgG.fillRoundedRect(ovX, ovY, ovW, 76, 8);
    bgG.fillStyle(0xf97316, 0.9);
    bgG.fillRoundedRect(ovX + 12, ovY + 22, ovW - 24, 38, 5);
    bgG.fillStyle(0xfef08a, 0.7);
    bgG.fillRoundedRect(ovX + 18, ovY + 30, ovW - 36, 22, 4);
    bgG.fillStyle(0x94a3b8, 1);
    [0.25, 0.5, 0.75].forEach((k) => bgG.fillCircle(ovX + ovW * k, ovY + 11, 3.5));

    // Rak kayu kiri & kanan lengkap dengan toples bahan kue warna-warni
    const shelfY = Math.round(h * 0.3);
    const shelfW = Math.min(140, Math.round(w * 0.24));
    bgG.fillStyle(0xb45309, 1);
    bgG.fillRoundedRect(18, shelfY, shelfW, 8, 4);
    bgG.fillRoundedRect(w - 18 - shelfW, shelfY, shelfW, 8, 4);

    // Toples di rak kiri (Tepung, Gula, Cokelat)
    const jarsLeft = [0xf8fafc, 0xfef08a, 0x78350f];
    jarsLeft.forEach((col, i) => {
      const jx = 28 + i * Math.floor((shelfW - 26) / 3);
      bgG.fillStyle(col, 1);
      bgG.fillRoundedRect(jx, shelfY - 24, 20, 24, 4);
      bgG.lineStyle(1.5, 0x92400e, 0.8);
      bgG.strokeRoundedRect(jx, shelfY - 24, 20, 24, 4);
      bgG.fillStyle(0xc2410c, 1);
      bgG.fillRoundedRect(jx - 1, shelfY - 28, 22, 5, 2);
    });

    // Toples di rak kanan (Stroberi, Madu)
    [0xfb7185, 0xf59e0b].forEach((col, i) => {
      const jx = w - shelfW + 6 + i * 34;
      bgG.fillStyle(col, 1);
      bgG.fillRoundedRect(jx, shelfY - 22, 22, 22, 5);
      bgG.fillStyle(0x78350f, 1);
      bgG.fillRoundedRect(jx, shelfY - 26, 22, 5, 2);
    });

    // Meja dapur kayu + taplak marmer krem
    counterG.clear();
    counterG.fillGradientStyle(0xb45309, 0xb45309, 0x78350f, 0x78350f, 1);
    counterG.fillRect(0, counterY, w, h - counterY);
    counterG.fillStyle(0xffffff, 1);
    counterG.fillRect(0, counterY, w, 15);
    counterG.lineStyle(2.5, 0xd97706, 1);
    counterG.lineBetween(0, counterY + 15, w, counterY + 15);
  }

  function buildSteam(scene, layer, w, counterY) {
    layer.removeAll(true);
    const spots = [Math.max(44, Math.round(w * 0.14)), Math.round(w * 0.5)];
    spots.forEach((sx, idx) => {
      for (let i = 0; i < 3; i++) {
        const puff = scene.add.circle(sx + (i - 1) * 10, counterY - 28 - i * 12, 6 + i * 2, 0xffffff, 0.35);
        layer.add(puff);
        scene.tweens.add({
          targets: puff,
          y: puff.y - 26,
          alpha: 0.05,
          scale: 1.35,
          duration: 1700 + i * 320 + idx * 200,
          repeat: -1,
          ease: 'Sine.easeOut',
        });
      }
    });
  }

  function splashBatter(scene, x, y, isGood) {
    const colors = isGood ? [0xfde047, 0xfdba74, 0x34d399, 0xfb7185] : [0x94a3b8, 0x64748b, 0xef4444];
    const total = isGood ? 14 : 9;
    for (let i = 0; i < total; i++) {
      const ang = -Math.PI + (Math.PI * i) / Math.max(1, total - 1);
      const dist = (isGood ? 48 : 34) + (i % 3) * 10;
      const dot = scene.add.circle(x, y, isGood ? 4.5 : 5.5, colors[i % colors.length], 0.9).setDepth(22);
      scene.tweens.add({
        targets: dot,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist - (isGood ? 12 : 18),
        scale: isGood ? 0.2 : 1.4,
        alpha: 0,
        duration: 460,
        ease: 'Quad.easeOut',
        onComplete: () => dot.destroy(),
      });
    }
  }

  function celebrateBake(scene, w, h) {
    const palette = [0xf59e0b, 0xf43f5e, 0x10b981, 0x38bdf8, 0xa855f7];
    for (let i = 0; i < 26; i++) {
      const sx = w * 0.15 + ((i * 41) % Math.max(120, Math.round(w * 0.7)));
      const conf = scene.add
        .rectangle(sx, -10, 7, 11, palette[i % palette.length])
        .setDepth(28)
        .setRotation(i * 0.45);
      scene.tweens.add({
        targets: conf,
        y: h + 16,
        x: sx + ((i % 2 === 0 ? 1 : -1) * 26),
        rotation: conf.rotation + 4,
        duration: 920 + (i % 5) * 130,
        ease: 'Quad.easeIn',
        onComplete: () => conf.destroy(),
      });
    }
  }

  window.ChefKitchenFX = {
    drawKitchenRoom,
    buildSteam,
    splashBatter,
    celebrateBake,
  };
})();
