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
      ? `<path d="M64 84 Q70 76 76 84" fill="none" stroke="#1e293b" stroke-width="3" stroke-linecap="round"/>
         <path d="M84 84 Q90 76 96 84" fill="none" stroke="#1e293b" stroke-width="3" stroke-linecap="round"/>`
      : mood === 'oops'
        ? `<line x1="65" y1="80" x2="73" y2="88" stroke="#1e293b" stroke-width="3"/>
           <line x1="73" y1="80" x2="65" y2="88" stroke="#1e293b" stroke-width="3"/>
           <line x1="87" y1="80" x2="95" y2="88" stroke="#1e293b" stroke-width="3"/>
           <line x1="95" y1="80" x2="87" y2="88" stroke="#1e293b" stroke-width="3"/>`
        : `<circle cx="69" cy="84" r="4.5" fill="#1e293b"/><circle cx="91" cy="84" r="4.5" fill="#1e293b"/>`;

    const mouth = mood === 'oops'
      ? `<circle cx="80" cy="98" r="4.5" fill="#dc2626"/>`
      : `<path d="M72 95 Q80 103 88 95" fill="none" stroke="#9a3412" stroke-width="3" stroke-linecap="round"/>`;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="${px}" height="${px}">
      <path d="M52 54 C40 44, 44 24, 62 28 C68 16, 92 16, 98 28 C116 24, 120 44, 108 54 Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="3"/>
      <rect x="52" y="50" width="56" height="12" rx="4" fill="#fef3c7" stroke="#d97706" stroke-width="2.5"/>
      <path d="M48 148 L56 112 H104 L112 148 Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="3"/>
      <polygon points="72,112 88,112 80,126" fill="#ef4444"/>
      <circle cx="80" cy="86" r="26" fill="#fed7aa" stroke="#9a3412" stroke-width="3"/>
      <ellipse cx="62" cy="91" rx="4.5" ry="2.8" fill="#fb7185" opacity="0.55"/>
      <ellipse cx="98" cy="91" rx="4.5" ry="2.8" fill="#fb7185" opacity="0.55"/>
      ${eyes}
      ${mouth}
    </svg>`;
  }

  function renderBowlSvg(fillRatio, size) {
    const px = size || 120;
    const r = Math.max(0, Math.min(1, Number(fillRatio) || 0));
    const batterY = Math.round(92 - r * 20);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 140" width="${px}" height="${px}">
      <ellipse cx="80" cy="122" rx="46" ry="8" fill="#78350f" opacity="0.18"/>
      <line x1="96" y1="68" x2="118" y2="30" stroke="#94a3b8" stroke-width="5" stroke-linecap="round"/>
      ${r > 0 ? `<ellipse cx="80" cy="${batterY}" rx="42" ry="11" fill="#fde68a" stroke="#d97706" stroke-width="2"/>` : ''}
      <path d="M32 68 H128 C126 106, 106 120, 80 120 C54 120, 34 106, 32 68 Z" fill="#e0f2fe" stroke="#0284c7" stroke-width="3.5"/>
      <ellipse cx="80" cy="68" rx="48" ry="10" fill="none" stroke="#0284c7" stroke-width="3.5"/>
    </svg>`;
  }

  function renderCakeSvg(recipeId, size) {
    const px = size || 130;
    const topColor = recipeId === 'choco' ? '#78350f' : recipeId === 'shortcake' ? '#fda4af' : recipeId === 'pancake' ? '#f59e0b' : '#fbcfe8';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 150" width="${px}" height="${px}">
      <ellipse cx="80" cy="128" rx="56" ry="12" fill="#f1f5f9" stroke="#94a3b8" stroke-width="3"/>
      <rect x="44" y="74" width="72" height="48" rx="10" fill="#fde68a" stroke="#b45309" stroke-width="3"/>
      <path d="M40 78 Q52 92 64 78 Q76 92 88 78 Q100 92 120 78 L120 68 C120 58, 40 58, 40 68 Z" fill="${topColor}" stroke="#9d174d" stroke-width="2.5"/>
      <circle cx="80" cy="52" r="9" fill="#e11d48" stroke="#881337" stroke-width="2.5"/>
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
