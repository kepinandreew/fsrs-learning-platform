import { Search, Pencil, Trash2, RotateCcw, CheckCircle2, Link2 } from 'lucide-react';
import type { ItemType, LearningItem, PaginationMeta } from '../../api/types';

interface ItemListProps {
  loading: boolean;
  items: LearningItem[];
  flashcardsInDeck: LearningItem[];
  filterType: 'ALL' | ItemType;
  searchQuery: string;
  page: number;
  pageMeta: PaginationMeta | null;
  onFilterType: (val: 'ALL' | ItemType) => void;
  onSearch: (val: string) => void;
  onPageChange: (nextPage: number) => void;
  onEdit: (item: LearningItem) => void;
  onDelete: (item: LearningItem) => void;
  onRestore: (item: LearningItem) => void;
  onQuickQuiz: (fc: LearningItem) => void;
}

export function ItemList({
  loading,
  items,
  flashcardsInDeck,
  filterType,
  searchQuery,
  page,
  pageMeta,
  onFilterType,
  onSearch,
  onPageChange,
  onEdit,
  onDelete,
  onRestore,
  onQuickQuiz,
}: ItemListProps) {
  return (
    <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-sm font-bold text-slate-900">Daftar Materi ({items.length})</h2>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Cari materi..."
              className="pl-8 pr-3 py-1 rounded-lg border border-slate-300 text-xs"
            />
          </div>
          <div className="flex gap-1 bg-slate-100 p-1 rounded-lg text-xs">
            {(['ALL', 'FLASHCARD', 'MULTIPLE_CHOICE'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onFilterType(t)}
                className={`px-2 py-0.5 rounded font-medium ${
                  filterType === t ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
                }`}
              >
                {t === 'ALL' ? 'Semua' : t === 'FLASHCARD' ? 'Flashcard' : 'Pilihan Ganda'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-slate-500">Memuat materi...</div>
      ) : items.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">Belum ada materi untuk filter ini.</div>
      ) : (
        <div className="divide-y divide-slate-200 max-h-[620px] overflow-y-auto">
          {items.map((item) => {
            const linkedFc =
              item.type === 'MULTIPLE_CHOICE' && item.sourceFlashcardId
                ? flashcardsInDeck.find((f) => f.id === item.sourceFlashcardId)
                : null;
            return (
              <div key={item.id} className="p-4 flex items-start justify-between gap-3 hover:bg-slate-50/60">
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  {item.imageUrl && !item.imageUrl.includes('example.com') && (
                    <img
                      src={item.imageUrl}
                      alt=""
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="w-11 h-11 rounded-lg border border-slate-200 object-contain bg-slate-50 shrink-0"
                    />
                  )}

                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                          item.type === 'FLASHCARD'
                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {item.type === 'FLASHCARD' ? 'Flashcard' : 'Pilihan Ganda'}
                      </span>
                      {!item.isActive && (
                        <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-semibold">
                          Arsip
                        </span>
                      )}
                      {linkedFc && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px]">
                          <Link2 className="w-3 h-3" />
                          {linkedFc.front}
                        </span>
                      )}
                      {item.tags.map((t) => (
                        <span key={t} className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">
                          #{t}
                        </span>
                      ))}
                    </div>

                    {item.type === 'FLASHCARD' ? (
                      <div className="text-sm">
                        <span className="font-semibold text-slate-900">{item.front}</span>
                        <span className="text-slate-400 mx-2">&rarr;</span>
                        <span className="text-slate-700">{item.back}</span>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-slate-900">{item.question}</p>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs">
                          {(item.choices ?? []).map((c, idx) => (
                            <li
                              key={idx}
                              className={`flex items-center gap-1.5 px-2 py-1 rounded border ${
                                item.correctIndex === idx
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-medium'
                                  : 'bg-slate-50 border-slate-200 text-slate-600'
                              }`}
                            >
                              <CheckCircle2
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  item.correctIndex === idx ? 'text-emerald-600' : 'text-slate-300'
                                }`}
                              />
                              <span className="truncate">
                                {String.fromCharCode(65 + idx)}. {c}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {item.type === 'FLASHCARD' && item.isActive && (
                    <button
                      type="button"
                      onClick={() => onQuickQuiz(item)}
                      className="px-2 py-1 rounded border border-slate-200 hover:bg-slate-50 text-[11px] font-medium text-slate-700"
                    >
                      + Kuis
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onEdit(item)}
                    className="p-1.5 rounded text-slate-400 hover:text-blue-600 hover:bg-blue-50"
                    title="Edit"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  {item.isActive ? (
                    <button
                      type="button"
                      onClick={() => onDelete(item)}
                      className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Hapus"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onRestore(item)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 text-[11px] font-medium"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Pulihkan
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {pageMeta && pageMeta.totalPages > 1 && (
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
          <span className="text-slate-600">
            Halaman {pageMeta.page} / {pageMeta.totalPages} ({pageMeta.total} materi)
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(Math.max(1, page - 1))}
              className="px-2.5 py-1 rounded border border-slate-300 bg-white disabled:opacity-40"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= pageMeta.totalPages}
              onClick={() => onPageChange(Math.min(pageMeta.totalPages, page + 1))}
              className="px-2.5 py-1 rounded border border-slate-300 bg-white disabled:opacity-40"
            >
              Berikutnya
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
