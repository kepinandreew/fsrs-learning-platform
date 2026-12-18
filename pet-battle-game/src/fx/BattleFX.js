// Candy-Fantasy Toon Juice & Visual FX (Particles, Damage Numbers, Hit-Stop, Fever Border, 1.5s Ultimate Cinematic)
import { PALETTE, FONTS } from '../data/palette.js';
import { gameStore } from '../core/store.js';

function shouldReduceMotion() {
  return gameStore.state.client?.settings?.reduceMotion === 1;
}

export function burstParticles(scene, x, y, colorHex = 0xfde047, count = 16, radiusMax = 95) {
  const safeCount = shouldReduceMotion() ? Math.min(6, count) : Math.min(32, count);
  for (let i = 0; i < safeCount; i++) {
    const ang = (Math.PI * 2 * i) / safeCount + (Math.random() - 0.5) * 0.35;
    const dist = radiusMax * (0.45 + Math.random() * 0.65);
    const r = 4 + Math.random() * 6;
    const p = scene.add.circle(x, y, r, i % 3 === 0 ? 0xffffff : colorHex, 0.95).setDepth(55);
    scene.tweens.add({
      targets: p,
      x: x + Math.cos(ang) * dist,
      y: y + Math.sin(ang) * dist - 12,
      scale: 0.1,
      alpha: 0,
      duration: 340 + Math.random() * 200,
      ease: 'Cubic.easeOut',
      onComplete: () => p.destroy(),
    });
  }
}

export function spawnDamagePopup(scene, x, y, mainText, subText = '', color = '#FDE047') {
  const wrap = scene.add.container(x, y).setDepth(75);
  const big = scene.add.text(0, 0, mainText, {
    fontFamily: FONTS.display,
    fontSize: '36px',
    fontStyle: 'bold',
    color,
    stroke: PALETTE.css.toonBrown,
    strokeThickness: 7,
  }).setOrigin(0.5);
  wrap.add(big);

  if (subText) {
    const sub = scene.add.text(0, -32, subText, {
      fontFamily: FONTS.display,
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#FFFFFF',
      stroke: PALETTE.css.toonBrown,
      strokeThickness: 5,
    }).setOrigin(0.5);
    wrap.add(sub);
  }

  wrap.setScale(0.4);
  scene.tweens.add({
    targets: wrap,
    scaleX: 1.12,
    scaleY: 1.12,
    y: y - 24,
    duration: 160,
    ease: 'Back.easeOut',
    onComplete: () => {
      scene.tweens.add({
        targets: wrap,
        scaleX: 1.0,
        scaleY: 1.0,
        y: y - 68,
        alpha: 0,
        duration: 620,
        ease: 'Cubic.easeIn',
        onComplete: () => wrap.destroy(),
      });
    },
  });
}

export function playElementAttackFX(scene, {
  fromX,
  fromY,
  toX,
  toY,
  primaryHex = 0xff8a1e,
  sparkHex = 0xfde047,
  ultName = 'METEOR MATAHARI',
  isCrit = false,
  isUlt = false,
  onImpact,
}) {
  const reduce = shouldReduceMotion();
  if (isUlt) {
    playUltimateCinematic(scene, { fromX, fromY, toX, toY, primaryHex, sparkHex, ultName, reduce, onImpact });
    return;
  }

  // Layered multi-orb elemental projectile with sparkling comet trail
  const coreRadius = isCrit ? 22 : 16;
  const glow = scene.add.circle(fromX, fromY, coreRadius * 1.65, sparkHex, 0.45).setDepth(48);
  const orb = scene.add.circle(fromX, fromY, coreRadius, primaryHex, 1).setStrokeStyle(3, 0xffffff).setDepth(49);

  const trailTimer = scene.time.addEvent({
    delay: 26,
    repeat: 9,
    callback: () => {
      if (!orb.active) return;
      const t = scene.add.circle(
        orb.x + (Math.random() - 0.5) * 14,
        orb.y + (Math.random() - 0.5) * 14,
        isCrit ? 8 : 5,
        sparkHex,
        0.85,
      ).setDepth(47);
      scene.tweens.add({ targets: t, scale: 0.1, alpha: 0, duration: 190, onComplete: () => t.destroy() });
    },
  });

  scene.tweens.add({
    targets: [orb, glow],
    x: toX,
    y: toY,
    duration: 260,
    ease: 'Quad.easeIn',
    onComplete: () => {
      trailTimer.remove(false);
      orb.destroy();
      glow.destroy();

      // Shockwave ring + starburst
      const ring = scene.add.circle(toX, toY, 18, sparkHex, 0).setStrokeStyle(6, 0xffffff, 0.95).setDepth(54);
      scene.tweens.add({
        targets: ring,
        scale: isCrit ? 4.2 : 2.8,
        alpha: 0,
        duration: 260,
        onComplete: () => ring.destroy(),
      });
      burstParticles(scene, toX, toY, primaryHex, isCrit ? 24 : 14, isCrit ? 120 : 80);

      if (!reduce) {
        scene.cameras.main.shake(isCrit ? 200 : 120, isCrit ? 0.015 : 0.009);
      }
      // 60ms dramatic hit-stop before resolving damage
      scene.time.delayedCall(60, () => {
        if (scene?._alive !== false && onImpact) onImpact();
      });
    },
  });
}

function playUltimateCinematic(scene, { fromX, fromY, toX, toY, primaryHex, sparkHex, ultName, reduce, onImpact }) {
  const { width, height } = scene.scale;
  const cine = scene.add.container(0, 0).setDepth(85);

  const dim = scene.add.rectangle(width / 2, height / 2, width, height, 0x090d16, 0.65);
  const bannerBg = scene.add.rectangle(-width, height * 0.28, width * 1.1, 84, primaryHex, 0.96)
    .setStrokeStyle(5, 0xfef08a);
  const bannerTxt = scene.add.text(-width, height * 0.28, `⚡ ULTIMATE: ${ultName.toUpperCase()}!!`, {
    fontFamily: FONTS.display,
    fontSize: '32px',
    fontStyle: 'bold',
    color: '#FFFFFF',
    stroke: PALETTE.css.toonBrown,
    strokeThickness: 6,
  }).setOrigin(0.5);

  cine.add([dim, bannerBg, bannerTxt]);
  burstParticles(scene, fromX, fromY, sparkHex, 26, 130);

  // Slide in skill banner (0 -> 350ms), hold (350 -> 950ms), slam giant meteor beam (950 -> 1450ms)
  scene.tweens.add({
    targets: [bannerBg, bannerTxt],
    x: width / 2,
    duration: 280,
    ease: 'Back.easeOut',
  });

  scene.time.delayedCall(920, () => {
    if (scene?._alive === false) return;
    scene.tweens.add({ targets: [bannerBg, bannerTxt], alpha: 0, duration: 180 });
    const meteor = scene.add.circle(fromX, fromY - 120, 44, sparkHex, 1)
      .setStrokeStyle(8, primaryHex)
      .setDepth(86);
    cine.add(meteor);

    scene.tweens.add({
      targets: meteor,
      x: toX,
      y: toY,
      scale: 1.45,
      duration: 360,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        cine.destroy();
        if (scene?._alive === false) return;
        burstParticles(scene, toX, toY, sparkHex, 32, 165);
        const wave = scene.add.circle(toX, toY, 26, 0xffffff, 0).setStrokeStyle(9, sparkHex, 1).setDepth(70);
        scene.tweens.add({ targets: wave, scale: 5.5, alpha: 0, duration: 380, onComplete: () => wave.destroy() });
        if (!reduce) {
          scene.cameras.main.shake(300, 0.022);
          scene.cameras.main.flash(140, 255, 244, 180, false);
        }
        scene.time.delayedCall(80, () => {
          if (scene?._alive !== false && onImpact) onImpact();
        });
      },
    });
  });
}
