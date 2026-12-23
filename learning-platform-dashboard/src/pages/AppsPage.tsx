import { useEffect, useState, FormEvent } from 'react';
import { Plus, RefreshCw, Ban, Copy, Check, Trash2, QrCode } from 'lucide-react';
import { appsApi, clearApiCache, decksApi } from '../api/client';
import type { ClientApp, Deck } from '../api/types';
import { QrShareModal } from '../components/apps/QrShareModal';

const DEMO_SEEDED_API_KEY = 'lp_live_demo_pet_battle_sd_2026_client_key';

export function AppsPage() {
  const [apps, setApps] = useState<ClientApp[]>([]);
  const [decks, setDecks] = useState<Deck[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [retention, setRetention] = useState(0.9);
  const [creating, setCreating] = useState(false);

  const [issuedKey, setIssuedKey] = useState<{ appId: string; appName: string; key: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [shareApp, setShareApp] = useState<ClientApp | null>(null);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [appList, deckList] = await Promise.all([appsApi.list(), decksApi.list()]);
      setApps(appList);
      setDecks(deckList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar aplikasi');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const res = await appsApi.create({
        name: name.trim(),
        description: description.trim() || undefined,
        requestRetention: retention,
      });
      setIssuedKey({ appId: res.app.id, appName: res.app.name, key: res.apiKey });
      setName('');
      setDescription('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mendaftarkan aplikasi');
    } finally {
      setCreating(false);
    }
  }

  async function handleRotateKey(app: ClientApp) {
    if (!confirm(`Putar ulang X-API-Key untuk "${app.name}"? Kunci lama tidak akan berlaku lagi.`)) return;
    setError(null);
    try {
      const res = await appsApi.rotateKey(app.id);
      setIssuedKey({ appId: res.app.id, appName: res.app.name, key: res.apiKey });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memutar ulang API Key');
    }
  }

  async function handleToggleActive(app: ClientApp) {
    setError(null);
    try {
      await appsApi.update(app.id, { isActive: !app.isActive });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status aplikasi');
    }
  }

  async function handleUpdateRetention(app: ClientApp, nextRetention: number) {
    if (nextRetention < 0.7 || nextRetention > 0.99) return;
    setError(null);
    try {
      await appsApi.update(app.id, { requestRetention: nextRetention });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah target retensi');
    }
  }

  async function handleDelete(app: ClientApp) {
    if (!confirm(`Hapus aplikasi "${app.name}"? Hanya aplikasi kosong yang dapat dihapus permanen.`)) return;
    setError(null);
    try {
      await appsApi.remove(app.id);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus aplikasi');
    }
  }

  async function copyText(id: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Manajemen Kredensial Aplikasi</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Pendaftaran aplikasi client dan pengelolaan Publishable / Client Key (<code>X-API-Key</code>) khusus endpoint game <code>/api/*</code> (tidak berlaku untuk <code>/api/dashboard/*</code>).
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            clearApiCache();
            loadData();
          }}
          className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Muat Ulang
        </button>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {error}
        </div>
      )}

      {issuedKey && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-amber-900">
              X-API-Key Baru untuk &ldquo;{issuedKey.appName}&rdquo; (simpan sekarang, hanya ditampilkan satu kali):
            </p>
            <button
              type="button"
              onClick={() => copyText('issued', issuedKey.key)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium"
            >
              {copiedKey === 'issued' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedKey === 'issued' ? 'Tersalin' : 'Salin Key'}
            </button>
          </div>
          <code className="block px-3 py-2 rounded bg-white border border-amber-200 text-xs font-mono break-all text-slate-800">
            {issuedKey.key}
          </code>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 space-y-4 self-start"
        >
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-blue-600" />
            Daftarkan Aplikasi Client
          </h2>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Aplikasi *</label>
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Game Kosakata SD"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Deskripsi</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Keterangan singkat aplikasi client"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Target Retensi FSRS ({Math.round(retention * 100)}%)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.70"
              max="0.99"
              value={retention}
              onChange={(e) => setRetention(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={creating}
            className="w-full py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold"
          >
            {creating ? 'Menyimpan...' : 'Buat Aplikasi & Terbitkan Key'}
          </button>
        </form>

        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Daftar Aplikasi Terdaftar ({apps.length})</h2>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Memuat data aplikasi...</div>
          ) : apps.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">Belum ada aplikasi client.</div>
          ) : (
            <div className="divide-y divide-slate-200">
              {apps.map((app) => {
                const isSeededDemo = app.id === '00000000-0000-4000-8000-000000000002';
                return (
                  <div key={app.id} className="p-4 sm:p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">{app.name}</h3>
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                              app.isActive
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {app.isActive ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </div>
                        {app.description && (
                          <p className="text-xs text-slate-500 mt-0.5">{app.description}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setShareApp(app)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-medium"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          QR Siswa
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRotateKey(app)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
                        >
                          Putar Key
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(app)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          {app.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(app)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Hapus aplikasi kosong"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">
                      <span>
                        Prefix Key: <code className="font-mono font-semibold">{app.apiKeyPrefix}...</code>
                      </span>
                      {isSeededDemo && (
                        <button
                          type="button"
                          onClick={() => copyText(app.id, DEMO_SEEDED_API_KEY)}
                          className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium"
                        >
                          {copiedKey === app.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copiedKey === app.id ? 'Tersalin' : 'Salin Key Demo'}
                        </button>
                      )}
                      <span>Deck: <strong>{app._count?.decks ?? 0}</strong></span>
                      <span>Materi: <strong>{app._count?.learningItems ?? 0}</strong></span>
                      <span>Siswa: <strong>{app._count?.users ?? 0}</strong></span>
                      <label className="ml-auto inline-flex items-center gap-1.5">
                        <span>Target Retensi:</span>
                        <select
                          value={app.requestRetention}
                          onChange={(e) => handleUpdateRetention(app, Number(e.target.value))}
                          className="px-2 py-0.5 rounded border border-slate-300 bg-white text-xs"
                        >
                          {[0.8, 0.85, 0.9, 0.92, 0.95].map((r) => (
                            <option key={r} value={r}>
                              {Math.round(r * 100)}%
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {shareApp && (
        <QrShareModal
          app={shareApp}
          decks={decks.filter((d) => d.appId === shareApp.id)}
          plainApiKey={
            issuedKey?.appId === shareApp.id
              ? issuedKey.key
              : shareApp.id === '00000000-0000-4000-8000-000000000002'
                ? DEMO_SEEDED_API_KEY
                : ''
          }
          onClose={() => setShareApp(null)}
        />
      )}
    </div>
  );
}

export default AppsPage;
