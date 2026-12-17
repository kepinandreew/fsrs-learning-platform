(function () {
  const SPECIES = {
    fire: {
      id: 'fire',
      name: 'Ignimon',
      element: 'Api',
      ultName: 'Meteor Api',
      body: '#fb923c',
      belly: '#fef3c7',
      stroke: '#7c2d12',
      accent: '#ef4444',
      projHex: 0xf97316,
      sparkHex: 0xfde047,
    },
    water: {
      id: 'water',
      name: 'Aquamon',
      element: 'Air',
      ultName: 'Tsunami Vortex',
      body: '#38bdf8',
      belly: '#e0f2fe',
      stroke: '#0c4a6e',
      accent: '#0284c7',
      projHex: 0x0ea5e9,
      sparkHex: 0xbae6fd,
    },
    leaf: {
      id: 'leaf',
      name: 'Leafmon',
      element: 'Daun',
      ultName: 'Badai Zamrud',
      body: '#4ade80',
      belly: '#dcfce7',
      stroke: '#14532d',
      accent: '#16a34a',
      projHex: 0x22c55e,
      sparkHex: 0xbbf7d0,
    },
  };

  const STAGES = [
    { stage: 1, title: 'Lv.1 Bayi Monster', minExp: 0, nextExp: 120, baseAtk: 18 },
    { stage: 2, title: 'Lv.2 Monster Muda', minExp: 120, nextExp: 300, baseAtk: 24 },
    { stage: 3, title: 'Lv.3 Raja Evolusi', minExp: 300, nextExp: 600, baseAtk: 32 },
  ];

  const ENEMIES = [
    { idx: 0, stageName: 'Hutan Zamrud', name: 'Slime Hutan', maxHp: 90, body: '#a855f7', stroke: '#581c87' },
    { idx: 1, stageName: 'Tebing Senja', name: 'Golem Batu', maxHp: 115, body: '#64748b', stroke: '#1e293b' },
    { idx: 2, stageName: 'Kastil Bintang', name: 'Naga Bayangan', maxHp: 140, body: '#f43f5e', stroke: '#881337' },
  ];

  const HATS = [
    { id: 'none', name: 'Polos', cost: 0, badge: 'Default' },
    { id: 'wizard', name: 'Topi Penyihir', cost: 45, badge: 'Sihir' },
    { id: 'shades', name: 'Kacamata Keren', cost: 70, badge: 'Gaya' },
    { id: 'crown', name: 'Mahkota Emas', cost: 110, badge: 'Raja' },
    { id: 'halo', name: 'Aura Bintang', cost: 160, badge: 'Legenda' },
  ];

  function getEvolutionStage(exp) {
    const val = Math.max(0, Number(exp) || 0);
    let cur = STAGES[0];
    for (const s of STAGES) {
      if (val >= s.minExp) cur = s;
    }
    const span = Math.max(1, cur.nextExp - cur.minExp);
    const pct = cur.stage === 3 && val >= cur.nextExp
      ? 100
      : Math.min(100, Math.max(5, Math.round(((val - cur.minExp) / span) * 100)));
    return { ...cur, progressPct: pct };
  }

  function renderHatSvg(hatId, topY) {
    if (hatId === 'wizard') {
      return `<ellipse cx="80" cy="${topY + 4}" rx="28" ry="6" fill="#4c1d95" stroke="#1e1b4b" stroke-width="2.5"/>
        <polygon points="58,${topY + 3} 80,${topY - 30} 102,${topY + 3}" fill="#6d28d9" stroke="#1e1b4b" stroke-width="2.5"/>
        <rect x="63" y="${topY - 3}" width="34" height="5" rx="2" fill="#facc15"/>`;
    }
    if (hatId === 'crown') {
      return `<polygon points="60,${topY + 4} 63,${topY - 14} 72,${topY - 5} 80,${topY - 18} 88,${topY - 5} 97,${topY - 14} 100,${topY + 4}"
        fill="#facc15" stroke="#854d0e" stroke-width="2.5" stroke-linejoin="round"/>
        <circle cx="80" cy="${topY - 6}" r="3" fill="#ef4444"/>`;
    }
    if (hatId === 'shades') {
      return `<rect x="52" y="69" width="24" height="13" rx="4" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
        <rect x="84" y="69" width="24" height="13" rx="4" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/>
        <line x1="76" y1="74" x2="84" y2="74" stroke="#38bdf8" stroke-width="2.5"/>
        <line x1="55" y1="72" x2="63" y2="79" stroke="#ffffff" stroke-width="2" opacity="0.7"/>`;
    }
    if (hatId === 'halo') {
      return `<ellipse cx="80" cy="${topY - 14}" rx="24" ry="6" fill="none" stroke="#fde047" stroke-width="4"/>
        <circle cx="52" cy="${topY - 8}" r="3" fill="#fef08a"/><circle cx="108" cy="${topY - 8}" r="3" fill="#fef08a"/>`;
    }
    return '';
  }

  function renderPetSvg(speciesId, stage, size, mood, hatId) {
    const sp = SPECIES[speciesId] || SPECIES.fire;
    const st = Math.max(1, Math.min(3, Number(stage) || 1));
    const px = size || 140;
    const rx = st === 1 ? 35 : st === 2 ? 39 : 43;
    const ry = st === 1 ? 33 : st === 2 ? 38 : 42;
    const topY = 92 - ry;

    const tail = sp.id === 'fire'
      ? `<path d="M112 108 C138 98, 144 72, 126 66 C132 82, 122 92, 108 98 Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>
         <path d="M124 84 C134 74, 132 62, 122 64 C124 72, 120 78, 116 82 Z" fill="#fde047"/>`
      : sp.id === 'water'
        ? `<path d="M110 108 C138 104, 145 80, 126 76 C122 86, 128 92, 110 98 Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>`
        : `<path d="M110 106 C138 96, 140 72, 120 74 C116 84, 120 94, 108 98 Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>`;

    const crest = sp.id === 'fire'
      ? `<path d="M68 ${topY + 4} C64 ${topY - 17}, 82 ${topY - 21}, 82 ${topY - 4} C90 ${topY - 17}, 102 ${topY - 8}, 92 ${topY + 5} Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>`
      : sp.id === 'water'
        ? `<path d="M62 ${topY + 5} Q80 ${topY - 17} 98 ${topY + 5} Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>`
        : `<path d="M80 ${topY + 4} C64 ${topY - 15}, 50 ${topY - 4}, 72 ${topY + 6} Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>
           <path d="M80 ${topY + 4} C96 ${topY - 15}, 110 ${topY - 4}, 88 ${topY + 6} Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>`;

    const wings = st >= 3
      ? `<path d="M44 86 C8 54, 6 108, 44 110 Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="3"/>
         <path d="M116 86 C152 54, 154 108, 116 110 Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="3"/>`
      : '';

    const ears = st >= 2
      ? `<polygon points="54,${topY + 12} 36,${topY - 12} 68,${topY + 4}" fill="${sp.body}" stroke="${sp.stroke}" stroke-width="3" stroke-linejoin="round"/>
         <polygon points="106,${topY + 12} 124,${topY - 12} 92,${topY + 4}" fill="${sp.body}" stroke="${sp.stroke}" stroke-width="3" stroke-linejoin="round"/>`
      : '';

    const eyes = mood === 'happy'
      ? `<path d="M58 77 Q65 67 72 77" fill="none" stroke="#0f172a" stroke-width="3.6" stroke-linecap="round"/>
         <path d="M88 77 Q95 67 102 77" fill="none" stroke="#0f172a" stroke-width="3.6" stroke-linecap="round"/>`
      : `<circle cx="65" cy="76" r="7" fill="#0f172a"/><circle cx="62.5" cy="73" r="2.6" fill="#ffffff"/><circle cx="67" cy="78" r="1.2" fill="#ffffff"/>
         <circle cx="95" cy="76" r="7" fill="#0f172a"/><circle cx="92.5" cy="73" r="2.6" fill="#ffffff"/><circle cx="97" cy="78" r="1.2" fill="#ffffff"/>`;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="${px}" height="${px}">
      <ellipse cx="80" cy="142" rx="38" ry="8" fill="#0f172a" opacity="0.2"/>
      ${wings}${tail}${ears}
      <ellipse cx="53" cy="131" rx="12" ry="7.5" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>
      <ellipse cx="107" cy="131" rx="12" ry="7.5" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>
      <ellipse cx="80" cy="92" rx="${rx}" ry="${ry}" fill="${sp.body}" stroke="${sp.stroke}" stroke-width="3.5"/>
      <ellipse cx="69" cy="${92 - Math.round(ry * 0.45)}" rx="${Math.round(rx * 0.36)}" ry="7" fill="#ffffff" opacity="0.32"/>
      <ellipse cx="80" cy="103" rx="${Math.round(rx * 0.62)}" ry="${Math.round(ry * 0.5)}" fill="${sp.belly}"/>
      <ellipse cx="43" cy="94" rx="8" ry="12" transform="rotate(18 43 94)" fill="${sp.body}" stroke="${sp.stroke}" stroke-width="2.8"/>
      <ellipse cx="117" cy="94" rx="8" ry="12" transform="rotate(-18 117 94)" fill="${sp.body}" stroke="${sp.stroke}" stroke-width="2.8"/>
      ${hatId && hatId !== 'none' && hatId !== 'shades' ? '' : crest}
      ${eyes}
      <ellipse cx="53" cy="85" rx="5.5" ry="3.2" fill="#fb7185" opacity="0.65"/>
      <ellipse cx="107" cy="85" rx="5.5" ry="3.2" fill="#fb7185" opacity="0.65"/>
      <path d="M72 88 Q80 97 88 88" fill="none" stroke="${sp.stroke}" stroke-width="3" stroke-linecap="round"/>
      ${renderHatSvg(hatId, topY)}
    </svg>`;
  }

  function renderEnemySvg(idx, size) {
    const k = (Number(idx) || 0) % ENEMIES.length;
    const en = ENEMIES[k];
    const px = size || 140;
    if (k === 1) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="${px}" height="${px}">
        <ellipse cx="80" cy="142" rx="44" ry="8" fill="#0f172a" opacity="0.24"/>
        <polygon points="32,118 22,76 46,42 80,32 114,42 138,76 128,118 104,132 56,132" fill="${en.body}" stroke="${en.stroke}" stroke-width="4" stroke-linejoin="round"/>
        <polygon points="50,56 80,42 110,56 98,84 62,84" fill="#cbd5e1" opacity="0.4"/>
        <polygon points="55,72 72,76 59,83" fill="#f59e0b"/><polygon points="105,72 88,76 101,83" fill="#f59e0b"/>
        <polygon points="80,92 89,105 80,118 71,105" fill="#38bdf8" stroke="#0284c7" stroke-width="2"/>
      </svg>`;
    }
    if (k === 2) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="${px}" height="${px}">
        <ellipse cx="80" cy="142" rx="44" ry="8" fill="#0f172a" opacity="0.26"/>
        <path d="M44 86 C6 42, 4 100, 38 114 Z" fill="#9f1239" stroke="${en.stroke}" stroke-width="3"/>
        <path d="M116 86 C154 42, 156 100, 122 114 Z" fill="#9f1239" stroke="${en.stroke}" stroke-width="3"/>
        <polygon points="54,50 36,16 68,40" fill="#fde047" stroke="${en.stroke}" stroke-width="2.5"/>
        <polygon points="106,50 124,16 92,40" fill="#fde047" stroke="${en.stroke}" stroke-width="2.5"/>
        <ellipse cx="80" cy="88" rx="38" ry="42" fill="${en.body}" stroke="${en.stroke}" stroke-width="3.5"/>
        <polygon points="58,72 73,78 60,84" fill="#fef08a"/><polygon points="102,72 87,78 100,84" fill="#fef08a"/>
        <path d="M62 102 L70 95 L78 103 L86 95 L96 102" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="${px}" height="${px}">
      <ellipse cx="80" cy="140" rx="40" ry="8" fill="#0f172a" opacity="0.18"/>
      <path d="M34 118 C32 62, 54 44, 80 44 C106 44, 128 62, 126 118 C114 130, 46 130, 34 118 Z" fill="${en.body}" stroke="${en.stroke}" stroke-width="3.5"/>
      <ellipse cx="62" cy="62" rx="12" ry="6" transform="rotate(-20 62 62)" fill="#ffffff" opacity="0.38"/>
      <circle cx="104" cy="96" r="5" fill="#e9d5ff" opacity="0.55"/>
      <polygon points="58,74 72,80 60,86" fill="#fef08a"/><polygon points="102,74 88,80 100,86" fill="#fef08a"/>
      <path d="M64 102 Q80 112 96 102" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
    </svg>`;
  }

  const SoundFX = {
    flip()     { window.PetAudio ? window.PetAudio.SFX.flip() : undefined; },
    good()     { window.PetAudio ? window.PetAudio.SFX.good() : undefined; },
    hit()      { window.PetAudio ? window.PetAudio.SFX.hit() : undefined; },
    ultimate() { window.PetAudio ? window.PetAudio.SFX.ultimate() : undefined; },
    combo(n)   { window.PetAudio ? window.PetAudio.SFX.combo(n) : undefined; },
    wrong()    { window.PetAudio ? window.PetAudio.SFX.wrong() : undefined; },
    victory()  { window.PetAudio ? window.PetAudio.SFX.victory() : undefined; },
    evolve()   { window.PetAudio ? window.PetAudio.SFX.evolve() : undefined; },
  };

  let activeAudio = null;
  function speakWord(word, audioUrl) {
    if (audioUrl) {
      try {
        if (activeAudio) activeAudio.pause();
        const cached = window.PetBattleAPI?.preloadedAudio?.get(audioUrl);
        activeAudio = cached ? cached.cloneNode() : new Audio(audioUrl);
        activeAudio.play().catch(() => speakWord(word, null));
        return;
      } catch {}
    }
    if (!('speechSynthesis' in window) || !word) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(word).split('(')[0].trim());
      u.lang = 'en-US';
      u.rate = 0.9;
      window.speechSynthesis.speak(u);
    } catch {}
  }

  window.PetSprites = {
    SPECIES,
    STAGES,
    ENEMIES,
    HATS,
    getEvolutionStage,
    renderPetSvg,
    renderEnemySvg,
    SoundFX,
    speakWord,
  };
})();
