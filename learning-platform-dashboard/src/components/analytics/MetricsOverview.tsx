import type { AnalyticsSummaryResponse, MonitoringReviewLog } from '../../api/types';

interface MetricsOverviewProps {
  summary: AnalyticsSummaryResponse;
  recentReviews: MonitoringReviewLog[];
}

function fmtPct(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '-';
  return `${(v * 100).toFixed(1)}%`;
}

export function MetricsOverview({ summary, recentReviews }: MetricsOverviewProps) {
  const { retention, mastery, difficultTopics, completionTime } = summary;

  // Susun titik grafik estimasi retensi dari histori review berurutan waktu (maks 20 titik terakhir)
  const orderedLogs = [...recentReviews]
    .filter((r) => r.retrievability !== null || r.stabilityAfter > 0)
    .slice(0, 20)
    .reverse();

  const chartPoints = orderedLogs.map((log, idx) => {
    const rVal =
      log.retrievability !== null
        ? Math.max(0, Math.min(1, log.retrievability))
        : Math.min(1, log.stabilityAfter / 14);
    const x = orderedLogs.length <= 1 ? 260 : 40 + (idx / (orderedLogs.length - 1)) * 460;
    const y = 140 - rVal * 110;
    return { x, y, rPct: Math.round(rVal * 100), rating: log.rating, word: log.front };
  });

  return (
    <div className="space-y-6">
      {/* 4 Kartu Indikator Utama sesuai Proposal Hal. 13-14 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-1.5">
          <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-blue-600" />
            Estimasi Retensi Pengguna
          </p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">{fmtPct(retention.averageRetention)}</p>
          <p className="text-[11px] text-slate-500">
            Rata-rata probabilitas ingatan (R_avg) dari {retention.activeCards} kartu aktif
          </p>
          <div className="pt-1 flex gap-2 text-[11px] text-slate-600 tabular-nums">
            <span>Kuat: {retention.distribution.strong}</span>
            <span>Menurun: {retention.distribution.fading}</span>
            <span>Kritis: {retention.distribution.critical}</span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-1.5">
          <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-600" />
            Prediksi Penguasaan Materi
          </p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">{fmtPct(mastery.masteryRatio)}</p>
          <p className="text-[11px] text-slate-500">
            Rasio kartu berstatus stabil (S &ge; {mastery.thresholdDays} hari): {mastery.masteredCards} /{' '}
            {mastery.users > 1
              ? `${mastery.users * mastery.totalFlashcards} progres kartu (${mastery.users} siswa × ${mastery.totalFlashcards} kartu)`
              : `${mastery.totalFlashcards} kartu`}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-1.5">
          <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-600" />
            Topik Paling Sulit
          </p>
          <p className="text-lg font-bold text-slate-900 truncate">
            {difficultTopics.cards[0]?.front ?? 'Belum ada kendala'}
          </p>
          <p className="text-[11px] text-slate-500">
            Diurutkan berdasarkan frekuensi Again/Hard serta tingkat kesalahan kuis
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-1.5">
          <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-600" />
            Estimasi Waktu Kelulusan
          </p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums">
            {completionTime.status === 'COMPLETED'
              ? 'Selesai'
              : completionTime.estimatedDays !== null
                ? `${completionTime.estimatedDays} hari`
                : '-'}
          </p>
          <p className="text-[11px] text-slate-500">
            Sisa {completionTime.remainingCards} kartu belum stabil ({completionTime.masteredPerDay.toFixed(1)}{' '}
            kartu/hari)
          </p>
        </div>
      </div>

      {/* Visualisasi Kurva Retensi Berdasarkan Histori Review */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Visualisasi Estimasi Retensi Berdasarkan Histori Review FSRS
          </h3>
          <p className="text-xs text-slate-500">
            Probabilitas daya ingat R(t) pada urutan sesi peninjauan kartu terakhir.
          </p>
        </div>

        {chartPoints.length < 2 ? (
          <div className="py-8 text-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-slate-200">
            Data histori review belum cukup untuk menampilkan grafik kurva retensi.
          </div>
        ) : (
          <svg viewBox="0 0 520 165" className="w-full h-44 bg-slate-50 rounded-lg border border-slate-200">
            {[100, 75, 50, 25].map((pct) => {
              const y = 140 - (pct / 100) * 110;
              return (
                <g key={pct}>
                  <line x1={36} y1={y} x2={504} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" />
                  <text x={8} y={y + 3} fontSize="9" fill="#64748b">
                    {pct}%
                  </text>
                </g>
              );
            })}
            <polyline
              fill="none"
              stroke="#0f766e"
              strokeWidth="2.2"
              points={chartPoints.map((p) => `${p.x},${p.y}`).join(' ')}
            />
            {chartPoints.map((p, idx) => (
              <circle
                key={idx}
                cx={p.x}
                cy={p.y}
                r="3.8"
                fill={p.rating === 'AGAIN' ? '#e11d48' : p.rating === 'HARD' ? '#d97706' : '#0f766e'}
              >
                <title>{`${p.word}: R=${p.rPct}% (${p.rating})`}</title>
              </circle>
            ))}
          </svg>
        )}
      </div>

      {/* Tabel Detail Topik Paling Sulit (Indikator #3) */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">
            Daftar Kartu Paling Sulit (Lapse Again/Hard &amp; Kesalahan Kuis)
          </h3>
        </div>

        {difficultTopics.cards.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">Belum ada data evaluasi kartu.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Kata (Flashcard)</th>
                  <th className="px-4 py-2.5 font-semibold">Arti</th>
                  <th className="px-4 py-2.5 font-semibold">Again / Hard</th>
                  <th className="px-4 py-2.5 font-semibold">Salah Kuis</th>
                  <th className="px-4 py-2.5 font-semibold">Kesulitan (D)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {difficultTopics.cards.slice(0, 12).map((c) => (
                  <tr key={c.itemId} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-900">{c.front}</td>
                    <td className="px-4 py-2.5 text-slate-600">{c.back}</td>
                    <td className="px-4 py-2.5 text-rose-700 font-medium">
                      {c.againCount + c.hardCount}x dari {c.reviews} review
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      {c.quizErrors} / {c.quizAttempts} ({fmtPct(c.quizErrorRate)})
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-700">
                      {c.averageDifficulty !== null ? c.averageDifficulty.toFixed(2) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
