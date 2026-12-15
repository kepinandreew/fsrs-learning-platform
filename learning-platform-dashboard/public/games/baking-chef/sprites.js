(function () {
  const RECIPES = [
    { id: 'cupcake', title: 'Vanilla Cupcake', ingredients: ['Flour', 'Sugar', 'Butter', 'Eggs', 'Vanilla'] },
    { id: 'choco', title: 'Chocolate Cake', ingredients: ['Flour', 'Milk', 'Chocolate', 'Butter', 'Eggs'] },
    { id: 'shortcake', title: 'Strawberry Shortcake', ingredients: ['Flour', 'Sugar', 'Milk', 'Butter', 'Strawberry'] },
    { id: 'pancake', title: 'Honey Pancake', ingredients: ['Flour', 'Milk', 'Eggs', 'Butter', 'Honey'] },
  ];

  function renderChefSvg(mood, size) {
    const px = size || 130;
    const eyes = mood === 'happy'
      ? `<path d="M63 84 Q69 75 75 84" fill="none" stroke="#1e293b" stroke-width="3.2" stroke-linecap="round"/>
         <path d="M85 84 Q91 75 97 84" fill="none" stroke="#1e293b" stroke-width="3.2" stroke-linecap="round"/>`
      : mood === 'oops'
        ? `<line x1="64" y1="80" x2="72" y2="88" stroke="#1e293b" stroke-width="3"/>
           <line x1="72" y1="80" x2="64" y2="88" stroke="#1e293b" stroke-width="3"/>
           <line x1="88" y1="80" x2="96" y2="88" stroke="#1e293b" stroke-width="3"/>
           <line x1="96" y1="80" x2="88" y2="88" stroke="#1e293b" stroke-width="3"/>`
        : `<circle cx="69" cy="84" r="4.8" fill="#1e293b"/><circle cx="67.5" cy="82.5" r="1.6" fill="#ffffff"/>
           <circle cx="91" cy="84" r="4.8" fill="#1e293b"/><circle cx="89.5" cy="82.5" r="1.6" fill="#ffffff"/>`;

    const mouth = mood === 'oops'
      ? `<circle cx="80" cy="98" r="4.8" fill="#dc2626"/>`
      : `<path d="M72 95 Q80 104 88 95" fill="none" stroke="#9a3412" stroke-width="3" stroke-linecap="round"/>`;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="${px}" height="${px}">
      <path d="M50 54 C36 44, 42 22, 60 26 C68 12, 92 12, 100 26 C118 22, 124 44, 110 54 Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="3"/>
      <line x1="68" y1="28" x2="68" y2="48" stroke="#e2e8f0" stroke-width="2"/>
      <line x1="80" y1="24" x2="80" y2="48" stroke="#e2e8f0" stroke-width="2"/>
      <line x1="92" y1="28" x2="92" y2="48" stroke="#e2e8f0" stroke-width="2"/>
      <rect x="51" y="49" width="58" height="12" rx="4" fill="#ffedd5" stroke="#c2410c" stroke-width="2.5"/>
      <ellipse cx="42" cy="126" rx="10" ry="16" transform="rotate(20 42 126)" fill="#ffffff" stroke="#cbd5e1" stroke-width="2.8"/>
      <ellipse cx="118" cy="124" rx="10" ry="16" transform="rotate(-24 118 124)" fill="#ffffff" stroke="#cbd5e1" stroke-width="2.8"/>
      <line x1="124" y1="114" x2="136" y2="86" stroke="#b45309" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="138" cy="82" rx="5" ry="8" transform="rotate(20 138 82)" fill="#d97706" stroke="#92400e" stroke-width="2"/>
      <path d="M46 150 L55 110 H105 L114 150 Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="3"/>
      <circle cx="72" cy="128" r="2.5" fill="#94a3b8"/><circle cx="88" cy="128" r="2.5" fill="#94a3b8"/>
      <circle cx="72" cy="140" r="2.5" fill="#94a3b8"/><circle cx="88" cy="140" r="2.5" fill="#94a3b8"/>
      <polygon points="70,110 90,110 80,127" fill="#ea580c" stroke="#9a3412" stroke-width="1.5"/>
      <circle cx="80" cy="86" r="26" fill="#fed7aa" stroke="#9a3412" stroke-width="3"/>
      <ellipse cx="61" cy="91" rx="5" ry="3" fill="#fb7185" opacity="0.6"/>
      <ellipse cx="99" cy="91" rx="5" ry="3" fill="#fb7185" opacity="0.6"/>
      ${eyes}${mouth}
    </svg>`;
  }

  function renderBowlSvg(fillRatio, size) {
    const px = size || 120;
    const r = Math.max(0, Math.min(1, Number(fillRatio) || 0));
    const batterY = Math.round(92 - r * 22);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 140" width="${px}" height="${px}">
      <ellipse cx="80" cy="124" rx="48" ry="9" fill="#78350f" opacity="0.2"/>
      <line x1="98" y1="68" x2="122" y2="26" stroke="#64748b" stroke-width="5" stroke-linecap="round"/>
      <ellipse cx="123" cy="25" rx="6" ry="10" transform="rotate(28 123 25)" fill="none" stroke="#94a3b8" stroke-width="2.5"/>
      ${r > 0 ? `<ellipse cx="80" cy="${batterY}" rx="43" ry="12" fill="#fde68a" stroke="#d97706" stroke-width="2.2"/>
      <circle cx="66" cy="${batterY - 1}" r="2.5" fill="#b45309" opacity="0.5"/>
      <circle cx="92" cy="${batterY + 2}" r="2" fill="#e11d48" opacity="0.5"/>` : ''}
      <path d="M30 68 H130 C127 108, 106 122, 80 122 C54 122, 33 108, 30 68 Z" fill="#e0f2fe" stroke="#0284c7" stroke-width="3.5"/>
      <path d="M42 82 C45 100, 56 110, 70 113" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.7"/>
      <ellipse cx="80" cy="68" rx="50" ry="10" fill="none" stroke="#0284c7" stroke-width="3.5"/>
    </svg>`;
  }

  function renderCakeSvg(recipeId, size) {
    const px = size || 130;
    if (recipeId === 'pancake') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 150" width="${px}" height="${px}">
        <ellipse cx="80" cy="128" rx="58" ry="12" fill="#f8fafc" stroke="#94a3b8" stroke-width="3"/>
        <ellipse cx="80" cy="112" rx="42" ry="12" fill="#f59e0b" stroke="#92400e" stroke-width="2.8"/>
        <ellipse cx="80" cy="98" rx="40" ry="12" fill="#fbbf24" stroke="#92400e" stroke-width="2.8"/>
        <ellipse cx="80" cy="84" rx="38" ry="11" fill="#fcd34d" stroke="#92400e" stroke-width="2.8"/>
        <path d="M56 82 Q66 108 72 96 Q80 116 88 94 Q98 106 104 82 Z" fill="#d97706" opacity="0.88"/>
        <rect x="72" y="72" width="16" height="10" rx="3" fill="#fef08a" stroke="#ca8a04" stroke-width="2"/>
      </svg>`;
    }
    const baseFill = recipeId === 'choco' ? '#92400e' : '#fde68a';
    const topColor = recipeId === 'choco' ? '#451a03' : recipeId === 'shortcake' ? '#fda4af' : '#fbcfe8';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 150" width="${px}" height="${px}">
      <ellipse cx="80" cy="128" rx="58" ry="12" fill="#f8fafc" stroke="#94a3b8" stroke-width="3"/>
      <rect x="42" y="74" width="76" height="48" rx="10" fill="${baseFill}" stroke="#78350f" stroke-width="3"/>
      <line x1="44" y1="98" x2="116" y2="98" stroke="#fffbeb" stroke-width="4"/>
      <path d="M38 78 Q50 93 62 78 Q74 93 86 78 Q98 93 122 78 L122 68 C122 56, 38 56, 38 68 Z" fill="${topColor}" stroke="#881337" stroke-width="2.5"/>
      <circle cx="64" cy="65" r="2.5" fill="#fde047"/><circle cx="96" cy="66" r="2.5" fill="#38bdf8"/>
      <circle cx="80" cy="50" r="9.5" fill="#e11d48" stroke="#881337" stroke-width="2.5"/>
      <path d="M80 41 Q86 32 92 36" fill="none" stroke="#15803d" stroke-width="2.5" stroke-linecap="round"/>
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
    pop()   { this.tone(540, 0.09, 'triangle'); },
    good()  { this.tone(523, 0.1, 'sine'); setTimeout(() => this.tone(659, 0.14, 'sine'), 75); },
    wrong() { this.tone(220, 0.18, 'sawtooth'); },
    victory() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.16, 'triangle'), i * 95));
    },
  };

  let activeAudio = null;
  function speakWord(word, audioUrl) {
    if (audioUrl) {
      try {
        if (activeAudio) activeAudio.pause();
        const cached = window.ChefAPI?.preloadedAudio?.get(audioUrl);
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

  window.ChefSprites = {
    RECIPES,
    renderChefSvg,
    renderBowlSvg,
    renderCakeSvg,
    SoundFX,
    speakWord,
  };
})();
