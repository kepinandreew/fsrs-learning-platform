// "Penguji Cerdas" — Smart FSRS Battle Question Selector (Locked Plan §5)
// Quota for 7 questions: P=3 (Priority weak/due), V=3 (Verification spot-check of GOOD/EASY), F=1 (Free).
// Never pulls NEW cards unless non-NEW pool is exhausted (flags `fallback_new`).
// Max 1 question per sourceFlashcardId per session; avoids 30-minute cooldown items when alternatives exist.

function shuffleWithRng(arr, rng = Math.random) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function weightedSampleOne(candidates, rng = Math.random) {
  const totalW = candidates.reduce((s, c) => s + (c.weight || 1), 0);
  let roll = rng() * totalW;
  for (let i = 0; i < candidates.length; i++) {
    roll -= candidates[i].weight || 1;
    if (roll <= 0) return i;
  }
  return candidates.length - 1;
}

function classifyCandidate(mc, cardMap) {
  const fcId = mc.sourceFlashcardId || null;
  if (!fcId || !cardMap.has(fcId)) {
    return { group: 'F', weight: 1, lastClaim: null, stability: 0 };
  }
  const entry = cardMap.get(fcId);
  const card = entry?.card;
  if (!card || card.state === 'NEW') {
    return { group: 'NEW', weight: 1, lastClaim: null, stability: 0 };
  }
  const { lastRating, state, isDue, stability = 0 } = card;
  const isWeakOrDue =
    lastRating === 'AGAIN' ||
    lastRating === 'HARD' ||
    state === 'LEARNING' ||
    state === 'RELEARNING' ||
    Boolean(isDue);

  if (isWeakOrDue) {
    const urgency = lastRating === 'AGAIN' ? 2.0 : lastRating === 'HARD' ? 1.5 : 1.2;
    return { group: 'P', weight: urgency, lastClaim: lastRating || null, stability: Number(stability) || 0 };
  }

  if ((lastRating === 'GOOD' || lastRating === 'EASY') && state === 'REVIEW' && !isDue) {
    const s = Math.max(0, Number(stability) || 0);
    const weight = (1 + Math.log(1 + s)) * (lastRating === 'EASY' ? 1.5 : 1.0);
    return { group: 'V', weight, lastClaim: lastRating, stability: s };
  }

  return { group: 'F', weight: 1, lastClaim: lastRating || null, stability: Number(stability) || 0 };
}

export function selectSmartBattleQuestions({
  items = [],
  dueData = null,
  recentAnsweredIds = new Set(),
  targetCount = 7,
  rng = Math.random,
}) {
  const mcItems = items.filter(
    (i) => i && i.type === 'MULTIPLE_CHOICE' && i.isActive !== false && Array.isArray(i.choices) && i.choices.length >= 2,
  );
  if (mcItems.length === 0) {
    return { questions: [], summary: { total: 0, P: 0, V: 0, F: 0, NEW: 0, fallbackFlag: null } };
  }

  const cooldownSet = recentAnsweredIds instanceof Set ? recentAnsweredIds : new Set(recentAnsweredIds || []);
  const hasDueQueue = Boolean(dueData && Array.isArray(dueData.deckQueue) && dueData.deckQueue.length > 0);

  if (!hasDueQueue) {
    const fresh = shuffleWithRng(mcItems.filter((m) => !cooldownSet.has(m.id)), rng);
    const stale = shuffleWithRng(mcItems.filter((m) => cooldownSet.has(m.id)), rng);
    const picked = [];
    const usedKeys = new Set();
    for (const m of [...fresh, ...stale]) {
      const key = m.sourceFlashcardId ? `fc:${m.sourceFlashcardId}` : `mc:${m.id}`;
      if (usedKeys.has(key)) continue;
      usedKeys.add(key);
      picked.push({
        ...m,
        _meta: { group: 'F', lastClaim: null, stability: 0, fallbackFlag: 'fallback_random' },
      });
      if (picked.length >= targetCount) break;
    }
    return {
      questions: shuffleWithRng(picked, rng),
      summary: { total: picked.length, P: 0, V: 0, F: picked.length, NEW: 0, fallbackFlag: 'fallback_random' },
    };
  }

  const cardMap = new Map();
  for (const entry of dueData.deckQueue) {
    const id = entry?.item?.id;
    if (id) cardMap.set(id, entry);
  }

  // Group candidates and deduplicate per sourceFlashcardId (preferring non-cooldown items)
  const pools = { P: [], V: [], F: [], NEW: [] };
  const shuffledMc = shuffleWithRng(mcItems, rng);
  for (const mc of shuffledMc) {
    const info = classifyCandidate(mc, cardMap);
    pools[info.group].push({
      mc,
      dedupKey: mc.sourceFlashcardId ? `fc:${mc.sourceFlashcardId}` : `mc:${mc.id}`,
      inCooldown: cooldownSet.has(mc.id),
      ...info,
    });
  }

  const usedKeys = new Set();
  const picked = [];

  function drawFromPool(groupName, count, fallbackFlag = null) {
    let drawn = 0;
    while (drawn < count) {
      const available = pools[groupName].filter((c) => !usedKeys.has(c.dedupKey));
      if (available.length === 0) break;
      const nonCooldown = available.filter((c) => !c.inCooldown);
      const bucket = nonCooldown.length > 0 ? nonCooldown : available;
      const idx = weightedSampleOne(bucket, rng);
      const chosen = bucket[idx];
      usedKeys.add(chosen.dedupKey);
      picked.push({
        ...chosen.mc,
        _meta: {
          group: groupName,
          lastClaim: chosen.lastClaim,
          stability: chosen.stability,
          fallbackFlag,
        },
      });
      drawn++;
    }
    return drawn;
  }

  // Quota: P=3, V=3, F=1 (for targetCount=7), preserving V >= 2 whenever V has >= 2 unique flashcards (§5)
  const uniqueVCount = new Set(pools.V.map((c) => c.dedupKey)).size;
  const vQuota = targetCount >= 7 ? 3 : uniqueVCount >= 2 ? Math.min(targetCount, Math.max(2, Math.floor(targetCount * 0.4))) : Math.min(1, targetCount);
  const pQuota = Math.max(0, Math.min(targetCount - vQuota, targetCount >= 7 ? 3 : Math.ceil((targetCount - vQuota) * 0.75)));
  const fQuota = Math.max(0, targetCount - vQuota - pQuota);

  drawFromPool('V', vQuota);
  drawFromPool('P', pQuota);
  drawFromPool('F', fQuota);

  // Fill any remaining slots from non-NEW pools (P -> V -> F)
  for (const g of ['P', 'V', 'F']) {
    if (picked.length >= targetCount) break;
    drawFromPool(g, targetCount - picked.length);
  }

  // Only dip into NEW if non-NEW pools could not fill targetCount
  let sessionFallback = null;
  if (picked.length < targetCount) {
    const addedNew = drawFromPool('NEW', targetCount - picked.length, 'fallback_new');
    if (addedNew > 0) sessionFallback = 'fallback_new';
  }

  const counts = { P: 0, V: 0, F: 0, NEW: 0 };
  for (const q of picked) counts[q._meta.group] = (counts[q._meta.group] || 0) + 1;

  return {
    questions: shuffleWithRng(picked, rng),
    summary: { total: picked.length, ...counts, fallbackFlag: sessionFallback },
  };
}

export function computeHonestyReport(events = []) {
  const spotChecks = events.filter((e) => e.kind === 'battle_quiz' && e.group === 'V' && !e.timeout);
  const total = spotChecks.length;
  const proven = spotChecks.filter((e) => Boolean(e.isCorrect)).length;
  const byClaim = { GOOD: { total: 0, proven: 0 }, EASY: { total: 0, proven: 0 } };
  for (const e of spotChecks) {
    const k = e.lastClaim === 'EASY' ? 'EASY' : 'GOOD';
    byClaim[k].total += 1;
    if (e.isCorrect) byClaim[k].proven += 1;
  }
  return {
    totalSpotChecks: total,
    provenCount: proven,
    overclaimCount: total - proven,
    honestyIndexPct: total > 0 ? Math.round((proven / total) * 100) : null,
    byClaim,
  };
}
