import { useEffect, useState, FormEvent } from 'react';
import { Upload, FileText, Save, Trash2 } from 'lucide-react';
import { aiApi, decksApi } from '../api/client';
import type { AiStatus, Deck, DraftFlashcard, DraftQuiz } from '../api/types';

const ENGLISH_SD_PRESETS = [
  {
    label: 'Buah & Makanan (Food)',
    text: 'Kosakata Bahasa Inggris dasar tentang buah dan makanan untuk siswa SD: Apple artinya Apel, Banana artinya Pisang, Orange artinya Jeruk, Bread artinya Roti, Milk artinya Susu, dan Water artinya Air.',
  },
  {
    label: 'Hewan Peliharaan & Alam',
    text: 'Kosakata Bahasa Inggris dasar tentang hewan dan alam untuk siswa SD: Cat artinya Kucing, Dog artinya Anjing, Bird artinya Burung, Fish artinya Ikan, Sun artinya Matahari, dan Rain artinya Hujan.',
  },
  {
    label: 'Benda di Ruang Kelas',
    text: 'Kosakata Bahasa Inggris dasar tentang benda di sekolah untuk siswa SD: Book artinya Buku, Pencil artinya Pensil, Bag artinya Tas, Chair artinya Kursi, Table artinya Meja, dan Eraser artinya Penghapus.',
  },
];

export function AiGeneratorPage() {
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [decks, setDecks] = useState<Deck[]>([]);
  const [deckId, setDeckId] = useState('');
  const [sourceMode, setSourceMode] = useState<'text' | 'file'>('text');

  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [flashcardCount, setFlashcardCount] = useState(5);
  const [includeQuiz, setIncludeQuiz] = useState(true);
  const [instructions, setInstructions] = useState('');

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [draftCards, setDraftCards] = useState<(DraftFlashcard & { selected: boolean })[]>([]);
  const [draftQuizzes, setDraftQuizzes] = useState<(DraftQuiz & { selected: boolean })[]>([]);

  useEffect(() => {
    Promise.all([aiApi.status(), decksApi.list()])
      .then(([sData, dList]) => {
        setStatus(sData);
        setDecks(dList);
        if (dList[0]) setDeckId(dList[0].id);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Gagal memuat status layanan AI'));
  }, []);

  async function handleGenerate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setGenerating(true);

    try {
      const res = await aiApi.generate({
        deckId,
        text: sourceMode === 'text' ? text : undefined,
        file: sourceMode === 'file' ? file : null,
        flashcardCount,
        includeQuiz,
        choicesCount: 4,
        instructions: instructions.trim() || undefined,
        verifyWithAi: true,
        save: false,
      });

      setDraftCards((res.draft?.flashcards ?? []).map((fc) => ({ ...fc, selected: true })));
      setDraftQuizzes((res.draft?.quizzes ?? []).map((qz) => ({ ...qz, selected: true })));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyusun draf soal melalui API AI');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveApproved() {
    if (!deckId) return;
    const selectedCards = draftCards.filter((c) => c.selected).map(({ selected: _s, ...rest }) => rest);
    const selectedQuizzes = draftQuizzes.filter((q) => q.selected).map(({ selected: _s, ...rest }) => rest);

    if (selectedCards.length === 0 && selectedQuizzes.length === 0) return;

    setSaving(true);
    setError(null);
    try {
      const res = await aiApi.commit({
        deckId,
        flashcards: selectedCards,
        quizzes: selectedQuizzes,
      });
      setSuccessMsg(
        `Berhasil menyimpan ${res.counts.flashcards} Flashcard dan ${res.counts.quizzes} soal Pilihan Ganda ke deck.`,
      );
      setDraftCards([]);
      setDraftQuizzes([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan draf soal');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900">AI Content Generator</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Alat bantu penyusunan draf Flashcard dan soal Pilihan Ganda dari teks materi atau berkas PDF.
          </p>
        </div>
        {status && (
          <span
            className={`self-start px-2.5 py-1 rounded border text-xs font-medium ${
              status.configured
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {status.configured ? `Layanan Aktif (${status.model})` : 'GEMINI_API_KEY belum diatur'}
          </span>
        )}
      </div>

      {error && <div className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>}
      {successMsg && (
        <div className="px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
          {successMsg}
        </div>
      )}

      <form onSubmit={handleGenerate} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Deck Tujuan *</label>
            <select
              required
              value={deckId}
              onChange={(e) => setDeckId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Jumlah Flashcard</label>
            <input
              type="number"
              min={1}
              max={20}
              value={flashcardCount}
              onChange={(e) => setFlashcardCount(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={includeQuiz}
                onChange={(e) => setIncludeQuiz(e.target.checked)}
              />
              Sertakan soal Pilihan Ganda (4 opsi)
            </label>
          </div>
        </div>

        <div className="flex gap-2 border-b border-slate-200 pb-2 text-xs">
          <button
            type="button"
            onClick={() => setSourceMode('text')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium ${
              sourceMode === 'text' ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'text-slate-600'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Input Teks Materi
          </button>
          <button
            type="button"
            onClick={() => setSourceMode('file')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium ${
              sourceMode === 'file' ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'text-slate-600'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            Unggah Dokumen PDF / TXT
          </button>
        </div>

        {sourceMode === 'text' ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-500">Contoh materi Bahasa Inggris SD:</span>
              {ENGLISH_SD_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setText(p.text)}
                  className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 text-slate-700"
                >
                  {p.label}
                </button>
              ))}
            </div>
            <textarea
              required
              rows={5}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Tempel ringkasan materi kosakata Bahasa Inggris SD di sini..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
        ) : (
          <div>
            <input
              type="file"
              required
              accept=".pdf,.txt,.md"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-slate-300 file:bg-slate-50 file:text-xs file:font-medium"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Instruksi Tambahan (Opsional)</label>
          <input
            type="text"
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="Contoh: Gunakan kalimat sederhana untuk siswa kelas 3 SD"
            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={generating || !deckId}
          className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold"
        >
          {generating ? 'Menyusun Draf Soal...' : 'Buat Draf Materi'}
        </button>
      </form>

      {(draftCards.length > 0 || draftQuizzes.length > 0) && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              Pratinjau Draf ({draftCards.filter((c) => c.selected).length} Flashcard,{' '}
              {draftQuizzes.filter((q) => q.selected).length} Pilihan Ganda)
            </h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraftCards([]);
                  setDraftQuizzes([]);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Buang Draf
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveApproved}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Menyimpan...' : 'Simpan ke Bank Soal'}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Draf Flashcard</h3>
            {draftCards.map((fc, idx) => (
              <div key={fc.tempId} className="p-3 rounded-lg border border-slate-200 flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={fc.selected}
                  onChange={(e) =>
                    setDraftCards((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, selected: e.target.checked } : item)),
                    )
                  }
                  className="mt-2"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1">
                  <input
                    type="text"
                    value={fc.front}
                    onChange={(e) =>
                      setDraftCards((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, front: e.target.value } : item)),
                      )
                    }
                    className="px-2.5 py-1.5 rounded border border-slate-300 text-sm"
                  />
                  <input
                    type="text"
                    value={fc.back}
                    onChange={(e) =>
                      setDraftCards((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, back: e.target.value } : item)),
                      )
                    }
                    className="px-2.5 py-1.5 rounded border border-slate-300 text-sm"
                  />
                </div>
              </div>
            ))}
          </div>

          {draftQuizzes.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Draf Pilihan Ganda</h3>
              {draftQuizzes.map((qz, idx) => (
                <div key={idx} className="p-3 rounded-lg border border-slate-200 flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={qz.selected}
                    onChange={(e) =>
                      setDraftQuizzes((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, selected: e.target.checked } : item)),
                      )
                    }
                    className="mt-2"
                  />
                  <div className="space-y-2 flex-1">
                    <input
                      type="text"
                      value={qz.question}
                      onChange={(e) =>
                        setDraftQuizzes((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, question: e.target.value } : item)),
                        )
                      }
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300 text-sm font-medium"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                      {qz.choices.map((c, cIdx) => (
                        <div
                          key={cIdx}
                          className={`px-2.5 py-1 rounded border ${
                            qz.correctIndex === cIdx
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold'
                              : 'bg-slate-50 border-slate-200 text-slate-600'
                          }`}
                        >
                          {String.fromCharCode(65 + cIdx)}. {c}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default AiGeneratorPage;
