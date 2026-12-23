import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');

const htmlFiles = [
  'learning-platform-dashboard/public/pet-battle.html',
  'learning-platform-dashboard/public/baking-chef.html',
  'pet-battle-game/index.html',
  'baking-chef-game/index.html',
];

const jsDirs = [
  'learning-platform-dashboard/public/games/pet-battle',
  'learning-platform-dashboard/public/games/baking-chef/src',
  'pet-battle-game/games/pet-battle',
  'baking-chef-game/src',
];

function collectJsFiles(dirRel) {
  const fullDir = path.join(repoRoot, dirRel);
  const out = [];
  for (const entry of fs.readdirSync(fullDir, { withFileTypes: true })) {
    if (entry.name === 'vendor') continue;
    const childRel = `${dirRel}/${entry.name}`;
    if (entry.isDirectory()) out.push(...collectJsFiles(childRel));
    else if (entry.name.endsWith('.js')) out.push(childRel);
  }
  return out;
}

for (const rel of htmlFiles) {
  const full = path.join(repoRoot, rel);
  const html = fs.readFileSync(full, 'utf8');
  if (!html.includes('phaser')) {
    throw new Error(`Phaser script tidak ditemukan pada ${rel}`);
  }
  console.log(`HTML valid: ${rel} (${html.split(/\r?\n/).length} baris)`);
}

for (const dirRel of jsDirs) {
  const files = collectJsFiles(dirRel);
  if (files.length === 0) {
    throw new Error(`Tidak ada modul JS di ${dirRel}`);
  }
  for (const rel of files) {
    const code = fs.readFileSync(path.join(repoRoot, rel), 'utf8');
    const lineCount = code.split(/\r?\n/).length;
    const maxLines = rel.includes('/scenes/') ? 850 : 350;
    if (lineCount > maxLines) {
      throw new Error(`Ukuran modul terlalu besar (${lineCount} baris > ${maxLines}): ${rel}`);
    }
    new vm.Script(code, { filename: rel });
    console.log(`JS valid: ${rel} (${lineCount} baris)`);
  }
}
