import { useEffect, useRef, useState, ChangeEvent, FormEvent } from 'react';
import { Plus, Trash2, Download, Upload, RotateCcw } from 'lucide-react';
import { appsApi, decksApi, itemsApi } from '../api/client';
import type { ClientApp, Deck, ItemType, LearningItem, PaginationMeta, PortableDeckItem } from '../api/types';
import { ItemForm } from '../components/bank/ItemForm';
import { ItemList } from '../components/bank/ItemList';

function escapeCsvCell(val: string | null | undefined): string {
  const s = (val ?? '').replace(/\r?\n/g, ' ');
  return /[",;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function parseCsvLine(line: string, delim: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQ = !inQ;
      }
    } else if (ch === delim && !inQ) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function QuestionBankPage() {
  const [apps, setApps] = useState<ClientApp[]>([]);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [decks, setDecks] = useState<Deck[]>([]);
  const [selectedDeckId, setSelectedDeckId] = useState('');
  const [items, setItems] = useState<LearningItem[]>([]);
  const [pageMeta, setPageMeta] = useState<PaginationMeta | null>(null);
  const [page, setPage] = useState(1);
  const [showArchived, setShowArchived] = useState(false);

  const [filterType, setFilterType] = useState<'ALL' | ItemType>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingItem, setEditingItem] = useState<LearningItem | null>(null);
  const [quickQuizCard, setQuickQuizCard] = useState<LearningItem | null>(null);

  const [showNewDeck, setShowNewDeck] = useState(false);
  const [newDeckTitle, setNewDeckTitle] = useState('');
  const [newDeckDesc, setNewDeckDesc] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function loadDecks(appId?: string, includeInactive = showArchived) {
    const appList = apps.length > 0 ? apps : await appsApi.list();
    if (apps.length === 0) setApps(appList);
    const targetApp = appId || selectedAppId || appList[0]?.id || '';
    if (!selectedAppId && targetApp) setSelectedAppId(targetApp);
    const deckList = await decksApi.list(targetApp || undefined, includeInactive);
    setDecks(deckList);
    if (!deckList.some((d) => d.id === selectedDeckId)) {
      setSelectedDeckId(deckList[0]?.id ?? '');
    }
  }

  async function loadItems(deckId = selectedDeckId) {
    if (!deckId) {
      setItems([]);
      setPageMeta(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await itemsApi.list({
        deckId,
        type: filterType === 'ALL' ? undefined : filterType,
        search: searchQuery.trim() || undefined,
        includeInactive: showArchived,
        page,
        pageSize: 50,
      });
      setItems(res.items);
      setPageMeta(res.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat materi');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDecks().catch((err) => setError(err instanceof Error ? err.message : 'Gagal memuat deck'));
  }, [showArchived]);

  useEffect(() => {
    loadItems(selectedDeckId);
  }, [selectedDeckId, filterType, searchQuery, page, showArchived]);

  async function handleCreateDeck(e: FormEvent) {
    e.preventDefault();
    if (!selectedAppId || !newDeckTitle.trim()) return;
    setError(null);
    try {
      const created = await decksApi.create({
        appId: selectedAppId,
        title: newDeckTitle.trim(),
        description: newDeckDesc.trim() || undefined,
      });
      setNewDeckTitle('');
      setNewDeckDesc('');
      setShowNewDeck(false);
      await loadDecks(selectedAppId);
      setSelectedDeckId(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat deck');
    }
  }

  async function handleDeleteDeck() {
    const cur = decks.find((d) => d.id === selectedDeckId);
    if (!cur || !confirm(`Arsipkan deck "${cur.title}"?`)) return;
    try {
      await decksApi.remove(cur.id);
      await loadDecks(selectedAppId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus deck');
    }
  }

  async function handleExportCsv() {
    const cur = decks.find((d) => d.id === selectedDeckId);
    if (!cur) return;
    try {
      const pkg = await decksApi.exportDeck(cur.id);
      const header = 'type,front,back,question,choiceA,choiceB,choiceC,choiceD,correctLetter,sourceFront,explanation,tags,imageUrl,audioUrl';
      const rows = pkg.items.map((it) => {
        if (it.type === 'FLASHCARD') {
          return [
            'FLASHCARD',
            escapeCsvCell(it.front),
            escapeCsvCell(it.back),
            '', '', '', '', '', '', '', '',
            escapeCsvCell((it.tags ?? []).join('|')),
            escapeCsvCell(it.imageUrl),
            escapeCsvCell(it.audioUrl),
          ].join(',');
        }
        const ch = it.choices ?? [];
        const letter = String.fromCharCode(65 + Math.max(0, Math.min(3, it.correctIndex ?? 0)));
        return [
          'MULTIPLE_CHOICE', '', '',
          escapeCsvCell(it.question),
          escapeCsvCell(ch[0]), escapeCsvCell(ch[1]), escapeCsvCell(ch[2]), escapeCsvCell(ch[3]),
          letter,
          escapeCsvCell(it.sourceFront),
          escapeCsvCell(it.explanation),
          escapeCsvCell((it.tags ?? []).join('|')),
          escapeCsvCell(it.imageUrl),
          escapeCsvCell(it.audioUrl),
        ].join(',');
      });
      const blob = new Blob([`\uFEFF${[header, ...rows].join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `deck-${cur.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengekspor CSV');
    }
  }

  async function handleImportFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f || !selectedDeckId) return;
    setError(null);
    setNotice(null);
    try {
      const raw = (await f.text()).replace(/^\uFEFF/, '').trim();
      const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) throw new Error('Berkas CSV kosong.');
      const delim = lines[0]!.includes(';') && !lines[0]!.includes(',') ? ';' : ',';
      const cols = parseCsvLine(lines[0]!, delim).map((c) => c.toLowerCase());
      const getCell = (cells: string[], name: string) => {
        const idx = cols.indexOf(name.toLowerCase());
        return idx >= 0 ? (cells[idx] ?? '').trim() : '';
      };
      const parsed: PortableDeckItem[] = [];
      for (let i = 1; i < lines.length; i++) {
        const c = parseCsvLine(lines[i]!, delim);
        const rType = (getCell(c, 'type') || (getCell(c, 'question') ? 'MULTIPLE_CHOICE' : 'FLASHCARD')).toUpperCase();
        const tags = getCell(c, 'tags').split(/[|,]/).map((t) => t.trim()).filter(Boolean);
        const imageUrl = getCell(c, 'imageurl') || null;
        const audioUrl = getCell(c, 'audiourl') || null;
        if (rType === 'FLASHCARD' && getCell(c, 'front') && getCell(c, 'back')) {
          parsed.push({ type: 'FLASHCARD', front: getCell(c, 'front'), back: getCell(c, 'back'), tags, imageUrl, audioUrl });
        } else if (rType === 'MULTIPLE_CHOICE' && getCell(c, 'question')) {
          const ch = [getCell(c, 'choicea'), getCell(c, 'choiceb'), getCell(c, 'choicec'), getCell(c, 'choiced')].filter(Boolean);
          const idx = Math.max(0, Math.min(ch.length - 1, 'ABCD'.indexOf((getCell(c, 'correctletter') || 'A').toUpperCase())));
          if (ch.length >= 2) {
            parsed.push({
              type: 'MULTIPLE_CHOICE',
              question: getCell(c, 'question'),
              choices: ch,
              correctIndex: idx,
              sourceFront: getCell(c, 'sourcefront') || null,
              explanation: getCell(c, 'explanation') || null,
              tags,
              imageUrl,
              audioUrl,
            });
          }
        }
      }
      const res = await decksApi.importDeck(selectedDeckId, parsed);
      setNotice(`${res.counts.flashcards} Flashcard & ${res.counts.quizzes} Pilihan Ganda berhasil diimpor.`);
      await loadItems(selectedDeckId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengimpor berkas CSV');
    }
  }

  const currentDeck = decks.find((d) => d.id === selectedDeckId) ?? null;
  const flashcardsInDeck = items.filter((i) => i.type === 'FLASHCARD');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Manajemen Bank Soal</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Pengelolaan deck materi Flashcard dan soal evaluasi Multiple Choice.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => {
                setShowArchived(e.target.checked);
                setPage(1);
              }}
            />
            Tampilkan Arsip
          </label>
          <button
            type="button"
            onClick={() => setShowNewDeck((v) => !v)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            Deck Baru
          </button>
        </div>
      </div>

      {error && <div className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>}
      {notice && <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">{notice}</div>}

      {showNewDeck && (
        <form onSubmit={handleCreateDeck} className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            required
            value={newDeckTitle}
            onChange={(e) => setNewDeckTitle(e.target.value)}
            placeholder="Judul Deck (mis. Kosakata Hewan SD)"
            className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <input
            type="text"
            value={newDeckDesc}
            onChange={(e) => setNewDeckDesc(e.target.value)}
            placeholder="Deskripsi singkat"
            className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
          />
          <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">
            Simpan Deck
          </button>
        </form>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedAppId}
            onChange={(e) => {
              setSelectedAppId(e.target.value);
              setPage(1);
              loadDecks(e.target.value);
            }}
            className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
          >
            {apps.map((a) => (
              <option key={a.id} value={a.id}>
                Aplikasi: {a.name}
              </option>
            ))}
          </select>

          <select
            value={selectedDeckId}
            onChange={(e) => {
              setSelectedDeckId(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white font-medium"
          >
            {decks.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title} {!d.isActive ? '(Arsip)' : ''}
              </option>
            ))}
          </select>
        </div>

        {currentDeck && (
          <div className="flex flex-wrap items-center gap-2">
            <input ref={fileInputRef} type="file" accept=".csv" onChange={handleImportFile} className="hidden" />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
            >
              <Upload className="w-3.5 h-3.5" />
              Impor CSV
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor CSV
            </button>
            {currentDeck.isActive ? (
              <button
                type="button"
                onClick={handleDeleteDeck}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-medium"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus Deck
              </button>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  await decksApi.update(currentDeck.id, { isActive: true });
                  await loadDecks(selectedAppId);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-medium"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Pulihkan Deck
              </button>
            )}
          </div>
        )}
      </div>

      {selectedDeckId && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <ItemForm
            deckId={selectedDeckId}
            flashcardsInDeck={flashcardsInDeck}
            editingItem={editingItem}
            quickQuizFromCard={quickQuizCard}
            onSaved={() => loadItems(selectedDeckId)}
            onCancelEdit={() => {
              setEditingItem(null);
              setQuickQuizCard(null);
            }}
            onError={setError}
          />

          <ItemList
            loading={loading}
            items={items}
            flashcardsInDeck={flashcardsInDeck}
            filterType={filterType}
            searchQuery={searchQuery}
            page={page}
            pageMeta={pageMeta}
            onFilterType={(t) => {
              setFilterType(t);
              setPage(1);
            }}
            onSearch={(q) => {
              setSearchQuery(q);
              setPage(1);
            }}
            onPageChange={setPage}
            onEdit={(it) => {
              setQuickQuizCard(null);
              setEditingItem(it);
            }}
            onDelete={async (it) => {
              if (!confirm('Hapus materi ini dari daftar aktif?')) return;
              await itemsApi.remove(it.id);
              await loadItems(selectedDeckId);
            }}
            onRestore={async (it) => {
              await itemsApi.update(it.id, { isActive: true });
              await loadItems(selectedDeckId);
            }}
            onQuickQuiz={(fc) => {
              setEditingItem(null);
              setQuickQuizCard(fc);
            }}
          />
        </div>
      )}
    </div>
  );
}

export default QuestionBankPage;
