(function () {
  const MUTE_KEY = 'pb_audio_muted_v1';
  let ctx = null;
  let muted = localStorage.getItem(MUTE_KEY) === '1';
  let bgmTimer = null;
  let noteStep = 0;

  // Melodi petualangan ceria ringan (pentatonik C mayor, volume lembut agar nyaman saat berpikir)
  const MELODY = [523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33, 523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 392.0];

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
        osc.type = type || 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(vol || 0.08, t0);
        g.gain.exponentialRampToValueAtTime(0.0008, t0 + (dur || 0.12));
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + (dur || 0.12));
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
      tone(freq, 0.22, 'sine', 0.022, 0);
      if (noteStep % 4 === 1) tone(freq * 0.5, 0.28, 'triangle', 0.016, 0);
    }, 340);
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
      tone(659.25, 0.1, 'triangle', 0.07, 0);
      startBgm();
    }
    return muted;
  }

  const SFX = {
    click()    { tone(620, 0.06, 'triangle', 0.06, 0); },
    flip()     { tone(460, 0.07, 'triangle', 0.08, 0); tone(640, 0.08, 'sine', 0.06, 45); },
    good()     { tone(523.25, 0.09, 'sine', 0.08, 0); tone(659.25, 0.13, 'sine', 0.08, 70); },
    hit()      { tone(587.33, 0.08, 'triangle', 0.09, 0); tone(783.99, 0.14, 'sine', 0.09, 60); },
    ultimate() {
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.16, 'sawtooth', 0.07, i * 55));
    },
    combo(n)   {
      const boost = Math.min(6, Math.max(1, Number(n) || 1));
      tone(440 + boost * 75, 0.12, 'triangle', 0.08, 110);
    },
    wrong()    { tone(220, 0.16, 'sawtooth', 0.08, 0); tone(175, 0.18, 'sawtooth', 0.07, 90); },
    victory()  {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.17, 'triangle', 0.09, i * 95));
    },
    evolve()   {
      [440, 554.37, 659.25, 880, 1108.73, 1318.5].forEach((f, i) => tone(f, 0.18, 'sine', 0.09, i * 85));
    },
  };

  window.PetAudio = {
    isMuted: () => muted,
    toggleMute,
    startBgm,
    stopBgm,
    SFX,
  };
})();
