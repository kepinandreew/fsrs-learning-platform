import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { analyticsApi } from '../../api/client';
import type { FsrsRating, FsrsSimulateResponse, FsrsSimulateStepInput } from '../../api/types';

interface FsrsSimulatorTabProps {
  appId?: string;
}

const RATINGS: FsrsRating[] = ['AGAIN', 'HARD', 'GOOD', 'EASY'];

export function FsrsSimulatorTab({ appId }: FsrsSimulatorTabProps) {
  const [retention, setRetention] = useState(0.9);
  const [steps, setSteps] = useState<FsrsSimulateStepInput[]>([
    { rating: 'GOOD' },
    { rating: 'GOOD' },
    { rating: 'AGAIN' },
    { rating: 'GOOD' },
    { rating: 'EASY' },
  ]);
  const [result, setResult] = useState<FsrsSimulateResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const reqIdRef = useRef(0);

  useEffect(() => {
    const reqId = ++reqIdRef.current;
    if (steps.length === 0) {
      setResult(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    analyticsApi
      .simulateFsrs({
        appId: appId || undefined,
        requestRetention: retention,
        steps,
      })
      .then((res) => {
        if (reqId === reqIdRef.current) setResult(res);
      })
      .catch(() => {
        if (reqId === reqIdRef.current) setResult(null);
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setLoading(false);
      });
  }, [appId, retention, steps]);

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Simulasi Perhitungan Interval FSRS</h3>
          <p className="text-xs text-slate-500">
            Alat uji perubahan Difficulty (D), Stability (S), Retrievability (R), dan jadwal review untuk urutan rating.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <label className="text-slate-600 font-medium">Target Retensi (r):</label>
          <select
            value={retention}
            onChange={(e) => setRetention(Number(e.target.value))}
            className="px-2.5 py-1 rounded border border-slate-300 bg-white"
          >
            {[0.8, 0.85, 0.9, 0.95].map((r) => (
              <option key={r} value={r}>
                {Math.round(r * 100)}%
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-600 mr-1">Tambah Rating Review:</span>
        {RATINGS.map((r) => (
          <button
            key={r}
            type="button"
            disabled={steps.length >= 20}
            onClick={() => setSteps((prev) => [...prev, { rating: r }])}
            className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-800"
          >
            + {r}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setSteps([{ rating: 'GOOD' }])}
          className="ml-auto inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {steps.map((s, idx) => (
          <button
            key={idx}
            type="button"
            title="Klik untuk menghapus langkah ini"
            onClick={() => setSteps((prev) => prev.filter((_, i) => i !== idx))}
            className="px-2.5 py-1 rounded bg-slate-100 hover:bg-rose-50 hover:text-rose-700 border border-slate-200 text-xs font-mono"
          >
            #{idx + 1} {s.rating} &times;
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-xs text-slate-500 py-4">Menghitung simulasi FSRS...</p>
      ) : result ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border border-slate-200 rounded-lg">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-3 py-2 font-semibold">Review Ke-</th>
                <th className="px-3 py-2 font-semibold">Rating</th>
                <th className="px-3 py-2 font-semibold">State</th>
                <th className="px-3 py-2 font-semibold">Retrievability (R)</th>
                <th className="px-3 py-2 font-semibold">Difficulty (D)</th>
                <th className="px-3 py-2 font-semibold">Stability (S)</th>
                <th className="px-3 py-2 font-semibold">Interval Berikutnya</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {result.trace.map((row) => (
                <tr key={row.step} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono">{row.step}</td>
                  <td className="px-3 py-2 font-semibold">{row.rating}</td>
                  <td className="px-3 py-2 font-mono text-[11px]">
                    {row.stateBefore} &rarr; {row.stateAfter}
                  </td>
                  <td className="px-3 py-2 font-mono">
                    {row.retrievabilityBefore !== null ? `${(row.retrievabilityBefore * 100).toFixed(1)}%` : '-'}
                  </td>
                  <td className="px-3 py-2 font-mono">{row.difficultyAfter.toFixed(2)}</td>
                  <td className="px-3 py-2 font-mono">{row.stabilityAfter.toFixed(2)} hari</td>
                  <td className="px-3 py-2 font-medium text-blue-700">
                    {row.scheduledDays > 0 ? `${row.scheduledDays} hari` : `${row.scheduledMinutes} menit`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
