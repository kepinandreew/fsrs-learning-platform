(function () {
  const BIOMES = [
    {
      skyTop: 0x38bdf8,
      skyBot: 0xe0f2fe,
      hillFar: 0x6ee7b7,
      hillNear: 0x34d399,
      groundTop: 0x22c55e,
      groundBot: 0x15803d,
      padFill: 0xf0fdf4,
      padRing: 0x14b8a6,
      sparkHex: 0xfef08a,
      night: false,
    },
    {
      skyTop: 0x7c3aed,
      skyBot: 0xfdba74,
      hillFar: 0xc2410c,
      hillNear: 0x9a3412,
      groundTop: 0xb45309,
      groundBot: 0x78350f,
      padFill: 0xffedd5,
      padRing: 0xf59e0b,
      sparkHex: 0xfde047,
      night: false,
    },
    {
      skyTop: 0x0f172a,
      skyBot: 0x312e81,
      hillFar: 0x1e1b4b,
      hillNear: 0x312e81,
      groundTop: 0x1e293b,
      groundBot: 0x0f172a,
      padFill: 0x312e81,
      padRing: 0xa855f7,
      sparkHex: 0xe879f9,
      night: true,
    },
  ];

  function drawBiome(bgG, w, h, horizon, petPos, enemyPos, enemyIdx) {
    const b = BIOMES[(Number(enemyIdx) || 0) % BIOMES.length];
    bgG.clear();
    bgG.fillGradientStyle(b.skyTop, b.skyTop, b.skyBot, b.skyBot, 1);
    bgG.fillRect(0, 0, w, horizon);

    if (b.night) {
      bgG.fillStyle(0xfef08a, 0.92);
      bgG.fillCircle(w * 0.84, h * 0.2, 18);
      bgG.fillStyle(b.skyTop, 1);
      bgG.fillCircle(w * 0.84 - 6, h * 0.2 - 4, 15);
      for (let i = 0; i < 18; i++) {
        const sx = ((i * 97) % (w - 30)) + 15;
        const sy = ((i * 43) % Math.max(40, horizon - 45)) + 14;
        bgG.fillStyle(0xffffff, i % 2 === 0 ? 0.85 : 0.45);
        bgG.fillCircle(sx, sy, i % 3 === 0 ? 2 : 1.3);
      }
    } else {
      bgG.fillStyle(0xfef08a, 0.35);
      bgG.fillCircle(w * 0.84, h * 0.2, 28);
      bgG.fillStyle(0xfde047, 0.9);
      bgG.fillCircle(w * 0.84, h * 0.2, 18);
    }

    // Siluet pegunungan berlapis
    bgG.fillStyle(b.hillFar, 0.9);
    bgG.fillTriangle(0, horizon, w * 0.22, horizon - 58, w * 0.48, horizon);
    bgG.fillTriangle(w * 0.38, horizon, w * 0.66, horizon - 68, w * 0.95, horizon);

    bgG.fillStyle(b.hillNear, 1);
    bgG.fillEllipse(w * 0.25, horizon + 6, w * 0.62, 52);
    bgG.fillEllipse(w * 0.78, horizon + 8, w * 0.64, 56);

    // Lantai arena
    bgG.fillGradientStyle(b.groundTop, b.groundTop, b.groundBot, b.groundBot, 1);
    bgG.fillRect(0, horizon, w, h - horizon);

    // Pepohonan/kristal tepi arena
    [w * 0.07, w * 0.93].forEach((tx) => {
      bgG.fillStyle(b.night ? 0x6366f1 : 0x166534, 0.85);
      bgG.fillTriangle(tx - 14, horizon + 4, tx, horizon - 32, tx + 14, horizon + 4);
    });

    // Platform cincin energi arena pemain & musuh
    [petPos, enemyPos].forEach((pos) => {
      bgG.fillStyle(0x0f172a, 0.22);
      bgG.fillEllipse(pos.x, pos.y + 46, 134, 28);
      bgG.fillStyle(b.padFill, 0.92);
      bgG.fillEllipse(pos.x, pos.y + 42, 128, 25);
      bgG.lineStyle(3, b.padRing, 0.95);
      bgG.strokeEllipse(pos.x, pos.y + 42, 128, 25);
      bgG.lineStyle(1.5, b.padRing, 0.5);
      bgG.strokeEllipse(pos.x, pos.y + 42, 102, 17);
    });
  }

  function buildAmbient(scene, layer, w, h, horizon, enemyIdx) {
    layer.removeAll(true);
    const b = BIOMES[(Number(enemyIdx) || 0) % BIOMES.length];

    if (!b.night) {
      [0.2, 0.68].forEach((rx, i) => {
        const cloud = scene.add.ellipse(w * rx, h * (0.17 + i * 0.06), 92 + i * 20, 24, 0xffffff, 0.75);
        layer.add(cloud);
        scene.tweens.add({
          targets: cloud,
          x: cloud.x + (i === 0 ? 36 : -36),
          duration: 4200 + i * 900,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      });
    }

    for (let i = 0; i < 7; i++) {
      const orb = scene.add.circle(
        30 + ((i * 91) % Math.max(120, w - 60)),
        horizon - 10 + ((i * 29) % Math.max(50, h - horizon - 10)),
        2.5,
        b.sparkHex,
        0.75,
      );
      layer.add(orb);
      scene.tweens.add({
        targets: orb,
        y: orb.y - 18,
        alpha: 0.2,
        duration: 1400 + i * 220,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  function burstImpact(scene, x, y, colorHex, isCritical) {
    const ring = scene.add.circle(x, y, 10).setStrokeStyle(3, colorHex, 1).setDepth(22);
    scene.tweens.add({
      targets: ring,
      scale: isCritical ? 4.2 : 2.8,
      alpha: 0,
      duration: 340,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    const count = isCritical ? 16 : 10;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count;
      const dist = (isCritical ? 56 : 38) + (i % 3) * 10;
      const p = scene.add.circle(x, y, isCritical ? 4.5 : 3.5, i % 2 === 0 ? colorHex : 0xfef08a).setDepth(23);
      scene.tweens.add({
        targets: p,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist,
        scale: 0.2,
        alpha: 0,
        duration: 380,
        ease: 'Quad.easeOut',
        onComplete: () => p.destroy(),
      });
    }
  }

  function celebrateVictory(scene, w, h) {
    const palette = [0xfacc15, 0x2dd4bf, 0xf43f5e, 0x38bdf8, 0xa855f7];
    for (let i = 0; i < 24; i++) {
      const sx = w * 0.2 + ((i * 37) % Math.max(120, Math.round(w * 0.6)));
      const conf = scene.add
        .rectangle(sx, -10, 7, 11, palette[i % palette.length])
        .setDepth(28)
        .setRotation(i * 0.4);
      scene.tweens.add({
        targets: conf,
        y: h + 16,
        x: sx + ((i % 2 === 0 ? 1 : -1) * 28),
        rotation: conf.rotation + 4,
        duration: 950 + (i % 5) * 130,
        ease: 'Quad.easeIn',
        onComplete: () => conf.destroy(),
      });
    }
  }

  window.PetArenaFX = {
    drawBiome,
    buildAmbient,
    burstImpact,
    celebrateVictory,
  };
})();
