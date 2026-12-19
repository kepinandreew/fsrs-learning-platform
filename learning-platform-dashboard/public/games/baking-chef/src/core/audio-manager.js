(function (root) {
  'use strict';

  const BGM_KEYS = ['bgm_hub', 'bgm_pantry', 'bgm_kitchen', 'bgm_fever'];
  const JINGLE_KEYS = ['jingle_result_win', 'jingle_result_try', 'jingle_levelup'];
  const SFX_KEYS = [
    'sfx_click', 'sfx_back', 'sfx_modal_open', 'sfx_modal_close', 'sfx_toast',
    'sfx_card_flip', 'sfx_jar_drop', 'sfx_rate_again', 'sfx_rate_hard',
    'sfx_rate_good', 'sfx_rate_easy', 'sfx_jar_lift', 'sfx_pour',
    'sfx_correct', 'sfx_wrong', 'sfx_combo_1', 'sfx_combo_2', 'sfx_combo_3',
    'sfx_fever_start', 'sfx_boost', 'sfx_oven_close', 'sfx_oven_tick',
    'sfx_oven_ding', 'sfx_buy', 'sfx_coin', 'sfx_pop',
    'sfx_star_1', 'sfx_star_2', 'sfx_star_3', 'sfx_confetti',
  ];
  const VOICE_KEYS = [
    'voice_greet_1', 'voice_greet_2', 'voice_start_cook', 'voice_start_pantry',
    'voice_good_1', 'voice_good_2', 'voice_good_3', 'voice_oops_1', 'voice_oops_2',
    'voice_combo', 'voice_fever', 'voice_boost', 'voice_oven', 'voice_serve_happy',
    'voice_levelup', 'voice_bye',
  ];

  function createAudioManager(store) {
    let soundMgr = null;
    let currentBgmKey = null;
    let currentBgmSound = null;
    let currentVoiceSound = null;
    let duckDepth = 0;

    function assetVerQuery() {
      const v = root.CHEF_ASSET_VERSION;
      return v ? `?v=${encodeURIComponent(String(v))}` : '';
    }

    function queueAudioAssets(scene) {
      const base = (root.CHEF_ASSET_BASE || './').replace(/\/?$/, '/');
      const vq = assetVerQuery();
      const pair = (folder, key) => [`${base}assets/audio/${folder}/${key}.ogg${vq}`, `${base}assets/audio/${folder}/${key}.m4a${vq}`];
      BGM_KEYS.concat(JINGLE_KEYS).forEach((k) => {
        if (!scene.cache.audio.exists(k)) scene.load.audio(k, pair('bgm', k));
      });
      SFX_KEYS.forEach((k) => {
        if (!scene.cache.audio.exists(k)) scene.load.audio(k, pair('sfx', k));
      });
      VOICE_KEYS.forEach((k) => {
        if (!scene.cache.audio.exists(k)) scene.load.audio(k, pair('voice', k));
      });
    }

    function attach(game) {
      soundMgr = game.sound;
      applyVolumes();
      store.on('settings', applyVolumes);
    }

    function effectiveMusicVol() {
      const st = store.state.settings;
      if (st.muted) return 0;
      const duck = duckDepth > 0 ? 0.32 : 1;
      return Math.max(0, Math.min(1, st.musicVol * duck));
    }

    function effectiveSfxVol() {
      const st = store.state.settings;
      return st.muted ? 0 : Math.max(0, Math.min(1, st.sfxVol));
    }

    function effectiveVoiceVol() {
      const st = store.state.settings;
      if (st.muted || !st.voiceEnabled) return 0;
      const base = st.voiceVol !== undefined ? Number(st.voiceVol) : 0.95;
      return Math.max(0, Math.min(1, base));
    }

    function applyVolumes() {
      if (!soundMgr) return;
      soundMgr.mute = Boolean(store.state.settings.muted);
      if (currentBgmSound && currentBgmSound.isPlaying) {
        currentBgmSound.setVolume(effectiveMusicVol());
      }
    }

    function playBgm(key, scene) {
      if (!soundMgr || !key) return;
      if (currentBgmKey === key && currentBgmSound && currentBgmSound.isPlaying) return;

      const prev = currentBgmSound;
      currentBgmKey = key;

      if (!soundMgr.context || !scene || !scene.cache.audio.exists(key)) return;

      const targetVol = effectiveMusicVol();
      const next = soundMgr.add(key, { loop: true, volume: 0 });
      if (!next) return;

      const startNext = () => {
        try { next.play(); } catch {}
        if (scene.tweens) {
          scene.tweens.add({ targets: next, volume: targetVol, duration: 550 });
        } else {
          next.setVolume(targetVol);
        }
      };

      if (prev && prev.isPlaying && scene.tweens) {
        scene.tweens.add({
          targets: prev,
          volume: 0,
          duration: 450,
          onComplete: () => { try { prev.stop(); prev.destroy(); } catch {} },
        });
        startNext();
      } else {
        if (prev) { try { prev.stop(); prev.destroy(); } catch {} }
        startNext();
      }
      currentBgmSound = next;
    }

    function playSfx(key, opts) {
      if (!soundMgr || store.state.settings.muted) return;
      if (!soundMgr.game || !soundMgr.game.cache.audio.exists(key)) return;
      try {
        soundMgr.play(key, {
          volume: effectiveSfxVol() * (opts && opts.vol ? opts.vol : 1),
          rate: (opts && opts.rate) || 1,
        });
      } catch {}
    }

    function duckStart() {
      duckDepth += 1;
      applyVolumes();
    }

    function duckEnd() {
      duckDepth = Math.max(0, duckDepth - 1);
      applyVolumes();
    }

    function playVoice(key) {
      if (!soundMgr || store.state.settings.muted || !store.state.settings.voiceEnabled) return;
      if (!soundMgr.game || !soundMgr.game.cache.audio.exists(key)) return;
      if (currentVoiceSound && currentVoiceSound.isPlaying) {
        try { currentVoiceSound.stop(); currentVoiceSound.destroy(); } catch {}
        duckEnd();
      }
      try {
        const v = soundMgr.add(key, { volume: effectiveVoiceVol() });
        currentVoiceSound = v;
        duckStart();
        v.once('complete', () => {
          duckEnd();
          try { v.destroy(); } catch {}
          if (currentVoiceSound === v) currentVoiceSound = null;
        });
        v.play();
      } catch {}
    }

    function detectSpeechLang(text) {
      const s = String(text || '').trim();
      if (!s) return 'id-ID';
      const lower = ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
      const idHits = [
        ' yang ', ' dan ', ' apa ', ' mana ', ' berapa ', ' siapa ', ' kue ', ' adalah ',
        ' tidak ', ' bukan ', ' ini ', ' itu ', ' dari ', ' untuk ', ' dengan ', ' di ',
        ' ke ', ' pada ', ' jika ', ' atau ', ' karena ', ' tepung ', ' gula ', ' mentega ',
        ' telur ', ' susu ', ' cokelat ', ' roti ', ' pilih ', ' jawaban ', ' arti ', ' bahasa ',
      ].filter((w) => lower.includes(w)).length;
      const enHits = [
        ' the ', ' is ', ' are ', ' what ', ' which ', ' word ', ' means ', ' how ',
        ' many ', ' flour ', ' sugar ', ' butter ', ' egg ', ' eggs ', ' milk ', ' chocolate ',
        ' vanilla ', ' baking ', ' oven ', ' bowl ', ' spoon ', ' cake ', ' bread ', ' cookie ',
        ' strawberry ', ' cheese ', ' honey ', ' salt ', ' yeast ', ' cream ', ' mix ', ' whisk ',
      ].filter((w) => lower.includes(w)).length;
      if (enHits > idHits) return 'en-US';
      if (idHits > 0) return 'id-ID';
      // Single/short pure ASCII English vocab (e.g. "Flour", "Choco Chip", "Baking Soda")
      const words = s.split(/\s+/).filter(Boolean);
      if (words.length <= 3 && /^[A-Za-z][A-Za-z\s'-]*$/.test(s)) {
        // Check typical Indonesian digraphs/vowels ending
        if (/(ng|ny|nya|lah|kah|kan)$/i.test(s)) return 'id-ID';
        return 'en-US';
      }
      return 'id-ID';
    }

    function speakText(text, externalAudioUrl, lang) {
      if (store.state.settings.muted) return;
      if (externalAudioUrl) {
        try {
          const aud = new Audio(externalAudioUrl);
          duckStart();
          aud.onended = duckEnd;
          aud.onerror = duckEnd;
          aud.play().catch(() => { duckEnd(); speakTts(text, lang); });
          return;
        } catch {}
      }
      speakTts(text, lang);
    }

    function speakTts(text, explicitLang) {
      if (typeof window === 'undefined' || !window.speechSynthesis || !text) return;
      try {
        window.speechSynthesis.cancel();
        const s = String(text);
        const targetLang = explicitLang || detectSpeechLang(s);
        const u = new SpeechSynthesisUtterance(s);
        const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
        const isEn = /^en/i.test(targetLang);
        const matchedVoice = isEn
          ? (voices.find((v) => /^en[-_]us/i.test(v.lang)) || voices.find((v) => /^en/i.test(v.lang)))
          : voices.find((v) => /id[-_]id/i.test(v.lang));
        if (matchedVoice) u.voice = matchedVoice;
        u.lang = matchedVoice ? matchedVoice.lang : targetLang;
        u.rate = isEn ? 0.92 : 0.96;
        u.pitch = isEn ? 1.04 : 1.1;
        duckStart();
        u.onend = duckEnd;
        u.onerror = duckEnd;
        window.speechSynthesis.speak(u);
      } catch {
        duckEnd();
      }
    }

    function hasIndonesianTts() {
      if (typeof window === 'undefined' || !window.speechSynthesis) return false;
      const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      return voices.length > 0;
    }

    return {
      queueAudioAssets,
      attach,
      playBgm,
      playSfx,
      playVoice,
      speakText,
      detectSpeechLang,
      hasIndonesianTts,
      BGM_KEYS,
      SFX_KEYS,
      VOICE_KEYS,
    };
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.createAudioManager = createAudioManager;
  if (typeof module !== 'undefined' && module.exports) module.exports = createAudioManager;
})(typeof window !== 'undefined' ? window : globalThis);
