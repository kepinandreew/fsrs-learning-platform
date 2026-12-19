(function (root) {
  'use strict';

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function computeLayout(width, height) {
    const w = Math.max(320, Number(width) || 1280);
    const h = Math.max(320, Number(height) || 720);
    const mode = w / h >= 1.2 ? 'landscape' : 'portrait';
    const refW = mode === 'landscape' ? 1280 : 720;
    const refH = mode === 'landscape' ? 720 : 1280;
    const scale = clamp(Math.min(w / refW, h / refH), 0.55, 1.45);
    const safeX = Math.round(w * 0.045);
    const safeY = Math.round(h * 0.045);
    const compact = w < 600 || h < 440;

    return {
      w,
      h,
      mode,
      isPortrait: mode === 'portrait',
      isLandscape: mode === 'landscape',
      compact,
      scale,
      safe: {
        left: safeX,
        right: w - safeX,
        top: safeY,
        bottom: h - safeY,
        width: w - safeX * 2,
        height: h - safeY * 2,
      },
      anchor(pos, dx, dy) {
        const ox = (Number(dx) || 0) * scale;
        const oy = (Number(dy) || 0) * scale;
        const cx = w / 2;
        const cy = h / 2;
        switch (pos) {
          case 'top-left': return { x: safeX + ox, y: safeY + oy };
          case 'top-center': return { x: cx + ox, y: safeY + oy };
          case 'top-right': return { x: w - safeX + ox, y: safeY + oy };
          case 'bottom-left': return { x: safeX + ox, y: h - safeY + oy };
          case 'bottom-center': return { x: cx + ox, y: h - safeY + oy };
          case 'bottom-right': return { x: w - safeX + ox, y: h - safeY + oy };
          case 'left-center': return { x: safeX + ox, y: cy + oy };
          case 'right-center': return { x: w - safeX + ox, y: cy + oy };
          case 'center':
          default:
            return { x: cx + ox, y: cy + oy };
        }
      },
      font(basePx, minPx) {
        const floor = minPx !== undefined ? minPx : 14;
        return `${Math.max(floor, Math.round(basePx * scale))}px`;
      },
      px(basePx) {
        return Math.round(basePx * scale);
      },
      coverFit(img, targetW, targetH) {
        const tw = targetW || w;
        const th = targetH || h;
        const s = Math.max(tw / img.width, th / img.height);
        img.setScale(s).setPosition(tw / 2, th / 2);
        return img;
      },
    };
  }

  root.ChefBC = root.ChefBC || {};
  root.ChefBC.layout = { computeLayout, clamp };
  if (typeof module !== 'undefined' && module.exports) module.exports = { computeLayout, clamp };
})(typeof window !== 'undefined' ? window : globalThis);
