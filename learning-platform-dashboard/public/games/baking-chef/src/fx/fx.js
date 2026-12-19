(function (root) {
  'use strict';

  function reduceMotion() {
    return Boolean(root.ChefBC.appStore && root.ChefBC.appStore.state.settings.reduceMotion);
  }

  function squashStretch(scene, target, scaleX, scaleY) {
    if (!scene || !target || !scene.tweens || reduceMotion()) return;
    scene.tweens.killTweensOf(target, 'scaleX,scaleY');
    const sx = target.scaleX || 1;
    const sy = target.scaleY || 1;
    scene.tweens.add({
      targets: target,
      scaleX: sx * (scaleX || 1.14),
      scaleY: sy * (scaleY || 0.88),
      duration: 95,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => { if (target && target.scene) target.setScale(sx, sy); },
    });
  }

  function shakeSoft(scene, target, amplitude) {
    if (!scene || !target || !scene.tweens || reduceMotion()) return;
    const baseX = target.x;
    const amp = amplitude || 8;
    scene.tweens.add({
      targets: target,
      x: baseX - amp,
      duration: 55,
      yoyo: true,
      repeat: 2,
      onComplete: () => { if (target && target.scene) target.x = baseX; },
    });
  }

  function popIn(scene, targets, staggerMs) {
    const list = Array.isArray(targets) ? targets : [targets];
    list.forEach((t, i) => {
      if (!t || !scene.tweens) return;
      if (reduceMotion()) { t.setAlpha(1); return; }
      const sx = t.scaleX || 1;
      const sy = t.scaleY || 1;
      t.setScale(sx * 0.84, sy * 0.84).setAlpha(0);
      scene.tweens.add({
        targets: t,
        scaleX: sx,
        scaleY: sy,
        alpha: 1,
        duration: 260,
        delay: (staggerMs || 50) * i,
        ease: 'Back.easeOut',
      });
    });
  }

  function burstStars(scene, x, y, colorHex, count, fxFrame) {
    if (!scene || !scene.add || reduceMotion()) return;
    const n = Math.min(18, count || 10);
    const hasProps = scene.textures && scene.textures.exists('props');
    const aScale = root.ChefBC.atlasScale || 1;
    const frame = fxFrame || 'fx_sparkle';

    for (let i = 0; i < n; i++) {
      const ang = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.35;
      const dist = 42 + Math.random() * 72;
      let p;
      if (hasProps && scene.textures.get('props').has(frame)) {
        p = scene.add.image(x, y, 'props', frame)
          .setScale((0.26 + Math.random() * 0.22) * aScale)
          .setDepth(500);
      } else {
        p = scene.add.circle(x, y, 4 + Math.random() * 4, colorHex || 0xffc83d, 1)
          .setStrokeStyle(2, 0x3b1f14, 0.7)
          .setDepth(500);
      }
      scene.tweens.add({
        targets: p,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist - 14,
        angle: (Math.random() - 0.5) * 90,
        alpha: 0,
        scale: p.scaleX * 0.35,
        duration: 540 + Math.random() * 200,
        ease: 'Cubic.easeOut',
        onComplete: () => p.destroy(),
      });
    }
  }

  function floatText(scene, x, y, text, color) {
    if (!scene || !scene.add) return;
    const lbl = scene.add.text(x, y, text, {
      fontFamily: 'Fredoka, Nunito, sans-serif',
      fontSize: '24px',
      fontStyle: 'bold',
      color: color || '#3B1F14',
      stroke: '#FFF4E0',
      strokeThickness: 5,
    }).setOrigin(0.5).setDepth(520);
    scene.tweens.add({
      targets: lbl,
      y: y - 48,
      alpha: 0,
      duration: 860,
      ease: 'Cubic.easeOut',
      onComplete: () => lbl.destroy(),
    });
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.fx = { squashStretch, shakeSoft, popIn, burstStars, floatText };
})(typeof window !== 'undefined' ? window : globalThis);
