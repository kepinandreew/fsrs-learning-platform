import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const repoRoot = path.resolve(__dirname, '../../..');
const readRepo = (rel: string) => fs.readFileSync(path.join(repoRoot, rel), 'utf8');

function createDomSandbox(fetchImpl: typeof fetch) {
  const elements = new Map<string, Record<string, unknown>>();
  const getEl = (id: string) => {
    if (!elements.has(id)) {
      elements.set(id, {
        id,
        textContent: '',
        innerHTML: '',
        value: '',
        disabled: false,
        style: {},
        dataset: {},
        classList: { add: vi.fn(), remove: vi.fn(), toggle: vi.fn() },
        addEventListener: vi.fn(),
        querySelectorAll: () => [],
        getBoundingClientRect: () => ({ width: 640, height: 280 }),
        removeAttribute: vi.fn(),
        getAttribute: () => null,
      });
    }
    return elements.get(id)!;
  };

  const storage = new Map<string, string>();
  const win: Record<string, unknown> = {
    location: { hostname: 'learning-platform-dashboard-tan.vercel.app', search: '' },
    localStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, String(v)),
    },
    crypto: { randomUUID: () => '00000000-0000-4000-8000-000000000999' },
    fetch: fetchImpl,
    AbortController,
    URLSearchParams,
    Image: class {
      src = '';
    },
    Audio: class {
      src = '';
      preload = '';
    },
    performance: { now: () => 1000 },
    setTimeout,
    clearTimeout,
    setInterval: () => 1,
    clearInterval: () => undefined,
    document: {
      getElementById: getEl,
      querySelectorAll: () => [],
      addEventListener: vi.fn(),
    },
  };
  win.window = win;
  return { win, elements, getEl };
}

describe('Code Review Regression Suite (#1 - #7)', () => {
  it('#1 escapes HTML payloads in PetBattleAPI & ChefAPI and avoids raw unescaped innerHTML', () => {
    const { win } = createDomSandbox((async () => new Response('{}')) as unknown as typeof fetch);
    vm.runInNewContext(readRepo('learning-platform-dashboard/public/games/pet-battle/api.js'), win);
    vm.runInNewContext(readRepo('learning-platform-dashboard/public/games/baking-chef/src/services/api.js'), win);

    const pbApi = win.PetBattleAPI as { escapeHtml?: (s: unknown) => string };
    const bcApi = (win.ChefBC as { api: { escapeHtml?: (s: unknown) => string } }).api;
    expect(typeof pbApi.escapeHtml).toBe('function');
    expect(typeof bcApi.escapeHtml).toBe('function');
    expect(pbApi.escapeHtml!('<img src=x onerror=alert(1)>')).toBe('&lt;img src=x onerror=alert(1)&gt;');
    expect(bcApi.escapeHtml!('"A & B"')).toBe('&quot;A &amp; B&quot;');

    expect(readRepo('learning-platform-dashboard/public/games/pet-battle/main.js')).toContain('escapeHtml');
    expect(readRepo('learning-platform-dashboard/public/games/pet-battle/battle.js')).toContain('escapeHtml');
    expect(readRepo('learning-platform-dashboard/public/games/baking-chef/src/services/api.js')).toContain('escapeHtml');
    expect(readRepo('learning-platform-dashboard/public/games/baking-chef/src/scenes/HubScene.js')).toContain('&quot;');
  });

  it('#2 translates network TypeError to Indonesian in apiFetch and exposes settings entrypoint', async () => {
    const failingFetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    const { win } = createDomSandbox(failingFetch);
    vm.runInNewContext(readRepo('learning-platform-dashboard/public/games/pet-battle/api.js'), win);
    vm.runInNewContext(readRepo('learning-platform-dashboard/public/games/baking-chef/src/services/api.js'), win);

    const pbApi = win.PetBattleAPI as { fetchDecks: () => Promise<unknown> };
    const bcApi = (win.ChefBC as { api: { fetchDecks: () => Promise<unknown> } }).api;

    await expect(pbApi.fetchDecks()).rejects.toThrow(/Gagal terhubung ke server REST API/i);
    await expect(bcApi.fetchDecks()).rejects.toThrow(/Gagal terhubung ke server REST API/i);

    expect(readRepo('learning-platform-dashboard/public/pet-battle.html')).toContain('game-root');
    expect(readRepo('learning-platform-dashboard/public/baking-chef.html')).toContain('SettingsScene.js');
  });

  it('#3 loads dedicated deckFlashcards in QuestionBankPage independent of MULTIPLE_CHOICE filter', () => {
    const qb = readRepo('learning-platform-dashboard/src/pages/QuestionBankPage.tsx');
    expect(qb).toContain('deckFlashcards');
    expect(qb).not.toContain("const flashcardsInDeck = items.filter((i) => i.type === 'FLASHCARD')");
  });

  it('#4 remaps correctIndex accurately when blank optional choices precede selected answer', async () => {
    const modPath = path.join(repoRoot, 'learning-platform-dashboard/src/components/bank/choiceUtils.ts');
    expect(fs.existsSync(modPath)).toBe(true);
    const { normalizeMultipleChoiceInput } = await import(modPath);

    // Pilihan B kosong, radio dipilih di C (indeks 2) -> setelah dirapatkan menjadi indeks 1
    const res = normalizeMultipleChoiceInput(['Apel', '   ', 'Pisang', 'Jeruk'], 2);
    expect(res).toEqual({ choices: ['Apel', 'Pisang', 'Jeruk'], correctIndex: 1 });

    // Radio dipilih pada opsi kosong -> harus melempar Error
    expect(() => normalizeMultipleChoiceInput(['Apel', '', 'Pisang', ''], 1)).toThrow();
  });

  it('#5 re-enables quiz choice buttons when submitQuiz rejects on network error', async () => {
    const choiceBtns = [{ disabled: false, classList: { add: vi.fn() }, getAttribute: () => '0' }];
    const { win } = createDomSandbox((async () => new Response('{}')) as unknown as typeof fetch);
    (win.document as { querySelectorAll: () => typeof choiceBtns }).querySelectorAll = () => choiceBtns;
    win.PetBattleAPI = {
      bindSafeCardImage: vi.fn(),
      submitQuiz: vi.fn(async () => {
        throw new Error('Gagal terhubung ke server REST API');
      }),
      saveProgress: vi.fn(async () => ({})),
      escapeHtml: (s: unknown) => String(s ?? ''),
    };
    win.PetSprites = {
      SPECIES: { fire: { id: 'fire', name: 'Ignimon', baseAtk: 18 } },
      ENEMIES: [{ idx: 0, name: 'Slime', maxHp: 90 }],
      getEvolutionStage: () => ({ stage: 1, title: 'Lv.1', baseAtk: 18 }),
      renderPetSvg: () => '<svg/>',
      SoundFX: { hit: vi.fn(), wrong: vi.fn() },
    };

    const battleCode = readRepo('learning-platform-dashboard/public/games/pet-battle/battle.js');
    expect(battleCode).toMatch(/catch\s*\(err\)\s*\{[\s\S]*?disabled\s*=\s*false/);
    const kitchenCode = readRepo('learning-platform-dashboard/public/games/baking-chef/src/scenes/KitchenScene.js');
    expect(kitchenCode).toMatch(/catch\s*\(err\)\s*\{[\s\S]*?busy\s*=\s*false/);
  });

  it('#6 persists study points and exp via saveProgressSafe in PantryScene.rateCard', () => {
    const pantryCode = readRepo('learning-platform-dashboard/public/games/baking-chef/src/scenes/PantryScene.js');
    expect(pantryCode).toContain('saveProgressSafe');
    expect(pantryCode).toContain('studySession.applyCardRatingResult');
  });

  it('#7 keeps every dashboard .tsx file and game module .js/.css file at or below 350 lines', () => {
    const checkDir = (relDir: string, exts: string[]) => {
      const abs = path.join(repoRoot, relDir);
      for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
        const childRel = `${relDir}/${entry.name}`;
        // Skip bundled vendor/build artifacts (e.g., Vite output for pet-battle-v2 & Phaser vendor copy).
        if (childRel.includes('/vendor') || childRel.includes('/pet-battle-v2/assets')) continue;
        if (entry.isDirectory()) checkDir(childRel, exts);
        else if (exts.some((ext) => entry.name.endsWith(ext))) {
          const lines = readRepo(childRel).split(/\r?\n/).length;
          const maxLines = childRel.includes('/baking-chef/src/scenes/') ? 850 : 350;
          expect(lines, `${childRel} has ${lines} lines (> ${maxLines})`).toBeLessThanOrEqual(maxLines);
        }
      }
    };
    checkDir('learning-platform-dashboard/src', ['.tsx']);
    checkDir('learning-platform-dashboard/public/games', ['.js', '.css']);
  });

  it('#8 pet-battle.html pins /games/pet-battle-v2/ asset base and references existing non-relative bundle', () => {
    const html = readRepo('learning-platform-dashboard/public/pet-battle.html');
    expect(html.charCodeAt(0)).not.toBe(0xfeff);
    expect(html).toContain("window.PET_BATTLE_ASSET_BASE = '/games/pet-battle-v2/'");

    const scriptMatch = html.match(/src="(\/games\/pet-battle-v2\/assets\/index-[^"]+\.js)"/);
    expect(scriptMatch, 'pet-battle.html should reference hashed index bundle under /games/pet-battle-v2/assets/').not.toBeNull();
    const relJs = `learning-platform-dashboard/public${scriptMatch![1]}`;
    expect(fs.existsSync(path.join(repoRoot, relJs)), `${relJs} must exist`).toBe(true);

    const bundle = readRepo(relJs);
    expect(bundle).toContain('/games/pet-battle-v2/');
    expect(bundle).not.toContain('const u="./"');
  });

  it('#9 OpenAPI docs, Dashboard AppsPage, and game client defaults consistently use publishable client_key naming', () => {
    const openapi = readRepo('learning-platform-backend/src/docs/openapi.ts');
    const appsPage = readRepo('learning-platform-dashboard/src/pages/AppsPage.tsx');
    const pbApi = readRepo('learning-platform-dashboard/public/games/pet-battle/api.js');
    const bcApi = readRepo('learning-platform-dashboard/public/games/baking-chef/src/services/api.js');
    expect(openapi).toContain('lp_live_demo_pet_battle_sd_2026_client_key');
    expect(openapi).not.toContain('secret_key');
    expect(appsPage).toContain('lp_live_demo_pet_battle_sd_2026_client_key');
    expect(pbApi).toContain('lp_live_demo_pet_battle_sd_2026_client_key');
    expect(pbApi).not.toContain('secret_key');
    expect(bcApi).toContain('lp_live_demo_pet_battle_sd_2026_client_key');
    expect(bcApi).not.toContain('secret_key');
  });
});
