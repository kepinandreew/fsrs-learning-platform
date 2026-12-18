// Hybrid Audio Manager: Kenney CC0 UI SFX + Layered Juicy WebAudio Synth + Speech TTS with Clock Pause (§6 & §9.8)
import { PetBattleAPI } from './api.js';

const MUTE_KEY = 'pb_audio_muted_v1';

class AudioManager {
  constructor() {
    this.ctx = null;
    this.muted = typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1';
    this.bgmTimer = null;
    this.bgmTempo = 'normal';
    this.biomeIdx = 0;
    this.step = 0;
    this.activeHtmlAudio = null;
    this.kenneyClips = new Map();
  }

  bindPhaserSound(scene) {
    ['sfx_click', 'sfx_tap', 'sfx_switch'].forEach((key) => {
      if (scene.cache.audio.exists(key)) {
        this.kenneyClips.set(key, () => {
          if (!this.muted) scene.sound.play(key, { volume: 0.45 });
        });
      }
    });
  }

  ensureCtx() {
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!this.ctx) this.ctx = new AC();
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  isMuted() {
    return this.muted;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (typeof localStorage !== 'undefined') {
      try { localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0'); } catch {}
    }
    if (this.muted) this.stopBgm();
    else {
      this.playClick();
      this.startBgm(this.bgmTempo);
    }
    return this.muted;
  }

  tone(freq, dur = 0.12, type = 'triangle', vol = 0.08, delayMs = 0, slideTo = null) {
    if (this.muted) return;
    const run = () => {
      try {
        const ac = this.ensureCtx();
        if (!ac) return;
        const t0 = ac.currentTime;
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t0);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
        gain.gain.setValueAtTime(vol, t0);
        gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(t0);
        osc.stop(t0 + dur);
      } catch {}
    };
    if (delayMs > 0) setTimeout(run, delayMs);
    else run();
  }

  startBgm(mode = 'normal', biomeIdx = this.biomeIdx) {
    this.bgmTempo = mode;
    this.biomeIdx = Math.max(0, Math.min(5, Number(biomeIdx) || 0));
    this.stopBgm();
    if (this.muted) return;
    this.ensureCtx();
    // 6 Biome Themes (§8): Hutan, Pantai, Gurun, Salju, Senja, Kastil
    const themes = [
      { wave: 'sine', notes: [523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33], baseMs: 320 },
      { wave: 'triangle', notes: [440.0, 523.25, 659.25, 783.99, 659.25, 523.25, 587.33, 493.88], baseMs: 300 },
      { wave: 'triangle', notes: [293.66, 369.99, 440.0, 493.88, 440.0, 369.99, 329.63, 293.66], baseMs: 330 },
      { wave: 'sine', notes: [659.25, 783.99, 987.77, 1174.66, 987.77, 783.99, 698.46, 587.33], baseMs: 350 },
      { wave: 'triangle', notes: [392.0, 493.88, 587.33, 659.25, 587.33, 493.88, 440.0, 392.0], baseMs: 310 },
      { wave: 'sine', notes: [329.63, 493.88, 659.25, 783.99, 739.99, 659.25, 493.88, 392.0], baseMs: 290 },
    ];
    const theme = themes[this.biomeIdx] || themes[0];
    const interval = mode === 'fever' ? Math.round(theme.baseMs * 0.72) : theme.baseMs;
    this.bgmTimer = setInterval(() => {
      if (this.muted || (typeof document !== 'undefined' && document.hidden)) return;
      const f = theme.notes[this.step++ % theme.notes.length];
      this.tone(f, 0.2, theme.wave, 0.022, 0);
      if (this.step % 4 === 1) this.tone(f * 0.5, 0.24, 'triangle', 0.015, 0);
    }, interval);
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  playClick() {
    const fn = this.kenneyClips.get('sfx_click');
    if (fn) fn();
    else this.tone(640, 0.06, 'triangle', 0.07);
  }

  playAttack(isCrit = false) {
    this.tone(320, 0.11, 'sawtooth', 0.08, 0, isCrit ? 920 : 680);
    this.tone(isCrit ? 880 : 659.25, 0.16, 'triangle', 0.1, 80);
    if (isCrit) this.tone(1174.66, 0.18, 'sine', 0.1, 140);
  }

  playUltimate() {
    [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this.tone(f, 0.18, 'sawtooth', 0.085, i * 55);
    });
  }

  playCombo(combo) {
    const boost = Math.min(6, Math.max(1, Number(combo) || 1));
    this.tone(480 + boost * 80, 0.13, 'triangle', 0.085, 70);
  }

  playSoftHurt() {
    this.tone(310, 0.14, 'sine', 0.08, 0, 210);
    this.tone(230, 0.16, 'triangle', 0.07, 95, 175);
  }

  playVictory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.19, 'triangle', 0.09, i * 95));
  }

  // Reads question/word aloud & automatically pauses/resumes response clock while speaking (§6)
  speakText(text, audioUrl = null, responseClock = null, lang = 'id-ID') {
    if (!text && !audioUrl) return;
    const onStart = () => responseClock?.pause('audio');
    const onDone = () => responseClock?.resume('audio');

    try {
      if (this.activeHtmlAudio) {
        this.activeHtmlAudio.pause();
        this.activeHtmlAudio = null;
      }
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    } catch {}

    if (audioUrl) {
      const cached = PetBattleAPI.preloadedAudio.get(audioUrl);
      const aud = cached ? cached.cloneNode() : new Audio(audioUrl);
      this.activeHtmlAudio = aud;
      onStart();
      aud.onended = onDone;
      aud.onerror = () => {
        onDone();
        this.speakText(text, null, responseClock, lang);
      };
      aud.play().catch(() => {
        onDone();
        this.speakText(text, null, responseClock, lang);
      });
      return;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(String(text));
      utter.lang = lang;
      utter.rate = 0.92;
      onStart();
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        onDone();
      };
      utter.onend = finish;
      utter.onerror = finish;
      setTimeout(finish, 7000);
      window.speechSynthesis.speak(utter);
    }
  }
}

export const gameAudio = new AudioManager();
