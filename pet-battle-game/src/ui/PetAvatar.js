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

export function drawHatGraphics(g, hatId, topY = -95) {
  g.clear();
  if (!hatId || hatId === 'none') return;
  if (hatId === 'wizard') {
    g.fillStyle(0x5b21b6, 1).lineStyle(3, 0x1e1b4b, 1);
    g.fillEllipse(0, topY + 6, 84, 20).strokeEllipse(0, topY + 6, 84, 20);
    g.fillTriangle(-32, topY + 4, 0, topY - 56, 32, topY + 4).strokeTriangle(-32, topY + 4, 0, topY - 56, 32, topY + 4);
    g.fillStyle(0xfacc15, 1).fillRect(-26, topY - 5, 52, 9);
  } else if (hatId === 'crown') {
    g.fillStyle(0xfacc15, 1).lineStyle(3, 0x78350f, 1);
    g.fillPoints([
      { x: -30, y: topY + 8 }, { x: -26, y: topY - 26 }, { x: -10, y: topY - 10 },
      { x: 0, y: topY - 34 }, { x: 10, y: topY - 10 }, { x: 26, y: topY - 26 }, { x: 30, y: topY + 8 },
    ], true).strokePath();
    g.fillStyle(0xef4444, 1).fillCircle(0, topY - 8, 5);
  } else if (hatId === 'shades') {
    const eyeY = Math.round(topY * 0.14);
    g.fillStyle(0x0f172a, 0.95).lineStyle(3, 0x38bdf8, 1);
    g.fillRoundedRect(-44, eyeY - 14, 38, 24, 7).strokeRoundedRect(-44, eyeY - 14, 38, 24, 7);
    g.fillRoundedRect(8, eyeY - 14, 38, 24, 7).strokeRoundedRect(8, eyeY - 14, 38, 24, 7);
    g.lineStyle(4, 0x38bdf8, 1).lineBetween(-6, eyeY - 3, 8, eyeY - 3);
  } else if (hatId === 'halo') {
    g.lineStyle(6, 0xfde047, 0.95).strokeEllipse(0, topY - 24, 68, 16);
    g.fillStyle(0xfef08a, 1).fillCircle(-38, topY - 16, 4).fillCircle(38, topY - 16, 4);
  } else if (hatId === 'pirate') {
    g.fillStyle(0x1e293b, 1).lineStyle(3, 0xfacc15, 1);
    g.fillRoundedRect(-42, topY - 26, 84, 34, 14).strokeRoundedRect(-42, topY - 26, 84, 34, 14);
    g.fillStyle(0xfacc15, 1).fillCircle(0, topY - 9, 7);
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
  wrap.add([auraRing, spr, hatG]);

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

    const stageBoost = hasUniqueEvoTex ? 1.0 + (evo.stage - 1) * 0.12 : Math.min(1.22, evo.scale);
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
    drawHatGraphics(hatG, hatId, -Math.round(dispH * 0.44));
  }

  apply();
  wrap.setPose = (p) => apply({ nextPose: p });
  wrap.updatePet = apply;
  wrap.sprite = spr;
  return wrap;
}
