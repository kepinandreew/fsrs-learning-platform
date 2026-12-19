(function (root) {
  'use strict';

  const cat = root.ChefBC && root.ChefBC.catalog
    ? root.ChefBC.catalog
    : (typeof require === 'function' ? require('../data/catalog.js') : null);
  const cust = root.ChefBC && root.ChefBC.customers
    ? root.ChefBC.customers
    : (typeof require === 'function' ? require('../data/customers.js') : null);

  function hashStr(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function hash6(str) {
    return hashStr(str).toString(36).padStart(6, '0').slice(0, 6);
  }

  function isValidQuiz(it) {
    if (!it || it.type !== 'MULTIPLE_CHOICE') return false;
    if (!it.question || !String(it.question).trim()) return false;
    if (!Array.isArray(it.choices) || it.choices.length < 2 || it.choices.length > 6) return false;
    // Backend client API (/api/items) sengaja menyembunyikan correctIndex agar kunci jawaban aman di server.
    // Validasi rentang hanya bila correctIndex memang dikirim (mis. fixture tes / data lama).
    if (it.correctIndex !== undefined && it.correctIndex !== null) {
      const idx = Number(it.correctIndex);
      if (!Number.isInteger(idx) || idx < 0 || idx >= it.choices.length) return false;
    }
    return true;
  }

  function isValidFlashcard(it) {
    if (!it || it.type !== 'FLASHCARD') return false;
    return Boolean(it.front && String(it.front).trim() && it.back && String(it.back).trim());
  }

  function classifyItems(items) {
    const list = Array.isArray(items) ? items : [];
    const flashcards = [];
    const quizzes = [];
    for (const it of list) {
      if (isValidFlashcard(it)) flashcards.push(it);
      else if (isValidQuiz(it)) quizzes.push(it);
    }
    return { flashcards, quizzes };
  }

  function computeDeckSignature(items) {
    const list = Array.isArray(items) ? items : [];
    const sigSource = list
      .map((i) => `${i.id}:${i.updatedAt || i.createdAt || ''}`)
      .sort()
      .join('|');
    return `${list.length}_${hash6(sigSource)}`;
  }

  function computeDeckCover(deck) {
    const id = (deck && deck.id) || 'default';
    const title = String((deck && deck.title) || 'Topik').trim();
    const h = hashStr(id);
    const palette = cat.DECK_COVER_PALETTES[h % cat.DECK_COVER_PALETTES.length];
    const icon = cat.INGREDIENT_ICONS[(h >>> 4) % cat.INGREDIENT_ICONS.length];
    const words = title.split(/\s+/).filter(Boolean);
    const initials = words.length >= 2
      ? (words[0][0] + words[1][0]).toUpperCase()
      : title.slice(0, 2).toUpperCase();
    return { palette, icon, initials };
  }

  function makeOrderVisuals(orderKey, unlockedCustomers, cakeIdOverride, tintIdxOverride, customerOverride) {
    const h = hashStr(orderKey);
    const cake = cakeIdOverride
      ? cat.getCakeById(cakeIdOverride)
      : cat.CAKE_DESIGNS[h % cat.CAKE_DESIGNS.length];
    const tintIdx = tintIdxOverride !== undefined ? tintIdxOverride : ((h >>> 3) % cake.tintVariants.length);
    const unlocked = Array.isArray(unlockedCustomers) && unlockedCustomers.length > 0
      ? unlockedCustomers
      : cust.STARTER_CUSTOMERS;
    const customerId = (customerOverride && unlocked.includes(customerOverride))
      ? customerOverride
      : unlocked[(h >>> 6) % unlocked.length];
    const baseCoinReward = 25 + ((h >>> 9) % 3) * 5;
    return {
      cakeId: cake.id,
      cakeDesign: cake,
      tintIdx,
      tintHex: cake.tintVariants[tintIdx % cake.tintVariants.length],
      customerId,
      customer: cust.CUSTOMERS[customerId] || cust.CUSTOMERS.bear,
      baseCoinReward,
      seed: h,
    };
  }

  function buildOrderList({ deck, quizzes, flashcards, unlockedCustomers, dueFlashcardIds, localAttemptMap, profile, prevOrderKeys }) {
    const deckId = (deck && deck.id) || 'deck';
    const deckTitle = String((deck && deck.title) || 'Kue').trim();
    const sorted = [...quizzes].sort((a, b) => {
      const ca = String(a.createdAt || '');
      const cb = String(b.createdAt || '');
      if (ca !== cb) return ca < cb ? -1 : 1;
      return String(a.id).localeCompare(String(b.id));
    });

    if (sorted.length === 0) return [];

    const prevSet = new Set(Array.isArray(prevOrderKeys) ? prevOrderKeys : []);
    const fcById = new Map((flashcards || []).map((f) => [f.id, f]));
    const assignedIds = new Set();
    const groups = [];

    // 1. Profil kurasi opsional (mis. deck baking v1 agar bintang lama tetap terbawa)
    if (profile && Array.isArray(profile.curatedOrders)) {
      for (const cur of profile.curatedOrders) {
        const matched = [];
        for (const kw of (cur.keywords || [])) {
          const hit = sorted.find((q) => {
            if (assignedIds.has(q.id)) return false;
            const linked = q.sourceFlashcardId ? fcById.get(q.sourceFlashcardId) : null;
            return (
              (linked && String(linked.front).toLowerCase() === kw.toLowerCase()) ||
              String(q.question).toLowerCase().includes(kw.toLowerCase())
            );
          });
          if (hit) {
            matched.push(hit);
            assignedIds.add(hit.id);
          }
        }
        if (matched.length > 0) {
          groups.push({
            orderKey: cur.orderKey,
            title: cur.title,
            topicTitle: cur.title,
            items: matched,
            cakeId: cur.cakeId,
            tintIdx: cur.tintIdx,
            customerId: cur.customerId,
            quoteOverride: cur.quote,
          });
        }
      }
    }

    const remaining = sorted.filter((q) => !assignedIds.has(q.id));

    if (remaining.length === 1 && groups.length === 0) {
      groups.push({
        orderKey: `ord_${hash6(deckId + ':' + remaining[0].id)}`,
        title: `${deckTitle} (Mini)`,
        topicTitle: deckTitle,
        items: remaining,
        isMini: true,
      });
    } else if (remaining.length > 0) {
      // 2. Pengelompokan berbasis tag topik
      const tagFreq = new Map();
      for (const q of remaining) {
        const tags = Array.isArray(q.tags) ? q.tags : [];
        const seen = new Set();
        for (const rawTag of tags) {
          const norm = String(rawTag || '').trim().toLowerCase();
          if (!norm || seen.has(norm)) continue;
          seen.add(norm);
          tagFreq.set(norm, (tagFreq.get(norm) || 0) + 1);
        }
      }

      const tagBuckets = new Map();
      const untagged = [];
      for (const q of remaining) {
        const tags = Array.isArray(q.tags) ? q.tags.map((t) => String(t || '').trim()).filter(Boolean) : [];
        if (tags.length === 0) {
          untagged.push(q);
          continue;
        }
        // Pilih tag paling populer di deck agar pengelompokan stabil
        let bestTag = tags[0];
        let bestCount = -1;
        for (const t of tags) {
          const c = tagFreq.get(t.toLowerCase()) || 0;
          if (c > bestCount) {
            bestCount = c;
            bestTag = t;
          }
        }
        const key = bestTag.toLowerCase();
        if (!tagBuckets.has(key)) tagBuckets.set(key, { label: bestTag, items: [] });
        tagBuckets.get(key).items.push(q);
      }

      // Hanya tag dengan >= 3 soal jadi pesanan sendiri (maks 20 tag utama)
      const bigTags = [];
      for (const [key, b] of tagBuckets.entries()) {
        if (b.items.length >= 3) bigTags.push({ key, ...b });
        else untagged.push(...b.items);
      }
      bigTags.sort((a, b) => b.items.length - a.items.length || a.key.localeCompare(b.key));
      if (bigTags.length > 20) {
        for (const extra of bigTags.splice(20)) untagged.push(...extra.items);
      }

      for (const tb of bigTags) {
        // Jika satu tag sangat besar (> 10 soal), tetap satu pesanan (nanti pickSessionSteps memilih 5 soal berbobot!)
        groups.push({
          orderKey: `tag_${hash6(deckId + ':tag:' + tb.key)}`,
          title: tb.label,
          topicTitle: tb.label,
          items: tb.items,
        });
      }

      // 3. Soal tanpa tag atau tag kecil -> potong per <= 10 urut createdAt ASC
      if (untagged.length > 0) {
        // Pertahankan urutan stabil createdAt ASC, id ASC
        untagged.sort((a, b) => {
          const ca = String(a.createdAt || '');
          const cb = String(b.createdAt || '');
          if (ca !== cb) return ca < cb ? -1 : 1;
          return String(a.id).localeCompare(String(b.id));
        });

        const chunks = [];
        for (let i = 0; i < untagged.length; i += 10) {
          chunks.push(untagged.slice(i, i + 10));
        }
        if (chunks.length > 1 && chunks[chunks.length - 1].length < 3) {
          const tail = chunks.pop();
          chunks[chunks.length - 1].push(...tail);
        }

        chunks.forEach((chunk, idx) => {
          const firstId = chunk[0].id;
          const label = bigTags.length > 0
            ? (chunks.length === 1 ? 'Aneka Topik' : `Aneka Topik #${idx + 1}`)
            : (chunks.length === 1 ? deckTitle : `${deckTitle} #${idx + 1}`);
          groups.push({
            orderKey: `ord_${hash6(deckId + ':' + firstId)}`,
            title: label,
            topicTitle: label,
            items: chunk,
          });
        });
      }
    }

    const built = groups.map((g) => {
      const vis = makeOrderVisuals(g.orderKey, unlockedCustomers, g.cakeId, g.tintIdx, g.customerId);
      return {
        orderKey: g.orderKey,
        title: g.title,
        topicTitle: g.topicTitle,
        items: g.items,
        stepCount: Math.min(5, g.items.length),
        isMini: Boolean(g.isMini || g.items.length < 2),
        isSpecial: false,
        isNew: prevSet.size > 0 && !prevSet.has(g.orderKey),
        cakeId: vis.cakeId,
        cakeDesign: vis.cakeDesign,
        tintIdx: vis.tintIdx,
        tintHex: vis.tintHex,
        customerId: vis.customerId,
        customer: vis.customer,
        baseCoinReward: vis.baseCoinReward,
        quote: g.quoteOverride || cust.formatOrderQuote(vis.customerId, vis.cakeDesign.shortTitle, g.topicTitle, vis.seed),
      };
    });

    // 4. Selalu tambahkan "Menu Spesial Hari Ini" bila ada >= 1 soal
    const specialSteps = selectPriorityItems(sorted, 5, dueFlashcardIds, localAttemptMap, Math.random);
    const specialVis = makeOrderVisuals(`${deckId}:special`, unlockedCustomers);
    built.push({
      orderKey: '__special__',
      title: 'Menu Spesial Hari Ini',
      topicTitle: deckTitle,
      items: specialSteps,
      allPool: sorted,
      stepCount: specialSteps.length,
      isMini: specialSteps.length < 2,
      isSpecial: true,
      isNew: false,
      cakeId: specialVis.cakeId,
      cakeDesign: specialVis.cakeDesign,
      tintIdx: specialVis.tintIdx,
      tintHex: specialVis.tintHex,
      customerId: specialVis.customerId,
      customer: specialVis.customer,
      baseCoinReward: 35,
      quote: cust.formatOrderQuote(specialVis.customerId, 'Kue Spesial', deckTitle, specialVis.seed),
    });

    return built;
  }

  function selectPriorityItems(pool, count, dueFlashcardIds, localAttemptMap, rng) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const dueSet = new Set(Array.isArray(dueFlashcardIds) ? dueFlashcardIds : []);
    const attempts = localAttemptMap && typeof localAttemptMap === 'object' ? localAttemptMap : {};

    const scored = pool.map((q) => {
      const att = attempts[q.id];
      let weight = 1;
      if (!att) weight = 3;
      else if (att.correct === false) weight = 3;
      else if (q.sourceFlashcardId && dueSet.has(q.sourceFlashcardId)) weight = 2;
      return { q, sortKey: weight + rand() * 0.95 };
    });
    scored.sort((a, b) => b.sortKey - a.sortKey);
    return scored.slice(0, Math.min(count, scored.length)).map((s) => s.q);
  }

  function shuffleArray(arr, rng) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // Pilih hingga 5 langkah untuk sesi Dapur, acak urutan langkah & urutan pilihan sambil simpan peta indeks asli.
  function pickSessionSteps(order, dueFlashcardIds, localAttemptMap, rng) {
    if (!order) return [];
    const pool = Array.isArray(order.allPool) && order.isSpecial ? order.allPool : (order.items || []);
    const chosen = pool.length <= 5
      ? shuffleArray(pool, rng)
      : shuffleArray(selectPriorityItems(pool, 5, dueFlashcardIds, localAttemptMap, rng), rng);

    return chosen.map((q) => {
      const origIndices = q.choices.map((_, idx) => idx);
      const shuffledIndices = shuffleArray(origIndices, rng);
      const displayChoices = shuffledIndices.map((origIdx) => q.choices[origIdx]);
      const h = hashStr(q.id);
      const ingredientIcon = cat.INGREDIENT_ICONS[h % cat.INGREDIENT_ICONS.length];
      return {
        item: q,
        displayChoices,
        choiceMap: shuffledIndices, // choiceMap[displayIdx] -> originalIndex di server
        ingredientIcon,
      };
    });
  }

  const api = {
    hashStr,
    hash6,
    isValidQuiz,
    isValidFlashcard,
    classifyItems,
    computeDeckSignature,
    computeDeckCover,
    buildOrderList,
    pickSessionSteps,
  };

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.orderBuilder = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
