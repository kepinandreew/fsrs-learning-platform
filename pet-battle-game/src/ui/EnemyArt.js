// High-DPI Procedural Candy-Fantasy Toon Enemy Sprites (256x256) for Biomes 2-6 Bosses & Minions
// Registered into Phaser textures only if no external PNG with the same key was loaded.

const INK = '#2D1B12';

function rRect(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
}

function makeCanvas(scene, key, size = 256) {
  if (scene.textures.exists(key)) return null;
  const tex = scene.textures.createCanvas(key, size, size);
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, size, size);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return { tex, ctx };
}

function drawEyes(ctx, lx, rx, y, r = 13, iris = '#0F172A', angry = false) {
  for (const x of [lx, rx]) {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = iris;
    ctx.beginPath();
    ctx.arc(x - 1, y + 1, r * 0.62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x - 4, y - 4, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
  if (angry) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(lx - r, y - r - 2);
    ctx.lineTo(lx + r * 0.7, y - r * 0.4);
    ctx.moveTo(rx + r, y - r - 2);
    ctx.lineTo(rx - r * 0.7, y - r * 0.4);
    ctx.stroke();
  }
}

function drawCrown(ctx, cx, y, color = '#FACC15') {
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx - 28, y + 10);
  ctx.lineTo(cx - 32, y - 16);
  ctx.lineTo(cx - 12, y - 4);
  ctx.lineTo(cx, y - 24);
  ctx.lineTo(cx + 12, y - 4);
  ctx.lineTo(cx + 32, y - 16);
  ctx.lineTo(cx + 28, y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawSparkle(ctx, x, y, r, fill = '#FEF08A') {
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + 2, y - 2, x + r, y);
  ctx.quadraticCurveTo(x + 2, y + 2, x, y + r);
  ctx.quadraticCurveTo(x - 2, y + 2, x - r, y);
  ctx.quadraticCurveTo(x - 2, y - 2, x, y - r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function buildBossKepitingKristal(ctx) {
  // Legs
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.fillStyle = '#FB7185';
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(128 + dir * (66 + i * 8), 165 + i * 16, 22, 9, dir * (0.25 + i * 0.15), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  // Crystal Claws
  for (const [cx, cy, tilt] of [[52, 118, -0.4], [204, 118, 0.4]]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0.3, Math.PI * 1.7);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // Back Crystals
  for (const [px, py, rot, col] of [[92, 84, -0.35, '#22D3EE'], [128, 74, 0, '#A855F7'], [164, 86, 0.35, '#38BDF8']]) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(16, -6);
    ctx.lineTo(12, 22);
    ctx.lineTo(-12, 22);
    ctx.lineTo(-16, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // Shell body
  const g = ctx.createRadialGradient(116, 134, 12, 128, 152, 74);
  g.addColorStop(0, '#FDA4AF');
  g.addColorStop(1, '#E11D48');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(128, 154, 72, 54, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawCrown(ctx, 128, 70);
  drawEyes(ctx, 102, 154, 144, 13, '#0F172A', true);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 165, 16, 0.2, Math.PI - 0.2);
  ctx.stroke();
}

function buildBossMumiKucing(ctx) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  // Swirling tail
  ctx.fillStyle = '#FEF3C7';
  ctx.beginPath();
  ctx.moveTo(175, 188);
  ctx.quadraticCurveTo(228, 168, 212, 124);
  ctx.quadraticCurveTo(202, 118, 198, 132);
  ctx.quadraticCurveTo(206, 162, 170, 176);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cat Ears with gold trim
  for (const dir of [-1, 1]) {
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.moveTo(128 + dir * 24, 92);
    ctx.lineTo(128 + dir * 56, 46);
    ctx.lineTo(128 + dir * 56, 102);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Body & Head mummy wrap
  ctx.fillStyle = '#FEF9C3';
  ctx.beginPath();
  ctx.ellipse(128, 178, 52, 46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(128, 118, 54, 48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Bandage stripes
  ctx.lineWidth = 3;
  for (const y of [100, 136, 166, 190]) {
    ctx.beginPath();
    ctx.moveTo(82, y);
    ctx.quadraticCurveTo(128, y + 10, 174, y - 4);
    ctx.stroke();
  }
  // Gold Pharaonic Collar & Turquoise Scarab Gem
  ctx.lineWidth = 4;
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.ellipse(128, 152, 46, 14, 0, 0, Math.PI);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#14B8A6';
  ctx.beginPath();
  ctx.ellipse(128, 86, 12, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawEyes(ctx, 106, 150, 116, 12, '#D97706', true);
  // Whiskers + kitty nose
  ctx.fillStyle = '#FB7185';
  ctx.beginPath();
  ctx.arc(128, 128, 5, 0, Math.PI * 2);
  ctx.fill();
}

function buildBossYetiEs(ctx) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  // Ice Horns
  for (const dir of [-1, 1]) {
    ctx.fillStyle = '#67E8F9';
    ctx.beginPath();
    ctx.moveTo(128 + dir * 28, 72);
    ctx.quadraticCurveTo(128 + dir * 64, 34, 128 + dir * 56, 86);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Fluffy white-ice body
  ctx.fillStyle = '#F0F9FF';
  ctx.beginPath();
  ctx.ellipse(128, 144, 76, 78, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Big fluffy arms
  for (const dir of [-1, 1]) {
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.ellipse(128 + dir * 74, 156, 24, 36, dir * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Ice face plate
  ctx.fillStyle = '#BAE6FD';
  ctx.beginPath();
  ctx.ellipse(128, 122, 48, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawEyes(ctx, 106, 150, 118, 13, '#0284C7', true);
  // Cute toothy grin
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(128, 140, 18, 0.1, Math.PI - 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(117, 140, 7, 7);
  ctx.fillRect(132, 140, 7, 7);
  drawCrown(ctx, 128, 62, '#38BDF8');
}

function buildBossGolemBatu(ctx) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  // Floating rocky fists
  for (const dir of [-1, 1]) {
    ctx.fillStyle = '#78716C';
    ctx.beginPath();
    rRect(ctx, 128 + dir * 68 - 22, 144, 44, 48, 12);
    ctx.fill();
    ctx.stroke();
  }
  // Torso rock block
  const g = ctx.createLinearGradient(70, 70, 190, 215);
  g.addColorStop(0, '#A8A29E');
  g.addColorStop(1, '#57534E');
  ctx.fillStyle = g;
  ctx.beginPath();
  rRect(ctx, 68, 72, 120, 142, 26);
  ctx.fill();
  ctx.stroke();
  // glowing sunset amber runes + moss patch
  ctx.fillStyle = '#84CC16';
  ctx.beginPath();
  ctx.ellipse(98, 74, 28, 11, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FB923C';
  ctx.beginPath();
  ctx.moveTo(128, 148);
  ctx.lineTo(146, 174);
  ctx.lineTo(128, 200);
  ctx.lineTo(110, 174);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawEyes(ctx, 102, 154, 114, 13, '#F97316', true);
  drawSparkle(ctx, 176, 86, 14, '#FDBA74');
}

function buildBossNagaBayangan(ctx) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  // Starlight dragon wings
  for (const dir of [-1, 1]) {
    ctx.fillStyle = '#6D28D9';
    ctx.beginPath();
    ctx.moveTo(128 + dir * 24, 128);
    ctx.lineTo(128 + dir * 96, 68);
    ctx.lineTo(128 + dir * 86, 150);
    ctx.lineTo(128 + dir * 48, 144);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Dragon body & head
  const g = ctx.createRadialGradient(118, 118, 14, 128, 148, 72);
  g.addColorStop(0, '#C084FC');
  g.addColorStop(1, '#4C1D95');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(128, 166, 52, 50, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(128, 106, 46, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Belly scales
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.ellipse(128, 174, 30, 32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Golden horns + Crown
  for (const dir of [-1, 1]) {
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(128 + dir * 24, 76);
    ctx.lineTo(128 + dir * 48, 42);
    ctx.lineTo(128 + dir * 36, 84);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  drawCrown(ctx, 128, 66);
  drawEyes(ctx, 106, 150, 106, 12, '#F472B6', true);
  drawSparkle(ctx, 64, 186, 14, '#FDE047');
  drawSparkle(ctx, 194, 184, 12, '#C084FC');
}

function buildMinion(ctx, style) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  if (style === 'keong_kristal') {
    ctx.fillStyle = '#22D3EE';
    ctx.beginPath();
    ctx.ellipse(134, 174, 62, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.arc(146, 132, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawEyes(ctx, 84, 110, 144, 10, '#0F172A');
  } else if (style === 'kaktus_kecil') {
    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    rRect(ctx, 90, 74, 76, 134, 38);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    rRect(ctx, 58, 122, 34, 44, 16);
    rRect(ctx, 164, 114, 34, 44, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(128, 68, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawEyes(ctx, 110, 146, 126, 11, '#14532D');
  } else if (style === 'bola_salju') {
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(128, 150, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    rRect(ctx, 86, 176, 84, 18, 8);
    ctx.fill();
    ctx.stroke();
    drawEyes(ctx, 106, 150, 140, 12, '#0284C7');
  } else if (style === 'kerikil_api') {
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(128, 54);
    ctx.lineTo(154, 108);
    ctx.lineTo(102, 108);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#78716C';
    ctx.beginPath();
    ctx.ellipse(128, 156, 62, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawEyes(ctx, 106, 150, 152, 12, '#EA580C', true);
  } else {
    // roh_bintang
    ctx.fillStyle = '#A855F7';
    ctx.beginPath();
    ctx.arc(128, 140, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawSparkle(ctx, 128, 72, 18, '#FDE047');
    drawEyes(ctx, 108, 148, 138, 12, '#FDE047');
  }
}

export function ensureProceduralEnemyTextures(scene) {
  const specs = [
    ['boss_kepiting_kristal', buildBossKepitingKristal],
    ['boss_mumi_kucing', buildBossMumiKucing],
    ['boss_yeti_es', buildBossYetiEs],
    ['boss_golem_batu', buildBossGolemBatu],
    ['boss_naga_bayangan', buildBossNagaBayangan],
    ['enemy_keong_kristal', (c) => buildMinion(c, 'keong_kristal')],
    ['enemy_kaktus_kecil', (c) => buildMinion(c, 'kaktus_kecil')],
    ['enemy_bola_salju', (c) => buildMinion(c, 'bola_salju')],
    ['enemy_kerikil_api', (c) => buildMinion(c, 'kerikil_api')],
    ['enemy_roh_bintang', (c) => buildMinion(c, 'roh_bintang')],
  ];
  for (const [key, drawer] of specs) {
    const made = makeCanvas(scene, key);
    if (made) {
      drawer(made.ctx);
      made.tex.refresh();
    }
  }
}
