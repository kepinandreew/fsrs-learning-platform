(function () {
  const ASSET_BASE = './games/baking-chef/assets';

  const ASSETS = {
    bgBakery: `${ASSET_BASE}/bg-bakery-shop.jpg`,
    bgKitchen: `${ASSET_BASE}/bg-kitchen-station.jpg`,
    chef: {
      normal: `${ASSET_BASE}/chef-normal.png`,
      happy: `${ASSET_BASE}/chef-happy.png`,
      oops: `${ASSET_BASE}/chef-oops.png`,
    },
    customer: {
      bear: `${ASSET_BASE}/customer-bear.png`,
      bunny: `${ASSET_BASE}/customer-bunny.png`,
      cat: `${ASSET_BASE}/customer-cat.png`,
    },
    cake: {
      cupcake: `${ASSET_BASE}/cake-cupcake.png`,
      choco: `${ASSET_BASE}/cake-choco.png`,
      shortcake: `${ASSET_BASE}/cake-shortcake.png`,
      pancake: `${ASSET_BASE}/cake-pancake.png`,
      cinnamon: `${ASSET_BASE}/cake-cinnamon.png`,
      cheesetart: `${ASSET_BASE}/cake-cheesetart.png`,
    },
  };

  function getRecipes() {
    return window.ChefCatalog?.RECIPES || [];
  }

  function renderHatOverlaySvg(hatId, size) {
    if (!hatId || hatId === 'none') return '';
    const px = size || 80;
    if (hatId === 'berry-bow') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${px}" height="${px}" class="pointer-events-none">
        <path d="M50 24 L33 15 Q26 24 33 32 Z" fill="#ff5d8f" stroke="#7c2d12" stroke-width="2.5"/>
        <path d="M50 24 L67 15 Q74 24 67 32 Z" fill="#ff5d8f" stroke="#7c2d12" stroke-width="2.5"/>
        <circle cx="50" cy="24" r="5.5" fill="#ffb703" stroke="#7c2d12" stroke-width="2.3"/>
      </svg>`;
    }
    if (hatId === 'star-glasses') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${px}" height="${px}" class="pointer-events-none">
        <polygon points="36,48 39,54 45,55 40,59 41,65 36,62 31,65 32,59 27,55 33,54" fill="#fde047" stroke="#9a3412" stroke-width="2"/>
        <polygon points="64,48 67,54 73,55 68,59 69,65 64,62 59,65 60,59 55,55 61,54" fill="#fde047" stroke="#9a3412" stroke-width="2"/>
        <line x1="44" y1="56" x2="56" y2="56" stroke="#9a3412" stroke-width="2.5"/>
      </svg>`;
    }
    if (hatId === 'gold-crown') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${px}" height="${px}" class="pointer-events-none">
        <path d="M28 24 L34 8 L50 18 L66 8 L72 24 Z" fill="#fbbf24" stroke="#78350f" stroke-width="2.8" stroke-linejoin="round"/>
        <circle cx="50" cy="18" r="3" fill="#f43f5e"/>
        <circle cx="36" cy="20" r="2.3" fill="#38bdf8"/>
        <circle cx="64" cy="20" r="2.3" fill="#38bdf8"/>
      </svg>`;
    }
    return '';
  }

  function renderChefSvg(mood, size) {
    const px = size || 130;
    const eyes = mood === 'happy'
      ? `<path d="M62 84 Q69 75 76 84" fill="none" stroke="#4a2511" stroke-width="3.4" stroke-linecap="round"/>
         <path d="M84 84 Q91 75 98 84" fill="none" stroke="#4a2511" stroke-width="3.4" stroke-linecap="round"/>`
      : mood === 'oops'
        ? `<circle cx="69" cy="84" r="5" fill="none" stroke="#4a2511" stroke-width="2.8"/>
           <circle cx="91" cy="84" r="5" fill="none" stroke="#4a2511" stroke-width="2.8"/>`
        : `<circle cx="69" cy="84" r="5.2" fill="#4a2511"/><circle cx="67.5" cy="82" r="1.8" fill="#ffffff"/>
           <circle cx="91" cy="84" r="5.2" fill="#4a2511"/><circle cx="89.5" cy="82" r="1.8" fill="#ffffff"/>`;

    const mouth = mood === 'oops'
      ? `<circle cx="80" cy="99" r="5" fill="#fb7185" stroke="#4a2511" stroke-width="2.2"/>`
      : `<path d="M72 95 Q80 105 88 95" fill="#fb7185" stroke="#4a2511" stroke-width="2.8" stroke-linecap="round"/>`;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="${px}" height="${px}">
      <path d="M48 54 C32 42, 40 18, 60 24 C68 8, 92 8, 100 24 C120 18, 128 42, 112 54 Z" fill="#fffdf9" stroke="#4a2511" stroke-width="3.5"/>
      <rect x="50" y="48" width="60" height="12" rx="5" fill="#ffc2d4" stroke="#4a2511" stroke-width="3"/>
      <path d="M46 150 L55 110 H105 L114 150 Z" fill="#fffdf9" stroke="#4a2511" stroke-width="3.5"/>
      <polygon points="70,110 90,110 80,127" fill="#ff5d8f" stroke="#4a2511" stroke-width="2"/>
      <circle cx="80" cy="86" r="26" fill="#ffe0bd" stroke="#4a2511" stroke-width="3.5"/>
      <ellipse cx="61" cy="92" rx="5.5" ry="3.2" fill="#fb7185" opacity="0.65"/>
      <ellipse cx="99" cy="92" rx="5.5" ry="3.2" fill="#fb7185" opacity="0.65"/>
      ${eyes}${mouth}
    </svg>`;
  }

  function renderBowlSvg(fillRatio, size, batterColor, batterRim) {
    const px = size || 160;
    const r = Math.max(0, Math.min(1, Number(fillRatio) || 0));
    const batterY = Math.round(94 - r * 24);
    const bFill = batterColor || '#fde68a';
    const bRim = batterRim || '#f472b6';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 150" width="${px}" height="${px}">
      <ellipse cx="90" cy="132" rx="56" ry="10" fill="#4a2511" opacity="0.16"/>
      <line x1="112" y1="68" x2="140" y2="24" stroke="#94a3b8" stroke-width="5.5" stroke-linecap="round"/>
      <ellipse cx="141" cy="23" rx="7" ry="11" transform="rotate(28 141 23)" fill="none" stroke="#64748b" stroke-width="2.8"/>
      ${r > 0 ? `<ellipse cx="90" cy="${batterY}" rx="48" ry="14" fill="${bFill}" stroke="${bRim}" stroke-width="3"/>
      <ellipse cx="76" cy="${batterY - 3}" rx="14" ry="3.5" fill="#ffffff" opacity="0.45"/>
      <circle cx="106" cy="${batterY + 1}" r="3" fill="${bRim}" opacity="0.6"/>` : ''}
      <path d="M32 68 H148 C144 114, 120 130, 90 130 C60 130, 36 114, 32 68 Z" fill="#ffb3c6" stroke="#4a2511" stroke-width="4"/>
      <path d="M46 84 C49 104, 62 115, 76 119" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.75"/>
      <ellipse cx="90" cy="68" rx="58" ry="12" fill="#ffe5ec" fill-opacity="0.32" stroke="#4a2511" stroke-width="4"/>
    </svg>`;
  }

  function renderCakeSvg(recipeId, size) {
    const px = size || 120;
    const map = {
      cupcake: ['#fde68a', '#ff8fab', '#e11d48'],
      choco: ['#5c2b12', '#3a1708', '#dc2626'],
      shortcake: ['#fef3c7', '#fff1f2', '#e11d48'],
      pancake: ['#fbbf24', '#d97706', '#fef08a'],
      cinnamon: ['#f59e0b', '#fffdf9', '#b45309'],
      cheesetart: ['#fde047', '#f59e0b', '#fef08a'],
    };
    const [base, top, accent] = map[recipeId] || map.cupcake;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 150" width="${px}" height="${px}">
      <ellipse cx="80" cy="128" rx="58" ry="12" fill="#fffdf9" stroke="#4a2511" stroke-width="3.2"/>
      <rect x="42" y="74" width="76" height="46" rx="12" fill="${base}" stroke="#4a2511" stroke-width="3.2"/>
      <path d="M38 78 Q52 94 64 78 Q78 94 92 78 Q106 94 122 78 L122 66 C122 54, 38 54, 38 66 Z" fill="${top}" stroke="#4a2511" stroke-width="3"/>
      <circle cx="80" cy="48" r="10" fill="${accent}" stroke="#4a2511" stroke-width="2.8"/>
    </svg>`;
  }

  function renderCustomerSvg(customerId, size) {
    const px = size || 100;
    const col = customerId === 'bunny' ? '#fff1f2' : customerId === 'cat' ? '#fef3c7' : '#d6a57a';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${px}" height="${px}">
      <circle cx="38" cy="34" r="14" fill="${col}" stroke="#4a2511" stroke-width="3.5"/>
      <circle cx="82" cy="34" r="14" fill="${col}" stroke="#4a2511" stroke-width="3.5"/>
      <circle cx="60" cy="64" r="34" fill="${col}" stroke="#4a2511" stroke-width="3.5"/>
      <circle cx="48" cy="60" r="4.5" fill="#4a2511"/><circle cx="72" cy="60" r="4.5" fill="#4a2511"/>
      <path d="M52 72 Q60 79 68 72" fill="none" stroke="#4a2511" stroke-width="3" stroke-linecap="round"/>
    </svg>`;
  }

  function renderImageWithFallback(src, fallbackSvg, size, extraCls) {
    const px = size || 96;
    const cls = extraCls || '';
    const escSrc = window.ChefAPI ? window.ChefAPI.escapeHtml(src) : src;
    return `<div class="relative inline-flex items-center justify-center shrink-0 ${cls}" style="width:${px}px;height:${px}px;">
      <img src="${escSrc}" alt="" class="w-full h-full object-contain drop-shadow-sm" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" />
      <div class="w-full h-full items-center justify-center" style="display:none;">${fallbackSvg}</div>
    </div>`;
  }

  function renderCakeHtml(recipeId, size, extraCls) {
    const src = ASSETS.cake[recipeId] || ASSETS.cake.cupcake;
    return renderImageWithFallback(src, renderCakeSvg(recipeId, size), size, extraCls);
  }

  function renderChefHtml(mood, size, hatId, extraCls) {
    const px = size || 110;
    const src = ASSETS.chef[mood] || ASSETS.chef.normal;
    const hatOverlay = hatId && hatId !== 'none'
      ? `<div class="absolute -top-2 left-1/2 -translate-x-1/2 pointer-events-none">${renderHatOverlaySvg(hatId, Math.round(px * 0.62))}</div>`
      : '';
    return `<div class="relative inline-flex items-center justify-center shrink-0 ${extraCls || ''}" style="width:${px}px;height:${px}px;">
      <img src="${src}" alt="Chef" class="w-full h-full object-contain drop-shadow" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" />
      <div class="w-full h-full items-center justify-center" style="display:none;">${renderChefSvg(mood, px)}</div>
      ${hatOverlay}
    </div>`;
  }

  function renderCustomerHtml(customerId, size, extraCls) {
    const src = ASSETS.customer[customerId] || ASSETS.customer.bear;
    return renderImageWithFallback(src, renderCustomerSvg(customerId, size), size, extraCls);
  }

  function preloadPhaserAssets(scene) {
    if (!scene || !scene.load) return;
    if (!scene.textures.exists('bc_bg_bakery')) scene.load.image('bc_bg_bakery', ASSETS.bgBakery);
    if (!scene.textures.exists('bc_bg_kitchen')) scene.load.image('bc_bg_kitchen', ASSETS.bgKitchen);
    Object.entries(ASSETS.chef).forEach(([mood, url]) => {
      const key = `bc_chef_img_${mood}`;
      if (!scene.textures.exists(key)) scene.load.image(key, url);
    });
    Object.entries(ASSETS.customer).forEach(([cid, url]) => {
      const key = `bc_cust_img_${cid}`;
      if (!scene.textures.exists(key)) scene.load.image(key, url);
    });
    Object.entries(ASSETS.cake).forEach(([rid, url]) => {
      const key = `bc_cake_img_${rid}`;
      if (!scene.textures.exists(key)) scene.load.image(key, url);
    });
  }

  const svgCache = new Map();
  function mountSvgFallback(scene, container, texKey, markup, size) {
    const place = () => {
      if (!scene || !scene.scene || !container.scene) return;
      const spr = scene.add.image(0, 0, texKey);
      spr.setDisplaySize(size, size);
      container.add(spr);
    };
    if (scene.textures.exists(texKey)) {
      place();
      return;
    }
    let img = svgCache.get(texKey);
    if (!img) {
      img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
      svgCache.set(texKey, img);
    }
    const done = () => {
      if (!scene || !scene.textures) return;
      if (!scene.textures.exists(texKey) && img.naturalWidth > 0) {
        scene.textures.addImage(texKey, img);
      }
      if (scene.textures.exists(texKey)) place();
    };
    if (img.complete && img.naturalWidth > 0) done();
    else img.addEventListener('load', done, { once: true });
  }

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
      u.rate = 0.88;
      window.speechSynthesis.speak(u);
    } catch {}
  }

  window.ChefSprites = {
    ASSETS,
    get RECIPES() {
      return getRecipes();
    },
    renderHatOverlaySvg,
    renderChefSvg,
    renderBowlSvg,
    renderCakeSvg,
    renderCustomerSvg,
    renderCakeHtml,
    renderChefHtml,
    renderCustomerHtml,
    preloadPhaserAssets,
    mountSvgFallback,
    SoundFX: new Proxy({}, {
      get(_t, prop) {
        return (...args) => window.ChefAudio?.SFX?.[prop]?.(...args);
      },
    }),
    speakWord,
  };
})();
