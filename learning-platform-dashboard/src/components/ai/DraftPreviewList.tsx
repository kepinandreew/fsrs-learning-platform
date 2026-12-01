import { Dispatch, SetStateAction } from 'react';
import { Save, Trash2 } from 'lucide-react';
import type { DraftFlashcard, DraftQuiz } from '../../api/types';

interface DraftPreviewListProps {
  draftCards: (DraftFlashcard & { selected: boolean })[];
  draftQuizzes: (DraftQuiz & { selected: boolean })[];
  saving: boolean;
  setDraftCards: Dispatch<SetStateAction<(DraftFlashcard & { selected: boolean })[]>>;
  setDraftQuizzes: Dispatch<SetStateAction<(DraftQuiz & { selected: boolean })[]>>;
  onDiscard: () => void;
  onSaveApproved: () => void;
}

export function DraftPreviewList({
  draftCards,
  draftQuizzes,
  saving,
  setDraftCards,
  setDraftQuizzes,
  onDiscard,
  onSaveApproved,
}: DraftPreviewListProps) {
  if (draftCards.length === 0 && draftQuizzes.length === 0) return null;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <h2 className="text-sm font-bold text-slate-900">
          Pratinjau Draf ({draftCards.filter((c) => c.selected).length} Flashcard,{' '}
          {draftQuizzes.filter((q) => q.selected).length} Pilihan Ganda)
        </h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onDiscard}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Buang Draf
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onSaveApproved}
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
  );
}
