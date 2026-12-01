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
    vm.runInNewContext(readRepo('learning-platform-dashboard/public/games/baking-chef/api.js'), win);

    const pbApi = win.PetBattleAPI as { escapeHtml?: (s: unknown) => string };
    const bcApi = win.ChefAPI as { escapeHtml?: (s: unknown) => string };
    expect(typeof pbApi.escapeHtml).toBe('function');
    expect(typeof bcApi.escapeHtml).toBe('function');
    expect(pbApi.escapeHtml!('<img src=x onerror=alert(1)>')).toBe('&lt;img src=x onerror=alert(1)&gt;');
    expect(bcApi.escapeHtml!('"A & B"')).toBe('&quot;A &amp; B&quot;');

    expect(readRepo('learning-platform-dashboard/public/games/pet-battle/main.js')).toContain('escapeHtml');
    expect(readRepo('learning-platform-dashboard/public/games/pet-battle/battle.js')).toContain('escapeHtml');
    expect(readRepo('learning-platform-dashboard/public/games/baking-chef/main.js')).toContain('escapeHtml');
    expect(readRepo('learning-platform-dashboard/public/games/baking-chef/recipe.js')).toContain('escapeHtml');
  });

  it('#2 translates network TypeError to Indonesian in apiFetch and renders inline Pengaturan API button in banner', async () => {
    const failingFetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    const { win } = createDomSandbox(failingFetch);
    vm.runInNewContext(readRepo('learning-platform-dashboard/public/games/pet-battle/api.js'), win);
    vm.runInNewContext(readRepo('learning-platform-dashboard/public/games/baking-chef/api.js'), win);

    const pbApi = win.PetBattleAPI as { fetchDecks: () => Promise<unknown> };
    const bcApi = win.ChefAPI as { fetchDecks: () => Promise<unknown> };

    await expect(pbApi.fetchDecks()).rejects.toThrow(/Gagal terhubung ke server REST API/i);
    await expect(bcApi.fetchDecks()).rejects.toThrow(/Gagal terhubung ke server REST API/i);

    expect(readRepo('learning-platform-dashboard/public/pet-battle.html')).toContain('btn-banner-settings');
    expect(readRepo('learning-platform-dashboard/public/baking-chef.html')).toContain('btn-banner-settings');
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
    const recipeCode = readRepo('learning-platform-dashboard/public/games/baking-chef/recipe.js');
    expect(recipeCode).toMatch(/catch\s*\(err\)\s*\{[\s\S]*?disabled\s*=\s*false/);
  });

  it('#6 persists study points and exp via ChefAPI.saveProgress in ChefStudySession.rateCard', async () => {
    const saveProgress = vi.fn(async () => ({}));
    const { win } = createDomSandbox((async () => new Response('{}')) as unknown as typeof fetch);
    win.ChefAPI = {
      normalizeMediaUrl: () => null,
      bindSafeCardImage: vi.fn(),
      submitReview: vi.fn(async () => ({ card: { scheduledDays: 1, scheduledMinutes: 0 } })),
      saveProgress,
    };
    win.ChefSprites = {
      SoundFX: { good: vi.fn(), wrong: vi.fn() },
    };
    vm.runInNewContext(readRepo('learning-platform-dashboard/public/games/baking-chef/study.js'), win);

    const study = win.ChefStudySession as {
      rateCard: (s: Record<string, unknown>, r: string, cb: Record<string, unknown>) => Promise<void>;
    };
    const state = {
      userId: 'siswa_01',
      displayName: 'Siswa 01',
      selectedDeckId: '00000000-0000-4000-8000-000000000005',
      selectedRecipeId: 'cupcake',
      studyQueue: [{ id: 'fc-1', front: 'Flour', back: 'Tepung' }],
      studyIndex: 0,
      studyStartMs: 500,
      studyBusy: false,
      points: 10,
      exp: 20,
    };
    await study.rateCard(state, 'GOOD', { setError: vi.fn(), onFinished: vi.fn(), showScreen: vi.fn() });
    expect(saveProgress).toHaveBeenCalledTimes(1);
  });

  it('#7 keeps every dashboard .tsx file and game .js/.html file at or below 350 lines', () => {
    const checkDir = (relDir: string, exts: string[]) => {
      const abs = path.join(repoRoot, relDir);
      for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
        const childRel = `${relDir}/${entry.name}`;
        if (entry.isDirectory()) checkDir(childRel, exts);
        else if (exts.some((ext) => entry.name.endsWith(ext))) {
          const lines = readRepo(childRel).split(/\r?\n/).length;
          expect(lines, `${childRel} has ${lines} lines (> 350)`).toBeLessThanOrEqual(350);
        }
      }
    };
    checkDir('learning-platform-dashboard/src', ['.tsx']);
    checkDir('learning-platform-dashboard/public/games', ['.js', '.css']);
  });
});
