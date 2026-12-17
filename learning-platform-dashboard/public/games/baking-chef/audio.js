(function () {
  const MUTE_KEY = 'bc_audio_muted_v2';
  let ctx = null;
  let muted = localStorage.getItem(MUTE_KEY) === '1';
  let bgmTimer = null;
  let noteStep = 0;

  // Melodi cozy cafe marimba/glockenspiel lembut (F mayor hangat)
  const MELODY = [
    523.25, 659.25, 783.99, 659.25,
    698.46, 880.0, 783.99, 659.25,
    587.33, 698.46, 659.25, 523.25,
    587.33, 523.25, 440.0, 523.25,
  ];

  function ensureCtx() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type, vol, delayMs) {
    if (muted) return;
    const run = () => {
      try {
        const ac = ensureCtx();
        if (!ac) return;
        const t0 = ac.currentTime;
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(vol || 0.08, t0);
        g.gain.exponentialRampToValueAtTime(0.0008, t0 + (dur || 0.14));
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + (dur || 0.14));
      } catch {}
    };
    if (delayMs) setTimeout(run, delayMs);
    else run();
  }

  function startBgm() {
    if (muted || bgmTimer) return;
    ensureCtx();
    bgmTimer = setInterval(() => {
      if (muted || document.hidden) return;
      const freq = MELODY[noteStep % MELODY.length];
      noteStep += 1;
      tone(freq, 0.24, 'sine', 0.018, 0);
      if (noteStep % 4 === 1) tone(freq * 0.5, 0.3, 'triangle', 0.012, 0);
    }, 390);
  }

  function stopBgm() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  function toggleMute() {
    muted = !muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {}
    if (muted) stopBgm();
    else {
      tone(659.25, 0.1, 'triangle', 0.06, 0);
      startBgm();
    }
    return muted;
  }

  const SFX = {
    click()    { tone(640, 0.06, 'triangle', 0.055, 0); },
    pop()      { tone(560, 0.08, 'triangle', 0.07, 0); },
    flip()     { tone(440, 0.07, 'triangle', 0.065, 0); tone(660, 0.08, 'sine', 0.055, 45); },
    plop()     { tone(340, 0.07, 'sine', 0.08, 0); tone(510, 0.09, 'sine', 0.07, 50); },
    whisk()    { tone(520, 0.05, 'triangle', 0.05, 0); tone(600, 0.05, 'triangle', 0.05, 55); tone(680, 0.06, 'triangle', 0.05, 110); },
    good()     { tone(523.25, 0.09, 'sine', 0.08, 0); tone(659.25, 0.13, 'sine', 0.08, 70); },
    combo(n)   {
      const step = Math.min(6, Math.max(1, Number(n) || 1));
      tone(480 + step * 70, 0.12, 'triangle', 0.08, 95);
    },
    boost()    {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.13, 'sine', 0.07, i * 55));
    },
    coin()     { tone(987.77, 0.07, 'sine', 0.07, 0); tone(1318.51, 0.14, 'sine', 0.07, 60); },
    ovenDing() { tone(1174.66, 0.36, 'sine', 0.11, 0); tone(1760.0, 0.28, 'sine', 0.05, 35); },
    wrong()    { tone(235, 0.15, 'sawtooth', 0.06, 0); tone(185, 0.18, 'sawtooth', 0.055, 85); },
    victory()  {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, 0.18, 'triangle', 0.085, i * 88));
    },
  };

  window.ChefAudio = {
    isMuted: () => muted,
    toggleMute,
    startBgm,
    stopBgm,
    SFX,
  };
})();
