import { useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import type { MonitoringResponse } from '../../api/types';

interface StudentMonitoringTableProps {
  monitoring: MonitoringResponse;
  selectedUserId: string;
  onSelectUser: (externalUserId: string) => void;
  onDeleteUser: (externalUserId: string) => void;
}

export function StudentMonitoringTable({
  monitoring,
  selectedUserId,
  onSelectUser,
  onDeleteUser,
}: StudentMonitoringTableProps) {
  const [cardQuery, setCardQuery] = useState('');
  const { overview, users, cardStates, recentReviews, recentQuizzes } = monitoring;

  const filteredCards = cardStates.filter((c) => {
    if (!cardQuery.trim()) return true;
    const q = cardQuery.toLowerCase();
    return (
      c.front.toLowerCase().includes(q) ||
      c.back.toLowerCase().includes(q) ||
      c.externalUserId.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <p className="text-[11px] text-slate-500">Total Siswa</p>
          <p className="text-lg font-bold text-slate-900">{overview.totalUsers}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <p className="text-[11px] text-slate-500">Total Review FSRS</p>
          <p className="text-lg font-bold text-slate-900">{overview.totalReviews}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <p className="text-[11px] text-slate-500">Kartu Jatuh Tempo</p>
          <p className="text-lg font-bold text-amber-700">{overview.dueNowCount}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <p className="text-[11px] text-slate-500">Percobaan Kuis</p>
          <p className="text-lg font-bold text-slate-900">{overview.totalQuizAttempts}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5">
          <p className="text-[11px] text-slate-500">Akurasi Kuis</p>
          <p className="text-lg font-bold text-emerald-700">
            {overview.overallQuizAccuracy !== null
              ? `${(overview.overallQuizAccuracy * 100).toFixed(1)}%`
              : '-'}
          </p>
        </div>
      </div>

      {/* Tabel Rekap Siswa */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Rekap Progres Belajar Siswa ({users.length})</h3>
          {selectedUserId && (
            <button
              type="button"
              onClick={() => onSelectUser('')}
              className="text-xs text-blue-600 hover:underline font-medium"
            >
              Tampilkan Semua Siswa
            </button>
          )}
        </div>

        {users.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">Belum ada data aktivitas siswa.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Siswa</th>
                  <th className="px-4 py-2.5 font-semibold">Poin / EXP</th>
                  <th className="px-4 py-2.5 font-semibold">Review Kartu</th>
                  <th className="px-4 py-2.5 font-semibold">Kartu Due</th>
                  <th className="px-4 py-2.5 font-semibold">Evaluasi Kuis</th>
                  <th className="px-4 py-2.5 font-semibold">Akurasi Kuis</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {users.map((u) => {
                  const active = selectedUserId === u.externalUserId;
                  return (
                    <tr key={u.externalUserId} className={active ? 'bg-blue-50/60' : 'hover:bg-slate-50'}>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => onSelectUser(active ? '' : u.externalUserId)}
                          className="font-semibold text-blue-700 hover:underline text-left"
                        >
                          {u.displayName || u.externalUserId}
                        </button>
                        <div className="text-[11px] font-mono text-slate-400">{u.externalUserId}</div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">
                        {u.points} Poin / {u.experience} EXP (Lv.{u.level})
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">{u.totalReviews}x</td>
                      <td className="px-4 py-2.5 text-amber-700 font-medium">{u.dueCards}</td>
                      <td className="px-4 py-2.5 text-slate-700">
                        {u.correctAnswers} benar / {u.totalQuizzes} soal
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-emerald-700">
                        {u.quizAccuracy !== null ? `${(u.quizAccuracy * 100).toFixed(0)}%` : '-'}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteUser(u.externalUserId)}
                          className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Hapus data siswa"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Tabel Status Kartu FSRS */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-sm font-bold text-slate-900">
            Parameter Memori Kartu FSRS ({filteredCards.length})
          </h3>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={cardQuery}
              onChange={(e) => setCardQuery(e.target.value)}
              placeholder="Cari kata / siswa..."
              className="pl-8 pr-3 py-1 rounded-lg border border-slate-300 text-xs"
            />
          </div>
        </div>

        {filteredCards.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">Belum ada state kartu FSRS tercatat.</div>
        ) : (
          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="px-4 py-2 font-semibold">Siswa</th>
                  <th className="px-4 py-2 font-semibold">Kartu</th>
                  <th className="px-4 py-2 font-semibold">State</th>
                  <th className="px-4 py-2 font-semibold">Stabilitas (S)</th>
                  <th className="px-4 py-2 font-semibold">Kesulitan (D)</th>
                  <th className="px-4 py-2 font-semibold">Retensi (R)</th>
                  <th className="px-4 py-2 font-semibold">Jadwal Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredCards.slice(0, 60).map((cs) => (
                  <tr key={cs.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2 text-slate-700">{cs.displayName || cs.externalUserId}</td>
                    <td className="px-4 py-2 font-medium text-slate-900">
                      {cs.front} <span className="text-slate-400">({cs.back})</span>
                    </td>
                    <td className="px-4 py-2 font-mono text-[11px] text-slate-700">{cs.state}</td>
                    <td className="px-4 py-2 font-mono">{cs.stability.toFixed(2)}h</td>
                    <td className="px-4 py-2 font-mono">{cs.difficulty.toFixed(2)}</td>
                    <td className="px-4 py-2 font-mono">{(cs.retrievability * 100).toFixed(0)}%</td>
                    <td className="px-4 py-2 text-slate-600">
                      {cs.isDue ? (
                        <span className="text-amber-700 font-semibold">Jatuh Tempo</span>
                      ) : cs.scheduledDays > 0 ? (
                        `+${cs.scheduledDays} hari`
                      ) : (
                        `+${cs.scheduledMinutes ?? 1} menit`
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Log Review & Evaluasi Kuis Terbaru */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
              Riwayat Review Flashcard Terbaru
            </h3>
          </div>
          <div className="divide-y divide-slate-200 max-h-64 overflow-y-auto text-xs">
            {recentReviews.length === 0 ? (
              <p className="p-5 text-center text-slate-500">Belum ada riwayat review.</p>
            ) : (
              recentReviews.slice(0, 20).map((r) => (
                <div key={r.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-slate-900">{r.front}</span>{' '}
                    <span className="text-slate-500">oleh {r.displayName || r.externalUserId}</span>
                    <div className="text-[11px] text-slate-500">
                      S: {r.stabilityBefore.toFixed(2)} &rarr; {r.stabilityAfter.toFixed(2)} | Respons:{' '}
                      {r.responseTimeMs ? `${(r.responseTimeMs / 1000).toFixed(1)}s` : '-'}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded border border-slate-200 bg-slate-50 font-mono text-[11px] font-semibold">
                    {r.rating}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
              Riwayat Evaluasi Multiple Choice Terbaru
            </h3>
          </div>
          <div className="divide-y divide-slate-200 max-h-64 overflow-y-auto text-xs">
            {recentQuizzes.length === 0 ? (
              <p className="p-5 text-center text-slate-500">Belum ada riwayat jawaban kuis.</p>
            ) : (
              recentQuizzes.slice(0, 20).map((q) => (
                <div key={q.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">{q.question}</p>
                    <p className="text-[11px] text-slate-500">
                      {q.displayName || q.externalUserId} | Respons:{' '}
                      {q.responseTimeMs ? `${(q.responseTimeMs / 1000).toFixed(1)}s` : '-'}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold shrink-0 ${
                      q.isCorrect
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}
                  >
                    {q.isCorrect ? `Benar (+${q.score})` : 'Salah'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
