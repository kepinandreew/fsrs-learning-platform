(function (root) {
  'use strict';

  const cat = root.ChefBC && root.ChefBC.catalog
    ? root.ChefBC.catalog
    : (typeof require === 'function' ? require('../data/catalog.js') : null);
  const cust = root.ChefBC && root.ChefBC.customers
    ? root.ChefBC.customers
    : (typeof require === 'function' ? require('../data/customers.js') : null);
  const mis = root.ChefBC && root.ChefBC.missions
    ? root.ChefBC.missions
    : (typeof require === 'function' ? require('../data/missions.js') : null);

  const MAX_DECK_ORDER_KEYS = 200;

  function trimStarMap(map, maxKeys) {
    if (!map || typeof map !== 'object') return {};
    const entries = Object.entries(map).filter(([, v]) => Number.isFinite(Number(v)) && Number(v) >= 0);
    if (entries.length <= maxKeys) {
      const out = {};
      for (const [k, v] of entries) out[k] = Number(v);
      return out;
    }
    entries.sort((a, b) => Number(b[1]) - Number(a[1]));
    const out = {};
    for (const [k, v] of entries.slice(0, maxKeys)) out[k] = Number(v);
    return out;
  }

  function normalizeAccountState(raw, todayKey) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const validHatIds = new Set(cat.SHOP_HATS.map((h) => h.id));
    const validThemeIds = new Set(cat.SHOP_THEMES.map((t) => t.id));

    const ownedHats = Array.isArray(src.ownedHats)
      ? Array.from(new Set(['none', ...src.ownedHats.filter((id) => validHatIds.has(id))]))
      : ['none'];
    const ownedThemes = Array.isArray(src.ownedThemes)
      ? Array.from(new Set(['strawberry', ...src.ownedThemes.filter((id) => validThemeIds.has(id))]))
      : ['strawberry'];

    const equippedHat = validHatIds.has(src.equippedHat) && ownedHats.includes(src.equippedHat) ? src.equippedHat : 'none';
    const equippedTheme = validThemeIds.has(src.equippedTheme) && ownedThemes.includes(src.equippedTheme) ? src.equippedTheme : 'strawberry';

    const streakRaw = src.streak && typeof src.streak === 'object' ? src.streak : {};
    const streak = {
      count: Math.max(0, Math.round(Number(streakRaw.count) || 0)),
      last: typeof streakRaw.last === 'string' ? streakRaw.last : '',
    };

    const missions = mis.ensureDailyMissions(src.missions, todayKey);
    const albumRaw = src.album && typeof src.album === 'object' ? src.album : {};
    const album = {
      cakes: Array.isArray(albumRaw.cakes) ? Array.from(new Set(albumRaw.cakes.map(String))).slice(0, 12) : [],
      customers: Array.isArray(albumRaw.customers) ? Array.from(new Set(albumRaw.customers.map(String))).slice(0, 10) : [],
    };

    const levelRewards = Array.isArray(src.levelRewards)
      ? Array.from(new Set(src.levelRewards.map(Number).filter(Number.isFinite))).slice(0, 10)
      : [];

    const unlockedCustomers = Array.isArray(src.unlockedCustomers)
      ? Array.from(new Set([...cust.STARTER_CUSTOMERS, ...src.unlockedCustomers.filter((id) => Boolean(cust.CUSTOMERS[id]))]))
      : [...cust.STARTER_CUSTOMERS];

    return {
      t: Math.max(0, Number(src.t) || 0),
      coins: Math.max(0, Math.round(Number(src.coins) || 0)),
      flavorBoost: Math.max(0, Math.min(100, Math.round(Number(src.flavorBoost) || 0))),
      ownedHats,
      equippedHat,
      ownedThemes,
      equippedTheme,
      streak,
      missions,
      unlockedCustomers,
      album,
      levelRewards,
    };
  }

  function normalizeDeckState(raw, fallbackOrderKey) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const stars = {};
    if (src.recipeStars && typeof src.recipeStars === 'object') {
      for (const [k, v] of Object.entries(src.recipeStars)) {
        stars[String(k)] = Math.max(0, Math.min(3, Number(v) || 0));
      }
    }
    const baked = {};
    if (src.bakedCounts && typeof src.bakedCounts === 'object') {
      for (const [k, v] of Object.entries(src.bakedCounts)) {
        baked[String(k)] = Math.max(0, Math.round(Number(v) || 0));
      }
    }
    return {
      recipeStars: trimStarMap(stars, MAX_DECK_ORDER_KEYS),
      bakedCounts: trimStarMap(baked, MAX_DECK_ORDER_KEYS),
      lastOrder: typeof src.lastOrder === 'string' && src.lastOrder ? src.lastOrder : (fallbackOrderKey || ''),
      deckSig: typeof src.deckSig === 'string' ? src.deckSig : '',
    };
  }

  // Ekstrak state akun (lintas deck) & state deck aktif dari seluruh baris progress server (aturan 7A.7).
  function extractProgressState(progressRows, activeDeckId, todayKey) {
    const rows = Array.isArray(progressRows) ? progressRows : [];
    let maxPoints = 0;
    let maxExp = 0;
    let maxLevel = 1;

    let bestAcct = null;
    let bestAcctT = -1;
    let latestLegacy = null;
    let latestUpdatedMs = -1;

    // Kumpulkan bintang & hitungan masak lintas semua baris untuk unlock pelanggan (Dodo/Rara) & album
    const allStars = {};
    const allBaked = {};

    for (const r of rows) {
      if (!r || typeof r !== 'object') continue;
      if ((Number(r.points) || 0) > maxPoints) maxPoints = Number(r.points) || 0;
      if ((Number(r.exp) || 0) > maxExp) maxExp = Number(r.exp) || 0;
      if ((Number(r.level) || 1) > maxLevel) maxLevel = Number(r.level) || 1;

      const cs = r.clientState && typeof r.clientState === 'object' ? r.clientState : null;
      if (!cs) continue;

      if (cs.recipeStars && typeof cs.recipeStars === 'object') {
        for (const [k, v] of Object.entries(cs.recipeStars)) {
          allStars[k] = Math.max(allStars[k] || 0, Number(v) || 0);
        }
      }
      if (cs.bakedCounts && typeof cs.bakedCounts === 'object') {
        for (const [k, v] of Object.entries(cs.bakedCounts)) {
          allBaked[k] = Math.max(allBaked[k] || 0, Number(v) || 0);
        }
      }

      const acctBlock = cs.bc && cs.bc.acct && typeof cs.bc.acct === 'object' ? cs.bc.acct : null;
      if (acctBlock) {
        const t = Number(acctBlock.t) || 0;
        if (t > bestAcctT) {
          bestAcctT = t;
          bestAcct = acctBlock;
        }
      }

      const updMs = r.updatedAt ? new Date(r.updatedAt).getTime() : 0;
      if (updMs >= latestUpdatedMs && (cs.coins !== undefined || cs.ownedHats || cs.ownedThemes)) {
        latestUpdatedMs = updMs;
        latestLegacy = cs;
      }
    }

    const acctSource = bestAcct || latestLegacy || {};
    const account = normalizeAccountState(acctSource, todayKey);
    account.unlockedCustomers = cust.evaluateUnlockedCustomers({
      recipeStars: allStars,
      bakedCounts: allBaked,
      bc: { acct: { unlockedCustomers: account.unlockedCustomers } },
    });

    const activeRow = rows.find((r) => (r.deckId || (r.deck && r.deck.id)) === activeDeckId) || null;
    const activeCs = activeRow && activeRow.clientState && typeof activeRow.clientState === 'object' ? activeRow.clientState : {};
    const activeBcDeck = activeCs.bc && activeCs.bc.deck && typeof activeCs.bc.deck === 'object' ? activeCs.bc.deck : {};

    const deck = normalizeDeckState({
      recipeStars: activeCs.recipeStars || activeBcDeck.recipeStars,
      bakedCounts: activeCs.bakedCounts || activeBcDeck.bakedCounts,
      lastOrder: activeBcDeck.lastOrder || activeCs.lastRecipe || '',
      deckSig: activeBcDeck.deckSig || '',
    });

    return {
      points: maxPoints,
      exp: maxExp,
      level: maxLevel,
      account,
      deck,
      ifUnmodifiedSince: activeRow && activeRow.updatedAt ? activeRow.updatedAt : undefined,
    };
  }

  function buildClientStatePayload(account, deck, nowMs) {
    const acct = normalizeAccountState({ ...account, t: nowMs || Date.now() });
    const dk = normalizeDeckState(deck);

    return {
      game: 'baking-chef',
      coins: acct.coins,
      flavorBoost: acct.flavorBoost,
      ownedHats: acct.ownedHats,
      equippedHat: acct.equippedHat,
      ownedThemes: acct.ownedThemes,
      equippedTheme: acct.equippedTheme,
      recipeStars: dk.recipeStars,
      bakedCounts: dk.bakedCounts,
      lastRecipe: dk.lastOrder || 'cupcake',
      bc: {
        v: 3,
        acct,
        deck: {
          lastOrder: dk.lastOrder,
          deckSig: dk.deckSig,
        },
      },
    };
  }

  const api = {
    MAX_DECK_ORDER_KEYS,
    normalizeAccountState,
    normalizeDeckState,
    extractProgressState,
    buildClientStatePayload,
  };

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.progress = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
