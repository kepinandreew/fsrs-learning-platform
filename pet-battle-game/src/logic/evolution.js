// Pure Evolution Logic — Strictly 3 Stages (Lv.1..Lv.3, No Lv.4 per Locked Plan §1.2 & §7)
import { SPECIES, EVOLUTION_THRESHOLDS } from '../data/species.js';

export function getEvolutionInfo(exp = 0, speciesId = 'fire') {
  const safeExp = Math.max(0, Math.floor(Number(exp) || 0));
  const sp = SPECIES[speciesId] || SPECIES.fire;

  let tier = EVOLUTION_THRESHOLDS[0];
  for (const t of EVOLUTION_THRESHOLDS) {
    if (safeExp >= t.minExp) tier = t;
  }

  const stageMeta = sp.stages[tier.stage - 1] || sp.stages[0];
  const span = Math.max(1, tier.nextExp - tier.minExp);
  const progressPct = tier.stage === 3 && safeExp >= tier.nextExp
    ? 100
    : Math.min(100, Math.max(4, Math.round(((safeExp - tier.minExp) / span) * 100)));

  return {
    speciesId: sp.id,
    element: sp.element,
    ultName: sp.ultName,
    primaryHex: sp.primaryHex,
    sparkHex: sp.sparkHex,
    auraHex: sp.auraHex,
    stage: tier.stage,
    baseAtk: tier.baseAtk,
    minExp: tier.minExp,
    nextExp: tier.nextExp,
    progressPct,
    name: stageMeta.name,
    title: stageMeta.title,
    scale: stageMeta.scale,
    spritePrefix: stageMeta.spritePrefix,
  };
}
