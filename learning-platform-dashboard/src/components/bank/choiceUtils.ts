export function normalizeMultipleChoiceInput(
  rawChoices: string[],
  selectedIdx: number,
): { choices: string[]; correctIndex: number } {
  const selectedText = (rawChoices[selectedIdx] ?? '').trim();
  if (!selectedText) {
    throw new Error('Pilihan jawaban yang ditandai benar tidak boleh kosong.');
  }

  const choices: string[] = [];
  let remappedCorrect = -1;

  rawChoices.forEach((raw, idx) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    if (idx === selectedIdx) remappedCorrect = choices.length;
    choices.push(trimmed);
  });

  if (choices.length < 2) {
    throw new Error('Soal Pilihan Ganda memerlukan minimal 2 pilihan jawaban terisi.');
  }
  if (remappedCorrect < 0) {
    throw new Error('Pilih salah satu opsi jawaban yang benar.');
  }

  return { choices, correctIndex: remappedCorrect };
}
