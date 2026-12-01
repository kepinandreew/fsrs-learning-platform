import { useEffect, useRef, useState } from 'react';
import { RefreshCw, Download } from 'lucide-react';
import { analyticsApi, appsApi, clearApiCache, decksApi } from '../api/client';
import type { AnalyticsSummaryResponse, ClientApp, Deck, MonitoringResponse } from '../api/types';
import { MetricsOverview } from '../components/analytics/MetricsOverview';
import { StudentMonitoringTable } from '../components/analytics/StudentMonitoringTable';
import { FsrsSimulatorTab } from '../components/analytics/FsrsSimulatorTab';

type TabMode = 'monitoring' | 'analytics' | 'simulator';

export function AnalyticsPage() {
  const [activeTab, setActiveTab] = useState<TabMode>('monitoring');
  const [apps, setApps] = useState<ClientApp[]>([]);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [decks, setDecks] = useState<Deck[]>([]);
  const [selectedDeckId, setSelectedDeckId] = useState('');
  const [externalUserId, setExternalUserId] = useState('');
  const [studentOptions, setStudentOptions] = useState<{ id: string; label: string }[]>([]);
  const latestReq = useRef(0);

  const [summary, setSummary] = useState<AnalyticsSummaryResponse | null>(null);
  const [monitoring, setMonitoring] = useState<MonitoringResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [csvLoading, setCsvLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([appsApi.list(), decksApi.list()])
      .then(([appList, deckList]) => {
        setApps(appList);
        setDecks(deckList);
        if (appList[0]) setSelectedAppId(appList[0].id);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Gagal memuat daftar aplikasi'));
  }, []);

  async function loadAll(appId = selectedAppId, deckId = selectedDeckId, userId = externalUserId) {
    const reqId = ++latestReq.current;
    setLoading(true);
    setError(null);
    try {
      const [sumRes, monRes] = await Promise.all([
        analyticsApi.summary({
          appId: appId || undefined,
          deckId: deckId || undefined,
          externalUserId: userId || undefined,
          limit: 20,
        }),
        analyticsApi.monitoring({
          appId: appId || undefined,
          deckId: deckId || undefined,
          externalUserId: userId || undefined,
          limit: 50,
        }),
      ]);
      if (reqId !== latestReq.current) return;
      setSummary(sumRes);
      setMonitoring(monRes);
      if (!userId) {
        setStudentOptions(
          monRes.users.map((u) => ({ id: u.externalUserId, label: u.displayName || u.externalUserId })),
        );
      }
    } catch (err) {
      if (reqId !== latestReq.current) return;
      if (userId) {
        setExternalUserId('');
        setError('Siswa tidak ditemukan pada aplikasi ini, filter siswa direset.');
      } else {
        setError(err instanceof Error ? err.message : 'Gagal memuat data analitik');
      }
    } finally {
      if (reqId === latestReq.current) setLoading(false);
    }
  }

  useEffect(() => {
    loadAll(selectedAppId, selectedDeckId, externalUserId);
  }, [selectedAppId, selectedDeckId, externalUserId]);

  async function handleExportCsv() {
    setCsvLoading(true);
    setError(null);
    try {
      await analyticsApi.exportCsv({
        appId: selectedAppId || undefined,
        deckId: selectedDeckId || undefined,
        externalUserId: externalUserId || undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengekspor laporan CSV');
    } finally {
      setCsvLoading(false);
    }
  }

  async function handleDeleteUser(targetUserId: string) {
    const appId = selectedAppId || monitoring?.app?.id;
    if (!appId) return;
    if (!confirm(`Hapus seluruh riwayat progres untuk siswa "${targetUserId}"?`)) return;
    try {
      await analyticsApi.deleteUser({ appId, externalUserId: targetUserId });
      if (externalUserId === targetUserId) setExternalUserId('');
      await loadAll(appId, selectedDeckId, externalUserId === targetUserId ? '' : externalUserId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus data siswa');
    }
  }

  const visibleDecks = selectedAppId ? decks.filter((d) => d.appId === selectedAppId) : decks;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Monitoring &amp; Learning Analytics</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Pemantauan progres belajar siswa dan visualisasi 4 indikator retensi memori FSRS.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={csvLoading}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            {csvLoading ? 'Mengunduh...' : 'Unduh CSV Evaluasi'}
          </button>
          <button
            type="button"
            onClick={() => {
              clearApiCache();
              loadAll();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Segarkan Data
          </button>
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={selectedAppId}
            onChange={(e) => {
              setSelectedAppId(e.target.value);
              setSelectedDeckId('');
              setExternalUserId('');
            }}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
          >
            <option value="">Semua Aplikasi</option>
            {apps.map((a) => (
              <option key={a.id} value={a.id}>
                Aplikasi: {a.name}
              </option>
            ))}
          </select>

          <select
            value={selectedDeckId}
            onChange={(e) => setSelectedDeckId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
          >
            <option value="">Semua Deck Aktif</option>
            {visibleDecks.map((d) => (
              <option key={d.id} value={d.id}>
                Deck: {d.title}
              </option>
            ))}
          </select>

          <select
            value={externalUserId}
            onChange={(e) => setExternalUserId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
          >
            <option value="">Semua Siswa</option>
            {studentOptions.map((s) => (
              <option key={s.id} value={s.id}>
                Siswa: {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-1 bg-slate-100 p-1 rounded-lg text-xs">
          {(
            [
              ['monitoring', 'Monitoring Siswa'],
              ['analytics', '4 Indikator Analytics'],
              ['simulator', 'Simulasi FSRS'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                activeTab === id ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading && !monitoring ? (
        <div className="p-10 text-center text-sm text-slate-500 bg-white rounded-xl border border-slate-200">
          Memuat data analitik pembelajaran...
        </div>
      ) : (
        <>
          {activeTab === 'monitoring' && monitoring && (
            <StudentMonitoringTable
              monitoring={monitoring}
              selectedUserId={externalUserId}
              onSelectUser={setExternalUserId}
              onDeleteUser={handleDeleteUser}
            />
          )}
          {activeTab === 'analytics' && summary && (
            <MetricsOverview summary={summary} recentReviews={monitoring?.recentReviews ?? []} />
          )}
          {activeTab === 'simulator' && <FsrsSimulatorTab appId={selectedAppId} />}
        </>
      )}
    </div>
  );
}

export default AnalyticsPage;
