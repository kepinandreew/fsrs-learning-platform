(function () {
  const BIOMES = [
    {
      skyTop: 0x0284c7,
      skyBot: 0xbae6fd,
      hillFar: 0x6ee7b7,
      hillNear: 0x10b981,
      groundTop: 0x22c55e,
      groundBot: 0x14532d,
      padFill: 0xf0fdf4,
      padRing: 0x14b8a6,
      sparkHex: 0xfef08a,
      night: false,
    },
    {
      skyTop: 0x6d28d9,
      skyBot: 0xfb923c,
      hillFar: 0xc2410c,
      hillNear: 0x9a3412,
      groundTop: 0xb45309,
      groundBot: 0x451a03,
      padFill: 0xffedd5,
      padRing: 0xf59e0b,
      sparkHex: 0xfde047,
      night: false,
    },
    {
      skyTop: 0x090d16,
      skyBot: 0x312e81,
      hillFar: 0x1e1b4b,
      hillNear: 0x312e81,
      groundTop: 0x1e293b,
      groundBot: 0x090d16,
      padFill: 0x1e1b4b,
      padRing: 0xc084fc,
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
      bgG.fillStyle(0xfef08a, 0.95);
      bgG.fillCircle(w * 0.84, h * 0.2, 19);
      bgG.fillStyle(b.skyTop, 1);
      bgG.fillCircle(w * 0.84 - 6, h * 0.2 - 4, 16);
      for (let i = 0; i < 20; i++) {
        const sx = ((i * 97) % (w - 30)) + 15;
        const sy = ((i * 43) % Math.max(40, horizon - 45)) + 14;
        bgG.fillStyle(0xffffff, i % 2 === 0 ? 0.9 : 0.45);
        bgG.fillCircle(sx, sy, i % 3 === 0 ? 2.2 : 1.3);
      }
    } else {
      bgG.fillStyle(0xfef08a, 0.35);
      bgG.fillCircle(w * 0.84, h * 0.2, 30);
      bgG.fillStyle(0xfde047, 0.95);
      bgG.fillCircle(w * 0.84, h * 0.2, 19);
    }

    bgG.fillStyle(b.hillFar, 0.92);
    bgG.fillTriangle(0, horizon, w * 0.23, horizon - 64, w * 0.5, horizon);
    bgG.fillTriangle(w * 0.38, horizon, w * 0.67, horizon - 74, w * 0.96, horizon);

    bgG.fillStyle(b.hillNear, 1);
    bgG.fillEllipse(w * 0.25, horizon + 6, w * 0.64, 54);
    bgG.fillEllipse(w * 0.78, horizon + 8, w * 0.64, 58);

    bgG.fillGradientStyle(b.groundTop, b.groundTop, b.groundBot, b.groundBot, 1);
    bgG.fillRect(0, horizon, w, h - horizon);

    [w * 0.07, w * 0.93].forEach((tx) => {
      bgG.fillStyle(b.night ? 0x6366f1 : 0x14532d, 0.88);
      bgG.fillTriangle(tx - 15, horizon + 4, tx, horizon - 36, tx + 15, horizon + 4);
    });

    [petPos, enemyPos].forEach((pos) => {
      bgG.fillStyle(0x0f172a, 0.26);
      bgG.fillEllipse(pos.x, pos.y + 46, 138, 28);
      bgG.fillStyle(b.padFill, 0.94);
      bgG.fillEllipse(pos.x, pos.y + 42, 132, 25);
      bgG.lineStyle(3, b.padRing, 0.98);
      bgG.strokeEllipse(pos.x, pos.y + 42, 132, 25);
      bgG.lineStyle(1.5, b.padRing, 0.55);
      bgG.strokeEllipse(pos.x, pos.y + 42, 104, 17);
    });
  }

  function buildAmbient(scene, layer, w, h, horizon, enemyIdx) {
    layer.removeAll(true);
    const b = BIOMES[(Number(enemyIdx) || 0) % BIOMES.length];

    if (!b.night) {
      [0.2, 0.68].forEach((rx, i) => {
        const cloud = scene.add.ellipse(w * rx, h * (0.17 + i * 0.06), 94 + i * 20, 24, 0xffffff, 0.78);
        layer.add(cloud);
        scene.tweens.add({
          targets: cloud,
          x: cloud.x + (i === 0 ? 38 : -38),
          duration: 4200 + i * 900,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      });
    }

    for (let i = 0; i < 8; i++) {
      const orb = scene.add.circle(
        28 + ((i * 89) % Math.max(120, w - 56)),
        horizon - 14 + ((i * 27) % Math.max(50, h - horizon - 10)),
        2.6,
        b.sparkHex,
        0.8,
      );
      layer.add(orb);
      scene.tweens.add({
        targets: orb,
        y: orb.y - 22,
        alpha: 0.2,
        duration: 1350 + i * 210,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  function burstImpact(scene, x, y, colorHex, isBig) {
    const ring = scene.add.circle(x, y, 12).setStrokeStyle(3.5, colorHex, 1).setDepth(22);
    scene.tweens.add({
      targets: ring,
      scale: isBig ? 4.8 : 2.9,
      alpha: 0,
      duration: 360,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    const count = isBig ? 18 : 10;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count;
      const dist = (isBig ? 64 : 38) + (i % 3) * 12;
      const p = scene.add.circle(x, y, isBig ? 5 : 3.5, i % 2 === 0 ? colorHex : 0xfef08a).setDepth(23);
      scene.tweens.add({
        targets: p,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist,
        scale: 0.15,
        alpha: 0,
        duration: 410,
        ease: 'Quad.easeOut',
        onComplete: () => p.destroy(),
      });
    }
  }

  function playUltimateFX(scene, species, w, h, targetPos, onImpact) {
    const dim = scene.add.rectangle(w * 0.5, h * 0.5, w, h, 0x090d16, 0.45).setDepth(19);
    const title = scene.add.text(w * 0.5, h * 0.26, `⚡ ${species.ultName || 'ULTIMATE'}!`, {
      fontFamily: 'Fredoka, sans-serif',
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#fde047',
      stroke: '#0f172a',
      strokeThickness: 5,
    }).setOrigin(0.5).setDepth(27);

    for (let i = 0; i < 4; i++) {
      const startX = targetPos.x - 130 + i * 32;
      const meteor = scene.add.circle(startX, -20 - i * 28, 17, species.projHex).setStrokeStyle(3, 0xfef08a).setDepth(24);
      scene.tweens.add({
        targets: meteor,
        x: targetPos.x + (i - 1.5) * 14,
        y: targetPos.y - 6,
        duration: 310 + i * 55,
        ease: 'Quad.easeIn',
        onComplete: () => {
          meteor.destroy();
          burstImpact(scene, targetPos.x, targetPos.y - 8, species.projHex, true);
          if (i === 3) {
            dim.destroy();
            title.destroy();
            if (onImpact) onImpact();
          }
        },
      });
    }
  }

  function celebrateVictory(scene, w, h) {
    const palette = [0xfacc15, 0x2dd4bf, 0xf43f5e, 0x38bdf8, 0xa855f7];
    for (let i = 0; i < 28; i++) {
      const sx = w * 0.15 + ((i * 37) % Math.max(120, Math.round(w * 0.7)));
      const conf = scene.add
        .rectangle(sx, -10, 7, 12, palette[i % palette.length])
        .setDepth(28)
        .setRotation(i * 0.4);
      scene.tweens.add({
        targets: conf,
        y: h + 16,
        x: sx + ((i % 2 === 0 ? 1 : -1) * 30),
        rotation: conf.rotation + 4,
        duration: 920 + (i % 5) * 130,
        ease: 'Quad.easeIn',
        onComplete: () => conf.destroy(),
      });
    }
  }

  window.PetArenaFX = {
    drawBiome,
    buildAmbient,
    burstImpact,
    playUltimateFX,
    celebrateVictory,
  };
})();
