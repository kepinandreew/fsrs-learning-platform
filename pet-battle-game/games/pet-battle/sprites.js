(function () {
  const SPECIES = {
    fire: {
      id: 'fire',
      name: 'Ignimon',
      element: 'Api',
      body: '#fb923c',
      belly: '#fef3c7',
      stroke: '#9a3412',
      accent: '#ef4444',
      projHex: 0xf97316,
    },
    water: {
      id: 'water',
      name: 'Aquamon',
      element: 'Air',
      body: '#38bdf8',
      belly: '#e0f2fe',
      stroke: '#075985',
      accent: '#0284c7',
      projHex: 0x0ea5e9,
    },
    leaf: {
      id: 'leaf',
      name: 'Leafmon',
      element: 'Daun',
      body: '#4ade80',
      belly: '#dcfce7',
      stroke: '#166534',
      accent: '#16a34a',
      projHex: 0x22c55e,
    },
  };

  const STAGES = [
    { stage: 1, title: 'Lv.1 Bayi Monster', minExp: 0, nextExp: 120, baseAtk: 18 },
    { stage: 2, title: 'Lv.2 Monster Muda', minExp: 120, nextExp: 300, baseAtk: 24 },
    { stage: 3, title: 'Lv.3 Monster Evolusi', minExp: 300, nextExp: 600, baseAtk: 32 },
  ];

  const ENEMIES = [
    { idx: 0, name: 'Slime Hutan', maxHp: 90, body: '#a855f7', stroke: '#581c87' },
    { idx: 1, name: 'Golem Batu', maxHp: 110, body: '#64748b', stroke: '#1e293b' },
    { idx: 2, name: 'Naga Bayangan', maxHp: 130, body: '#f43f5e', stroke: '#881337' },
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
      : Math.min(100, Math.max(4, Math.round(((val - cur.minExp) / span) * 100)));
    return { ...cur, progressPct: pct };
  }

  function renderPetSvg(speciesId, stage, size, mood) {
    const sp = SPECIES[speciesId] || SPECIES.fire;
    const st = Math.max(1, Math.min(3, Number(stage) || 1));
    const px = size || 140;

    const crest = sp.id === 'fire'
      ? `<path d="M80 28 C72 12, 92 10, 88 28 C98 18, 104 28, 92 36 Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>`
      : sp.id === 'water'
        ? `<path d="M64 34 Q80 14 96 34 Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>`
        : `<path d="M80 34 C66 16, 56 26, 74 38 M80 34 C94 16, 104 26, 86 38" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>`;

    const wings = st >= 3
      ? `<path d="M42 84 C14 64, 14 104, 44 106 Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="3"/>
         <path d="M118 84 C146 64, 146 104, 116 106 Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="3"/>`
      : '';

    const ears = st >= 2
      ? `<polygon points="52,52 40,26 68,42" fill="${sp.body}" stroke="${sp.stroke}" stroke-width="3" stroke-linejoin="round"/>
         <polygon points="108,52 120,26 92,42" fill="${sp.body}" stroke="${sp.stroke}" stroke-width="3" stroke-linejoin="round"/>`
      : '';

    const eyes = mood === 'happy'
      ? `<path d="M60 74 Q66 66 72 74" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
         <path d="M88 74 Q94 66 100 74" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>`
      : `<circle cx="65" cy="73" r="6" fill="#0f172a"/><circle cx="63" cy="71" r="2" fill="#ffffff"/>
         <circle cx="95" cy="73" r="6" fill="#0f172a"/><circle cx="93" cy="71" r="2" fill="#ffffff"/>`;

    const bodyRx = st === 1 ? 34 : st === 2 ? 38 : 42;
    const bodyRy = st === 1 ? 32 : st === 2 ? 38 : 42;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="${px}" height="${px}">
      <ellipse cx="80" cy="140" rx="36" ry="8" fill="#0f172a" opacity="0.16"/>
      ${wings}
      ${ears}
      ${crest}
      <ellipse cx="52" cy="128" rx="11" ry="7" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>
      <ellipse cx="108" cy="128" rx="11" ry="7" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>
      <ellipse cx="80" cy="88" rx="${bodyRx}" ry="${bodyRy}" fill="${sp.body}" stroke="${sp.stroke}" stroke-width="3.5"/>
      <ellipse cx="80" cy="98" rx="${Math.round(bodyRx * 0.6)}" ry="${Math.round(bodyRy * 0.52)}" fill="${sp.belly}"/>
      ${eyes}
      <ellipse cx="55" cy="82" rx="5" ry="3" fill="#fb7185" opacity="0.6"/>
      <ellipse cx="105" cy="82" rx="5" ry="3" fill="#fb7185" opacity="0.6"/>
      <path d="M72 86 Q80 94 88 86" fill="none" stroke="${sp.stroke}" stroke-width="3" stroke-linecap="round"/>
    </svg>`;
  }

  function renderEnemySvg(idx, size) {
    const en = ENEMIES[(Number(idx) || 0) % ENEMIES.length];
    const px = size || 140;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="${px}" height="${px}">
      <ellipse cx="80" cy="140" rx="38" ry="8" fill="#0f172a" opacity="0.18"/>
      <polygon points="52,48 42,24 66,40" fill="${en.stroke}"/>
      <polygon points="108,48 118,24 94,40" fill="${en.stroke}"/>
      <path d="M38 118 C36 62, 56 42, 80 42 C104 42, 124 62, 122 118 C108 128, 52 128, 38 118 Z" fill="${en.body}" stroke="${en.stroke}" stroke-width="3.5"/>
      <polygon points="58,68 72,74 60,80" fill="#fef08a"/>
      <polygon points="102,68 88,74 100,80" fill="#fef08a"/>
      <path d="M64 98 L72 92 L80 98 L88 92 L96 98" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
    </svg>`;
  }

  const SoundFX = {
    enabled: true,
    ctx: null,
    tone(freq, dur, type, vol) {
      if (!this.enabled) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!this.ctx) this.ctx = new AC();
        if (this.ctx.state === 'suspended') this.ctx.resume();
        const t0 = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = type || 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(vol || 0.1, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + (dur || 0.12));
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(t0);
        osc.stop(t0 + (dur || 0.12));
      } catch {}
    },
    flip() { this.tone(480, 0.08, 'sine', 0.08); },
    good() { this.tone(587, 0.1, 'triangle', 0.11); setTimeout(() => this.tone(784, 0.14, 'triangle', 0.11), 70); },
    hit()  { this.tone(660, 0.09, 'square', 0.09); setTimeout(() => this.tone(880, 0.14, 'triangle', 0.12), 60); },
    wrong(){ this.tone(210, 0.2, 'sawtooth', 0.09); },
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
    getEvolutionStage,
    renderPetSvg,
    renderEnemySvg,
    SoundFX,
    speakWord,
  };
})();
