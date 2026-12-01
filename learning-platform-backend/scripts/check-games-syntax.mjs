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
  'learning-platform-dashboard/public/games/baking-chef',
  'pet-battle-game/games/pet-battle',
  'baking-chef-game/games/baking-chef',
];

for (const rel of htmlFiles) {
  const full = path.join(repoRoot, rel);
  const html = fs.readFileSync(full, 'utf8');
  if (!html.includes('phaser')) {
    throw new Error(`Phaser script tidak ditemukan pada ${rel}`);
  }
  console.log(`HTML valid: ${rel} (${html.split(/\r?\n/).length} baris)`);
}

for (const dirRel of jsDirs) {
  const fullDir = path.join(repoRoot, dirRel);
  const entries = fs.readdirSync(fullDir).filter((f) => f.endsWith('.js'));
  if (entries.length === 0) {
    throw new Error(`Tidak ada modul JS di ${dirRel}`);
  }
  for (const name of entries) {
    const rel = `${dirRel}/${name}`;
    const code = fs.readFileSync(path.join(fullDir, name), 'utf8');
    const lineCount = code.split(/\r?\n/).length;
    if (lineCount > 350) {
      throw new Error(`Ukuran modul terlalu besar (${lineCount} baris > 350): ${rel}`);
    }
    new vm.Script(code, { filename: rel });
    console.log(`JS valid: ${rel} (${lineCount} baris)`);
  }
}
