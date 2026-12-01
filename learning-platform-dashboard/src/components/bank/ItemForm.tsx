import { useEffect, useState, FormEvent } from 'react';
import { Plus, Pencil } from 'lucide-react';
import { itemsApi } from '../../api/client';
import type { ItemType, LearningItem } from '../../api/types';

interface ItemFormProps {
  deckId: string;
  flashcardsInDeck: LearningItem[];
  editingItem: LearningItem | null;
  quickQuizFromCard: LearningItem | null;
  onSaved: () => Promise<void> | void;
  onCancelEdit: () => void;
  onError: (msg: string | null) => void;
}

export function ItemForm({
  deckId,
  flashcardsInDeck,
  editingItem,
  quickQuizFromCard,
  onSaved,
  onCancelEdit,
  onError,
}: ItemFormProps) {
  const [itemType, setItemType] = useState<ItemType>('FLASHCARD');
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [question, setQuestion] = useState('');
  const [choices, setChoices] = useState<string[]>(['', '', '', '']);
  const [correctIndex, setCorrectIndex] = useState(0);
  const [explanation, setExplanation] = useState('');
  const [sourceFlashcardId, setSourceFlashcardId] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [audioUrlInput, setAudioUrlInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (editingItem) {
      setItemType(editingItem.type);
      setFront(editingItem.front ?? '');
      setBack(editingItem.back ?? '');
      setQuestion(editingItem.question ?? '');
      const ch = editingItem.choices ?? [];
      setChoices([ch[0] ?? '', ch[1] ?? '', ch[2] ?? '', ch[3] ?? '']);
      setCorrectIndex(editingItem.correctIndex ?? 0);
      setExplanation(editingItem.explanation ?? '');
      setSourceFlashcardId(editingItem.sourceFlashcardId ?? '');
      setTagsInput(editingItem.tags.join(', '));
      setImageUrlInput(editingItem.imageUrl ?? '');
      setAudioUrlInput(editingItem.audioUrl ?? '');
      return;
    }
    if (quickQuizFromCard) {
      setItemType('MULTIPLE_CHOICE');
      setQuestion(`Apa arti dari kata "${quickQuizFromCard.front}" dalam Bahasa Indonesia?`);
      const distractors = flashcardsInDeck
        .filter((f) => f.id !== quickQuizFromCard.id && f.back)
        .slice(0, 3)
        .map((f) => f.back ?? '');
      setChoices([
        quickQuizFromCard.back ?? '',
        distractors[0] ?? '',
        distractors[1] ?? '',
        distractors[2] ?? '',
      ]);
      setCorrectIndex(0);
      setSourceFlashcardId(quickQuizFromCard.id);
      setExplanation(`"${quickQuizFromCard.front}" artinya "${quickQuizFromCard.back}".`);
      setTagsInput(quickQuizFromCard.tags.join(', '));
      setImageUrlInput(quickQuizFromCard.imageUrl ?? '');
      setAudioUrlInput(quickQuizFromCard.audioUrl ?? '');
    }
  }, [editingItem, quickQuizFromCard, flashcardsInDeck]);

  function resetFields() {
    setFront('');
    setBack('');
    setQuestion('');
    setChoices(['', '', '', '']);
    setCorrectIndex(0);
    setExplanation('');
    setSourceFlashcardId('');
    setTagsInput('');
    setImageUrlInput('');
    setAudioUrlInput('');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!deckId) return;
    onError(null);
    setSubmitting(true);

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const imageUrl = imageUrlInput.trim() || null;
    const audioUrl = audioUrlInput.trim() || null;

    try {
      if (editingItem) {
        if (editingItem.type === 'FLASHCARD') {
          await itemsApi.update(editingItem.id, {
            front: front.trim(),
            back: back.trim(),
            tags,
            imageUrl,
            audioUrl,
          });
        } else {
          const cleanChoices = choices.map((c) => c.trim()).filter(Boolean);
          await itemsApi.update(editingItem.id, {
            question: question.trim(),
            choices: cleanChoices,
            correctIndex: Math.min(correctIndex, Math.max(0, cleanChoices.length - 1)),
            explanation: explanation.trim() || null,
            sourceFlashcardId: sourceFlashcardId || null,
            tags,
            imageUrl,
            audioUrl,
          });
        }
      } else if (itemType === 'FLASHCARD') {
        await itemsApi.createFlashcard({
          deckId,
          front: front.trim(),
          back: back.trim(),
          tags,
          imageUrl,
          audioUrl,
        });
      } else {
        const cleanChoices = choices.map((c) => c.trim()).filter(Boolean);
        await itemsApi.createMultipleChoice({
          deckId,
          question: question.trim(),
          choices: cleanChoices,
          correctIndex: Math.min(correctIndex, Math.max(0, cleanChoices.length - 1)),
          explanation: explanation.trim() || null,
          sourceFlashcardId: sourceFlashcardId || null,
          tags,
          imageUrl,
          audioUrl,
        });
      }
      resetFields();
      onCancelEdit();
      await onSaved();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan materi');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-4 self-start"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
          {editingItem ? (
            <>
              <Pencil className="w-4 h-4 text-blue-600" />
              Edit Materi
            </>
          ) : (
            <>
              <Plus className="w-4 h-4 text-blue-600" />
              Tambah Materi
            </>
          )}
        </h2>

        {editingItem || quickQuizFromCard ? (
          <button
            type="button"
            onClick={() => {
              resetFields();
              onCancelEdit();
            }}
            className="px-2.5 py-1 rounded border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setItemType('FLASHCARD')}
              className={`px-2.5 py-1 text-xs font-medium rounded ${
                itemType === 'FLASHCARD' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              Flashcard
            </button>
            <button
              type="button"
              onClick={() => setItemType('MULTIPLE_CHOICE')}
              className={`px-2.5 py-1 text-xs font-medium rounded ${
                itemType === 'MULTIPLE_CHOICE' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              Pilihan Ganda
            </button>
          </div>
        )}
      </div>

      {itemType === 'FLASHCARD' ? (
        <>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Sisi Depan (Kata Bahasa Inggris) *
            </label>
            <input
              type="text"
              required
              value={front}
              onChange={(e) => setFront(e.target.value)}
              placeholder="Contoh: Apple"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Sisi Belakang (Arti Bahasa Indonesia) *
            </label>
            <input
              type="text"
              required
              value={back}
              onChange={(e) => setBack(e.target.value)}
              placeholder="Contoh: Apel"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
        </>
      ) : (
        <>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Pertanyaan Kuis *</label>
            <textarea
              required
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Tulis soal pilihan ganda..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              Pilihan Jawaban (pilih radio untuk jawaban benar) *
            </label>
            {choices.map((c, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="correctIndex"
                  checked={correctIndex === idx}
                  onChange={() => setCorrectIndex(idx)}
                />
                <input
                  type="text"
                  required={idx < 2}
                  value={c}
                  onChange={(e) => {
                    const next = [...choices];
                    next[idx] = e.target.value;
                    setChoices(next);
                  }}
                  placeholder={`Pilihan ${String.fromCharCode(65 + idx)}`}
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Sumber Flashcard (sourceFlashcardId)
            </label>
            <select
              value={sourceFlashcardId}
              onChange={(e) => setSourceFlashcardId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
            >
              <option value="">-- Tidak dikaitkan --</option>
              {flashcardsInDeck.map((fc) => (
                <option key={fc.id} value={fc.id}>
                  {fc.front} — {fc.back}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Penjelasan Jawaban</label>
            <input
              type="text"
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Opsional"
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
            />
          </div>
        </>
      )}

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">Tag Topik (pisahkan koma)</label>
        <input
          type="text"
          value={tagsInput}
          onChange={(e) => setTagsInput(e.target.value)}
          placeholder="buah, kosakata"
          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">URL Gambar (Opsional)</label>
          <input
            type="url"
            value={imageUrlInput}
            onChange={(e) => setImageUrlInput(e.target.value)}
            placeholder="https://..."
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">URL Audio (Opsional)</label>
          <input
            type="url"
            value={audioUrlInput}
            onChange={(e) => setAudioUrlInput(e.target.value)}
            placeholder="https://..."
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold"
      >
        {submitting ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Simpan Materi'}
      </button>
    </form>
  );
}
