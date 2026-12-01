import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, X } from 'lucide-react';
import { API_BASE_URL } from '../../api/client';
import type { ClientApp, Deck } from '../../api/types';

interface QrShareModalProps {
  app: ClientApp;
  decks: Deck[];
  plainApiKey: string;
  onClose: () => void;
}

export function QrShareModal({ app, decks, plainApiKey, onClose }: QrShareModalProps) {
  const [gamePath, setGamePath] = useState<'/pet-battle.html' | '/baking-chef.html'>('/pet-battle.html');
  const [deckId, setDeckId] = useState<string>(decks[0]?.id ?? '');
  const [keyInput, setKeyInput] = useState<string>(plainApiKey);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const shareUrl = (() => {
    const qs = new URLSearchParams();
    if (API_BASE_URL) qs.set('baseUrl', API_BASE_URL);
    if (keyInput.trim()) qs.set('apiKey', keyInput.trim());
    if (deckId) qs.set('deckId', deckId);
    return `${origin}${gamePath}?${qs.toString()}`;
  })();

  useEffect(() => {
    QRCode.toDataURL(shareUrl, { width: 200, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [shareUrl]);

  async function handleCopy() {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-lg max-w-md w-full p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Tautan &amp; QR Akses Siswa</h3>
            <p className="text-xs text-slate-500">{app.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Pilih Aplikasi Game</label>
            <select
              value={gamePath}
              onChange={(e) => setGamePath(e.target.value as '/pet-battle.html' | '/baking-chef.html')}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
            >
              <option value="/pet-battle.html">Game 1: Pet Battle &amp; Evolution</option>
              <option value="/baking-chef.html">Game 2: Baking Chef</option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Deck Materi Default</label>
            <select
              value={deckId}
              onChange={(e) => setDeckId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
            >
              <option value="">Semua Deck Aktif</option>
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">X-API-Key Klien</label>
            <input
              type="text"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Tempel X-API-Key aplikasi..."
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-mono text-xs"
            />
          </div>
        </div>

        {qrDataUrl && (
          <div className="flex flex-col items-center py-2 bg-slate-50 rounded-lg border border-slate-200">
            <img src={qrDataUrl} alt="QR Code Game" className="w-44 h-44" />
            <p className="text-[11px] text-slate-500 mt-1">Pindai dari browser tablet / perangkat siswa</p>
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={shareUrl}
            className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 font-mono text-[11px] text-slate-600"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Tersalin' : 'Salin'}
          </button>
        </div>
      </div>
    </div>
  );
}
