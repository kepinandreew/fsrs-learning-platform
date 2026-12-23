// Reusable Pet Renderer Container: Sprite + Evolution Stage + Equipped Hat + Aura Overlay
import { getEvolutionInfo } from '../logic/evolution.js';

export function resolvePetTexture(scene, speciesId = 'fire', stage = 1, pose = 'idle') {
  const baseName = speciesId === 'water' ? 'aquamon' : speciesId === 'leaf' ? 'leafmon' : 'ignimon';
  const candidates = [
    `${baseName}_lv${stage}_${pose}`,
    `${baseName}_lv${stage}_idle`,
    `${baseName}_lv1_${pose}`,
    `${baseName}_lv1_idle`,
    `ignimon_lv${stage}_${pose}`,
    `ignimon_lv1_${pose}`,
    'ignimon_lv1_idle',
  ];
  return candidates.find((k) => scene.textures.exists(k)) || 'ignimon_lv1_idle';
}

export function drawHatGraphics(g, hatId, topY = -95, hatScale = 1) {
  g.clear();
  g.setScale(hatScale);
  if (!hatId || hatId === 'none') return;
  const scaledTopY = topY / hatScale;
  if (hatId === 'wizard') {
    g.fillStyle(0x5b21b6, 1).lineStyle(3, 0x1e1b4b, 1);
    g.fillEllipse(0, scaledTopY + 6, 80, 18).strokeEllipse(0, scaledTopY + 6, 80, 18);
    g.fillTriangle(-29, scaledTopY + 4, 0, scaledTopY - 46, 29, scaledTopY + 4).strokeTriangle(-29, scaledTopY + 4, 0, scaledTopY - 46, 29, scaledTopY + 4);
    g.fillStyle(0xfacc15, 1).fillRect(-23, scaledTopY - 5, 46, 8);
  } else if (hatId === 'crown') {
    g.fillStyle(0xfacc15, 1).lineStyle(3, 0x78350f, 1);
    g.fillPoints([
      { x: -28, y: scaledTopY + 8 }, { x: -24, y: scaledTopY - 24 }, { x: -9, y: scaledTopY - 10 },
      { x: 0, y: scaledTopY - 30 }, { x: 9, y: scaledTopY - 10 }, { x: 24, y: scaledTopY - 24 }, { x: 28, y: scaledTopY + 8 },
    ], true).strokePath();
    g.fillStyle(0xef4444, 1).fillCircle(0, scaledTopY - 8, 5);
  } else if (hatId === 'shades') {
    const eyeY = Math.round(scaledTopY * 0.14);
    g.fillStyle(0x0f172a, 0.95).lineStyle(3, 0x38bdf8, 1);
    g.fillRoundedRect(-44, eyeY - 14, 38, 24, 7).strokeRoundedRect(-44, eyeY - 14, 38, 24, 7);
    g.fillRoundedRect(8, eyeY - 14, 38, 24, 7).strokeRoundedRect(8, eyeY - 14, 38, 24, 7);
    g.lineStyle(4, 0x38bdf8, 1).lineBetween(-6, eyeY - 3, 8, eyeY - 3);
  } else if (hatId === 'halo') {
    g.lineStyle(6, 0xfde047, 0.95).strokeEllipse(0, scaledTopY - 20, 64, 15);
    g.fillStyle(0xfef08a, 1).fillCircle(-35, scaledTopY - 13, 4).fillCircle(35, scaledTopY - 13, 4);
  } else if (hatId === 'pirate') {
    g.fillStyle(0x1e293b, 1).lineStyle(3, 0xfacc15, 1);
    g.fillRoundedRect(-40, scaledTopY - 24, 80, 32, 13).strokeRoundedRect(-40, scaledTopY - 24, 80, 32, 13);
    g.fillStyle(0xfacc15, 1).fillCircle(0, scaledTopY - 8, 6.5);
  }
}

export function createPetAvatar(scene, {
  x = 0,
  y = 0,
  speciesId = 'fire',
  exp = 0,
  hatId = 'none',
  auraId = 'aura_none',
  pose = 'idle',
  maxSize = 260,
} = {}) {
  const wrap = scene.add.container(x, y);
  const auraRing = scene.add.circle(0, 12, maxSize * 0.42, 0xfde047, 0).setStrokeStyle(0, 0xffffff, 0);
  const spr = scene.add.image(0, 0, 'ignimon_lv1_idle');
  const hatG = scene.add.graphics();
  const poseG = scene.add.graphics();
  wrap.add([auraRing, spr, hatG, poseG]);

  function apply({ nextSpecies = speciesId, nextExp = exp, nextHat = hatId, nextAura = auraId, nextPose = pose } = {}) {
    speciesId = nextSpecies;
    exp = nextExp;
    hatId = nextHat;
    auraId = nextAura;
    pose = nextPose;

    const evo = getEvolutionInfo(exp, speciesId);
    const texKey = resolvePetTexture(scene, speciesId, evo.stage, pose);
    const hasUniqueEvoTex = texKey.includes(`_lv${evo.stage}_`);
    spr.setTexture(texKey);

    const stageBoost = hasUniqueEvoTex ? 1.0 + (evo.stage - 1) * 0.08 : Math.min(1.16, evo.scale);
    const baseScale = Math.min(maxSize / spr.width, maxSize / spr.height) * stageBoost;
    spr.setScale(baseScale);

    // Aura styling
    const auraColors = {
      aura_spark: 0xfde047,
      aura_flame: 0xf97316,
      aura_aqua: 0x38bdf8,
    };
    const aHex = auraColors[auraId] || (evo.stage >= 3 ? evo.sparkHex : 0);
    if (aHex) {
      auraRing.setFillStyle(aHex, 0.22).setStrokeStyle(4, aHex, 0.85).setVisible(true);
    } else {
      auraRing.setVisible(false);
    }

    const dispH = spr.height * baseScale;
    const hatScale = Math.max(0.58, Math.min(0.95, dispH / 220));
    drawHatGraphics(hatG, hatId, -Math.round(dispH * 0.39), hatScale);

    poseG.clear();
    spr.setAngle(0).clearTint();
    if (pose === 'attack' && texKey.endsWith('_idle')) {
      spr.setAngle(-5);
      poseG.lineStyle(4, 0xfde047, 0.9).strokeCircle(Math.round(maxSize * 0.28), -12, 16);
      poseG.fillStyle(0xfef08a, 0.9).fillCircle(Math.round(maxSize * 0.31), -12, 6);
    } else if (pose === 'hurt' && texKey.endsWith('_idle')) {
      spr.setAngle(7).setTint(0xfda4af);
      poseG.lineStyle(4, 0xfacc15, 0.95).strokeEllipse(0, -Math.round(dispH * 0.50), 54, 14);
      poseG.fillStyle(0xfde047, 1).fillCircle(-24, -Math.round(dispH * 0.50), 4).fillCircle(24, -Math.round(dispH * 0.50), 4);
    } else if (pose === 'happy' && texKey.endsWith('_idle')) {
      poseG.fillStyle(0xfef08a, 0.95).fillCircle(-Math.round(maxSize * 0.26), -Math.round(dispH * 0.32), 5);
      poseG.fillCircle(Math.round(maxSize * 0.28), -Math.round(dispH * 0.36), 6);
    }
  }

  apply();
  wrap.setPose = (p) => apply({ nextPose: p });
  wrap.updatePet = apply;
  wrap.sprite = spr;
  return wrap;
}

export function createIslandDecor(scene, decorId, x, y, scale = 1) {
  const wrap = scene.add.container(x, y).setScale(scale);
  if (!decorId || decorId === 'decor_none') return wrap;
  const g = scene.add.graphics();
  if (decorId === 'decor_lantern') {
    g.fillStyle(0x78350f, 1).fillRect(-6, -42, 12, 84);
    g.fillRect(-6, -42, 34, 8);
    g.fillStyle(0xfef08a, 0.95).lineStyle(3, 0x78350f, 1);
    g.fillRoundedRect(14, -30, 24, 32, 8).strokeRoundedRect(14, -30, 24, 32, 8);
    g.fillStyle(0xfde047, 0.25).fillCircle(26, -14, 24);
  } else if (decorId === 'decor_fountain') {
    g.fillStyle(0xe2e8f0, 1).lineStyle(3, 0x475569, 1);
    g.fillEllipse(0, 18, 86, 30).strokeEllipse(0, 18, 86, 30);
    g.fillStyle(0x38bdf8, 0.85).fillEllipse(0, 15, 70, 20);
    g.fillStyle(0xbae6fd, 0.95).fillTriangle(-12, 14, 0, -28, 12, 14);
  } else if (decorId === 'decor_camp') {
    g.fillStyle(0xf97316, 1).lineStyle(3, 0x2d1b12, 1);
    g.fillTriangle(-44, 30, 0, -34, 44, 30).strokeTriangle(-44, 30, 0, -34, 44, 30);
    g.fillStyle(0xfef08a, 1).fillTriangle(-14, 30, 0, -4, 14, 30);
  } else if (decorId === 'decor_sakura') {
    g.fillStyle(0x78350f, 1).fillRect(-8, -10, 16, 48);
    g.fillStyle(0xf9a8d4, 1).lineStyle(3, 0x9d174d, 0.65);
    g.fillCircle(0, -32, 34).strokeCircle(0, -32, 34);
    g.fillCircle(-24, -18, 22).fillCircle(24, -18, 22);
    g.fillStyle(0xfef08a, 1).fillCircle(-12, -36, 4).fillCircle(14, -24, 4);
  }
  wrap.add(g);
  return wrap;
}
