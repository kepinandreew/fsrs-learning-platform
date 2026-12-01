import type { PortableDeckItem } from '../../api/types';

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

export function downloadDeckCsv(deckTitle: string, items: PortableDeckItem[]): void {
  const header =
    'type,front,back,question,choiceA,choiceB,choiceC,choiceD,correctLetter,sourceFront,explanation,tags,imageUrl,audioUrl';
  const rows = items.map((it) => {
    if (it.type === 'FLASHCARD') {
      return [
        'FLASHCARD',
        escapeCsvCell(it.front),
        escapeCsvCell(it.back),
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        escapeCsvCell((it.tags ?? []).join('|')),
        escapeCsvCell(it.imageUrl),
        escapeCsvCell(it.audioUrl),
      ].join(',');
    }
    const ch = it.choices ?? [];
    const letter = String.fromCharCode(65 + Math.max(0, Math.min(3, it.correctIndex ?? 0)));
    return [
      'MULTIPLE_CHOICE',
      '',
      '',
      escapeCsvCell(it.question),
      escapeCsvCell(ch[0]),
      escapeCsvCell(ch[1]),
      escapeCsvCell(ch[2]),
      escapeCsvCell(ch[3]),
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
  a.download = `deck-${deckTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseDeckCsvText(rawText: string): PortableDeckItem[] {
  const raw = rawText.replace(/^\uFEFF/, '').trim();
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
    const tags = getCell(c, 'tags')
      .split(/[|,]/)
      .map((t) => t.trim())
      .filter(Boolean);
    const imageUrl = getCell(c, 'imageurl') || null;
    const audioUrl = getCell(c, 'audiourl') || null;
    if (rType === 'FLASHCARD' && getCell(c, 'front') && getCell(c, 'back')) {
      parsed.push({
        type: 'FLASHCARD',
        front: getCell(c, 'front'),
        back: getCell(c, 'back'),
        tags,
        imageUrl,
        audioUrl,
      });
    } else if (rType === 'MULTIPLE_CHOICE' && getCell(c, 'question')) {
      const ch = [getCell(c, 'choicea'), getCell(c, 'choiceb'), getCell(c, 'choicec'), getCell(c, 'choiced')].filter(
        Boolean,
      );
      const idx = Math.max(
        0,
        Math.min(ch.length - 1, 'ABCD'.indexOf((getCell(c, 'correctletter') || 'A').toUpperCase())),
      );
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
  return parsed;
}
