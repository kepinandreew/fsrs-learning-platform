(function () {
  function buildAmbientSteam(scene, layer, w, h, counterY) {
    layer.removeAll(true);
    // Uap hangat mengepul dari oven pink di kiri & area mangkuk
    const ovenX = Math.max(42, Math.round(w * 0.16));
    const ovenY = Math.round(h * 0.48);
    for (let i = 0; i < 4; i++) {
      const puff = scene.add.circle(ovenX + (i - 1.5) * 9, ovenY - i * 8, 5 + i * 1.8, 0xffffff, 0.42);
      layer.add(puff);
      scene.tweens.add({
        targets: puff,
        y: puff.y - 28,
        alpha: 0.04,
        scale: 1.45,
        duration: 1600 + i * 280,
        repeat: -1,
        ease: 'Sine.easeOut',
      });
    }

    // Kilau debu keemasan di area jendela kanan
    const winX = Math.round(w * 0.84);
    const winY = Math.round(h * 0.32);
    for (let i = 0; i < 5; i++) {
      const mote = scene.add.circle(
        winX + ((i * 19) % 44) - 22,
        winY + ((i * 23) % 48) - 24,
        2.5,
        0xfef08a,
        0.55,
      );
      layer.add(mote);
      scene.tweens.add({
        targets: mote,
        y: mote.y - 16,
        alpha: 0.1,
        duration: 1500 + i * 320,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  function buildOvenGlow(scene, layer, w, h) {
    layer.removeAll(true);
    const ox = Math.round(w * 0.165);
    const oy = Math.round(h * 0.50);
    const glow = scene.add.ellipse(ox, oy, Math.max(54, w * 0.1), Math.max(38, h * 0.15), 0xfbbf24, 0.25);
    layer.add(glow);
    scene.tweens.add({
      targets: glow,
      alpha: 0.45,
      scaleX: 1.12,
      scaleY: 1.12,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  function splashBatter(scene, x, y, isGood, batterHex) {
    if (isGood) {
      const colors = [batterHex || 0xfde047, 0xff5d8f, 0x2ec4b6, 0xfbbf24, 0xffffff];
      for (let i = 0; i < 16; i++) {
        const ang = -Math.PI + (Math.PI * i) / 15;
        const dist = 42 + (i % 4) * 14;
        const node = i % 3 === 0
          ? scene.add.star(x, y, 5, 3, 6.5, colors[i % colors.length]).setDepth(24)
          : scene.add.circle(x, y, 4.5, colors[i % colors.length], 0.95).setDepth(24);
        scene.tweens.add({
          targets: node,
          x: x + Math.cos(ang) * dist,
          y: y + Math.sin(ang) * dist - 14,
          scale: 0.25,
          alpha: 0,
          duration: 520,
          ease: 'Quad.easeOut',
          onComplete: () => node.destroy(),
        });
      }
    } else {
      // Kepulan tepung putih lucu saat salah
      for (let i = 0; i < 10; i++) {
        const ang = -Math.PI + (Math.PI * i) / 9;
        const dist = 28 + (i % 3) * 12;
        const cloud = scene.add.circle(x, y, 8 + (i % 3) * 3, 0xffffff, 0.85).setDepth(24);
        scene.tweens.add({
          targets: cloud,
          x: x + Math.cos(ang) * dist,
          y: y + Math.sin(ang) * dist - 18,
          scale: 1.5,
          alpha: 0,
          duration: 520,
          ease: 'Quad.easeOut',
          onComplete: () => cloud.destroy(),
        });
      }
    }
  }

  function playFlavorBoostFX(scene, w, h) {
    if (!scene || !scene.scene) return;
    const palette = [0xff5d8f, 0xffb703, 0x2ec4b6, 0x6366f1, 0xfde047];
    for (let i = 0; i < 20; i++) {
      const ang = (Math.PI * 2 * i) / 20;
      const sx = w * 0.5;
      const sy = h * 0.55;
      const star = scene.add.star(sx, sy, 5, 4, 9, palette[i % palette.length]).setDepth(28);
      scene.tweens.add({
        targets: star,
        x: sx + Math.cos(ang) * (w * 0.34),
        y: sy + Math.sin(ang) * (h * 0.34),
        rotation: 4,
        alpha: 0,
        duration: 680,
        ease: 'Cubic.easeOut',
        onComplete: () => star.destroy(),
      });
    }
    const label = scene.add.text(w * 0.5, h * 0.42, '✨ BUMBU AJAIB AKTIF! ✨', {
      fontFamily: 'Fredoka, Nunito, sans-serif',
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#c93664',
      strokeThickness: 6,
    }).setOrigin(0.5).setDepth(29);
    scene.tweens.add({
      targets: label,
      y: label.y - 26,
      alpha: 0,
      duration: 950,
      ease: 'Quad.easeOut',
      onComplete: () => label.destroy(),
    });
  }

  function playOvenBakeSequence(scene, w, h, bowlWrap, onDone) {
    if (!scene || !scene.scene || !bowlWrap) {
      if (onDone) onDone();
      return;
    }
    const ovenX = Math.round(w * 0.165);
    const ovenY = Math.round(h * 0.51);
    const origX = bowlWrap.x;
    const origY = bowlWrap.y;

    // 1. Adonan meluncur masuk ke oven
    scene.tweens.add({
      targets: bowlWrap,
      x: ovenX,
      y: ovenY,
      scaleX: 0.35,
      scaleY: 0.35,
      alpha: 0,
      duration: 420,
      ease: 'Quad.easeIn',
      onComplete: () => {
        // 2. Oven memancarkan cahaya hangat & badge "Memanggang..."
        const flash = scene.add.circle(ovenX, ovenY, 44, 0xfbbf24, 0.55).setDepth(25);
        const bakingBadge = scene.add.text(ovenX + 24, ovenY - 54, '🔥 Memanggang...', {
          fontFamily: 'Fredoka, Nunito, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#ffffff',
          backgroundColor: '#ea580c',
          padding: { x: 10, y: 4 },
        }).setOrigin(0.5).setDepth(27);

        scene.tweens.add({
          targets: flash,
          scale: 1.4,
          alpha: 0.15,
          duration: 240,
          yoyo: true,
          repeat: 1,
        });

        scene.time.delayedCall(680, () => {
          flash.destroy();
          bakingBadge.destroy();
          window.ChefAudio?.SFX?.ovenDing();

          const ding = scene.add.text(ovenX + 18, ovenY - 46, '✨ DING! Matang!', {
            fontFamily: 'Fredoka, Nunito, sans-serif',
            fontSize: '16px',
            fontStyle: 'bold',
            color: '#4a2511',
            backgroundColor: '#fef08a',
            padding: { x: 10, y: 4 },
          }).setOrigin(0.5).setDepth(28);
          scene.tweens.add({ targets: ding, y: ding.y - 22, alpha: 0, duration: 700, onComplete: () => ding.destroy() });

          bowlWrap.setPosition(origX, origY).setScale(1).setAlpha(1);
          if (onDone) onDone();
        });
      },
    });
  }

  function celebrateBake(scene, w, h) {
    const palette = [0xff5d8f, 0xffb703, 0x2ec4b6, 0x38bdf8, 0xa855f7, 0xfde047];
    for (let i = 0; i < 34; i++) {
      const sx = w * 0.1 + ((i * 37) % Math.max(120, Math.round(w * 0.8)));
      const conf = i % 4 === 0
        ? scene.add.star(sx, -12, 5, 3.5, 7, palette[i % palette.length]).setDepth(28)
        : scene.add.rectangle(sx, -10, 8, 12, palette[i % palette.length]).setDepth(28).setRotation(i * 0.45);
      scene.tweens.add({
        targets: conf,
        y: h + 18,
        x: sx + ((i % 2 === 0 ? 1 : -1) * 34),
        rotation: conf.rotation + 5,
        duration: 950 + (i % 5) * 140,
        ease: 'Quad.easeIn',
        onComplete: () => conf.destroy(),
      });
    }
  }

  window.ChefKitchenFX = {
    buildAmbientSteam,
    buildOvenGlow,
    splashBatter,
    playFlavorBoostFX,
    playOvenBakeSequence,
    celebrateBake,
  };
})();
