// Shared Fit-to-Box Text, Full-Text Modal, & Safe Dynamic Image Texture Loader (D2 & D3)
import { PALETTE, FONTS } from '../data/palette.js';
import { createToonPanel, createGlossyButton } from './ToonWidgets.js';

export function createFittedText(scene, {
  x = 0,
  y = 0,
  text = '',
  maxW = 300,
  maxH = 100,
  startFontSize = 24,
  minFontSize = 13,
  originX = 0.5,
  originY = 0.5,
  style = {},
} = {}) {
  const fullText = String(text ?? '');
  let fontSize = Math.max(minFontSize, Math.round(startFontSize));
  const txtObj = scene.add.text(x, y, fullText, {
    fontFamily: FONTS.display,
    fontStyle: 'bold',
    color: PALETTE.css.toonBrown,
    align: 'center',
    wordWrap: { width: Math.max(40, maxW), useAdvancedWrap: true },
    ...style,
    fontSize: `${fontSize}px`,
  }).setOrigin(originX, originY);

  while (fontSize > minFontSize && (txtObj.height > maxH || txtObj.width > maxW + 2)) {
    fontSize -= 1;
    txtObj.setFontSize(fontSize);
  }

  let truncated = false;
  if (txtObj.height > maxH) {
    truncated = true;
    let lo = 1;
    let hi = fullText.length;
    let best = fullText.slice(0, Math.min(12, fullText.length)) + '…';
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      const candidate = `${fullText.slice(0, mid).trimEnd()}…`;
      txtObj.setText(candidate);
      if (txtObj.height <= maxH) {
        best = candidate;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    txtObj.setText(best);
  }

  return { textObj: txtObj, truncated, fullText, fontSize };
}

export function openFullTextModal(scene, { title = 'Teks Lengkap', text = '', onClose } = {}) {
  const w = scene.scale.width;
  const h = scene.scale.height;
  const wrap = scene.add.container(0, 0).setDepth(260);
  const shade = scene.add.rectangle(w / 2, h / 2, w, h, 0x0f172a, 0.72).setInteractive();
  const cardW = Math.min(620, w - 36);
  const cardH = Math.min(540, h - 80);
  const card = createToonPanel(scene, { x: w / 2, y: h / 2, w: cardW, h: cardH, radius: 24 });

  const head = scene.add.text(w / 2, h / 2 - cardH / 2 + 40, title, {
    fontFamily: FONTS.display, fontSize: '22px', fontStyle: 'bold', color: PALETTE.css.toonBrown,
  }).setOrigin(0.5);

  const fitted = createFittedText(scene, {
    x: w / 2,
    y: h / 2 - 4,
    text,
    maxW: cardW - 56,
    maxH: cardH - 160,
    startFontSize: 22,
    minFontSize: 14,
    style: { fontFamily: FONTS.body, color: '#1E293B', align: 'center' },
  });

  const close = () => {
    wrap.destroy();
    if (onClose) onClose();
  };
  const closeBtn = createGlossyButton(scene, {
    x: w / 2, y: h / 2 + cardH / 2 - 48, w: 190, h: 64, color: 'yellow', label: 'Tutup', fontSize: 18,
    onClick: close,
  });
  shade.on('pointerdown', close);

  wrap.add([shade, card, head, fitted.textObj, closeBtn]);
  return wrap;
}

function hashUrl(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

const imageLoadPromises = new Map();

export function loadRemoteImageTexture(scene, url, timeoutMs = 4000) {
  if (!scene || !url || typeof url !== 'string') return Promise.resolve(null);
  const key = `dyn_img_${hashUrl(url)}`;
  if (scene.textures.exists(key)) return Promise.resolve(key);
  if (imageLoadPromises.has(key)) return imageLoadPromises.get(key);

  const p = new Promise((resolve) => {
    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      imageLoadPromises.delete(key);
      resolve(res);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);

    try {
      const img = new Image();
      if (!url.startsWith('data:')) img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          if (scene.sys && !scene.sys.isDestroyed && !scene.textures.exists(key)) {
            scene.textures.addImage(key, img);
          }
          finish(scene.textures.exists(key) ? key : null);
        } catch {
          finish(null);
        }
      };
      img.onerror = () => finish(null);
      img.src = url;
    } catch {
      finish(null);
    }
  });

  imageLoadPromises.set(key, p);
  return p;
}
