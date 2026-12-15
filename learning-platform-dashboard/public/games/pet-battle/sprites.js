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
      sparkHex: 0xfde047,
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
      sparkHex: 0xbae6fd,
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
      sparkHex: 0xbbf7d0,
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
    const rx = st === 1 ? 35 : st === 2 ? 39 : 43;
    const ry = st === 1 ? 33 : st === 2 ? 38 : 42;
    const topY = 92 - ry;

    const tail = sp.id === 'fire'
      ? `<path d="M112 108 C136 98, 142 74, 126 68 C132 82, 122 92, 108 98 Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>
         <path d="M124 84 C134 74, 132 62, 122 64 C124 72, 120 78, 116 82 Z" fill="#fde047"/>`
      : sp.id === 'water'
        ? `<path d="M110 108 C138 104, 144 82, 126 78 C122 86, 128 92, 110 98 Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>`
        : `<path d="M110 106 C138 96, 140 72, 120 74 C116 84, 120 94, 108 98 Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>`;

    const crest = sp.id === 'fire'
      ? `<path d="M68 ${topY + 4} C64 ${topY - 18}, 82 ${topY - 22}, 82 ${topY - 4} C90 ${topY - 18}, 102 ${topY - 8}, 92 ${topY + 5} Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>
         <path d="M75 ${topY + 3} C74 ${topY - 9}, 84 ${topY - 10}, 84 ${topY + 3} Z" fill="#fde047"/>`
      : sp.id === 'water'
        ? `<path d="M62 ${topY + 5} Q80 ${topY - 18} 98 ${topY + 5} Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>
           <circle cx="80" cy="${topY - 10}" r="4.5" fill="#bae6fd" stroke="${sp.stroke}" stroke-width="2"/>`
        : `<path d="M80 ${topY + 4} C64 ${topY - 16}, 50 ${topY - 4}, 72 ${topY + 6} Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>
           <path d="M80 ${topY + 4} C96 ${topY - 16}, 110 ${topY - 4}, 88 ${topY + 6} Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>`;

    const wings = st >= 3
      ? `<path d="M44 86 C10 56, 8 106, 44 110 Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="3"/>
         <path d="M116 86 C150 56, 152 106, 116 110 Z" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="3"/>
         <polygon points="70,${topY - 8} 80,${topY - 22} 90,${topY - 8}" fill="#facc15" stroke="#a16207" stroke-width="2"/>`
      : '';

    const ears = st >= 2
      ? `<polygon points="54,${topY + 12} 36,${topY - 12} 68,${topY + 4}" fill="${sp.body}" stroke="${sp.stroke}" stroke-width="3" stroke-linejoin="round"/>
         <polygon points="106,${topY + 12} 124,${topY - 12} 92,${topY + 4}" fill="${sp.body}" stroke="${sp.stroke}" stroke-width="3" stroke-linejoin="round"/>`
      : '';

    const eyes = mood === 'happy'
      ? `<path d="M59 77 Q65 68 71 77" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
         <path d="M89 77 Q95 68 101 77" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>`
      : `<circle cx="65" cy="76" r="6.5" fill="#0f172a"/><circle cx="63" cy="73.5" r="2.3" fill="#ffffff"/>
         <circle cx="95" cy="76" r="6.5" fill="#0f172a"/><circle cx="93" cy="73.5" r="2.3" fill="#ffffff"/>`;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="${px}" height="${px}">
      <ellipse cx="80" cy="142" rx="38" ry="8" fill="#0f172a" opacity="0.18"/>
      ${wings}${tail}${ears}
      <ellipse cx="53" cy="131" rx="12" ry="7.5" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>
      <ellipse cx="107" cy="131" rx="12" ry="7.5" fill="${sp.accent}" stroke="${sp.stroke}" stroke-width="2.5"/>
      <ellipse cx="80" cy="92" rx="${rx}" ry="${ry}" fill="${sp.body}" stroke="${sp.stroke}" stroke-width="3.5"/>
      <ellipse cx="70" cy="${92 - Math.round(ry * 0.45)}" rx="${Math.round(rx * 0.36)}" ry="7" fill="#ffffff" opacity="0.28"/>
      <ellipse cx="80" cy="103" rx="${Math.round(rx * 0.62)}" ry="${Math.round(ry * 0.5)}" fill="${sp.belly}"/>
      <ellipse cx="43" cy="94" rx="8" ry="12" transform="rotate(18 43 94)" fill="${sp.body}" stroke="${sp.stroke}" stroke-width="2.8"/>
      <ellipse cx="117" cy="94" rx="8" ry="12" transform="rotate(-18 117 94)" fill="${sp.body}" stroke="${sp.stroke}" stroke-width="2.8"/>
      ${crest}${eyes}
      <ellipse cx="54" cy="85" rx="5.5" ry="3.2" fill="#fb7185" opacity="0.65"/>
      <ellipse cx="106" cy="85" rx="5.5" ry="3.2" fill="#fb7185" opacity="0.65"/>
      <path d="M72 88 Q80 97 88 88" fill="none" stroke="${sp.stroke}" stroke-width="3" stroke-linecap="round"/>
    </svg>`;
  }

  function renderEnemySvg(idx, size) {
    const k = (Number(idx) || 0) % ENEMIES.length;
    const en = ENEMIES[k];
    const px = size || 140;
    if (k === 1) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="${px}" height="${px}">
        <ellipse cx="80" cy="142" rx="42" ry="8" fill="#0f172a" opacity="0.22"/>
        <polygon points="34,118 24,78 46,44 80,34 114,44 136,78 126,118 102,132 58,132" fill="${en.body}" stroke="${en.stroke}" stroke-width="4" stroke-linejoin="round"/>
        <polygon points="52,56 80,44 108,56 98,84 62,84" fill="#94a3b8" opacity="0.45"/>
        <polygon points="56,72 72,76 60,82" fill="#f59e0b"/><polygon points="104,72 88,76 100,82" fill="#f59e0b"/>
        <polygon points="80,92 88,104 80,116 72,104" fill="#38bdf8" stroke="#0284c7" stroke-width="2"/>
      </svg>`;
    }
    if (k === 2) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="${px}" height="${px}">
        <ellipse cx="80" cy="142" rx="42" ry="8" fill="#0f172a" opacity="0.24"/>
        <path d="M44 86 C8 44, 6 98, 38 112 Z" fill="#9f1239" stroke="${en.stroke}" stroke-width="3"/>
        <path d="M116 86 C152 44, 154 98, 122 112 Z" fill="#9f1239" stroke="${en.stroke}" stroke-width="3"/>
        <polygon points="54,50 38,18 68,40" fill="#fde047" stroke="${en.stroke}" stroke-width="2.5"/>
        <polygon points="106,50 122,18 92,40" fill="#fde047" stroke="${en.stroke}" stroke-width="2.5"/>
        <ellipse cx="80" cy="88" rx="38" ry="42" fill="${en.body}" stroke="${en.stroke}" stroke-width="3.5"/>
        <polygon points="58,72 73,78 60,84" fill="#fef08a"/><polygon points="102,72 87,78 100,84" fill="#fef08a"/>
        <path d="M62 102 L70 95 L78 103 L86 95 L96 102" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="${px}" height="${px}">
      <ellipse cx="80" cy="140" rx="40" ry="8" fill="#0f172a" opacity="0.18"/>
      <path d="M34 118 C32 62, 54 44, 80 44 C106 44, 128 62, 126 118 C114 130, 46 130, 34 118 Z" fill="${en.body}" stroke="${en.stroke}" stroke-width="3.5"/>
      <ellipse cx="62" cy="62" rx="12" ry="6" transform="rotate(-20 62 62)" fill="#ffffff" opacity="0.35"/>
      <circle cx="104" cy="96" r="5" fill="#e9d5ff" opacity="0.5"/>
      <polygon points="58,74 72,80 60,86" fill="#fef08a"/><polygon points="102,74 88,80 100,86" fill="#fef08a"/>
      <path d="M64 102 Q80 112 96 102" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
    </svg>`;
  }

  const SoundFX = {
    ctx: null,
    tone(freq, dur, type) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!this.ctx) this.ctx = new AC();
        if (this.ctx.state === 'suspended') this.ctx.resume();
        const t0 = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.09, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + (dur || 0.12));
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(t0);
        osc.stop(t0 + (dur || 0.12));
      } catch {}
    },
    flip()    { this.tone(480, 0.08, 'triangle'); },
    good()    { this.tone(523, 0.1, 'sine'); setTimeout(() => this.tone(659, 0.14, 'sine'), 80); },
    hit()     { this.tone(587, 0.08, 'triangle'); setTimeout(() => this.tone(784, 0.15, 'sine'), 70); },
    wrong()   { this.tone(210, 0.18, 'sawtooth'); },
    victory() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.16, 'triangle'), i * 95));
    },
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
