import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  EyeOff,
  Grid3x3,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { sanitizePlainText } from '../utils/security';

export type RoamCategory = 'R' | 'O' | 'A' | 'M';

export interface SafeRiskItem {
  id: string;
  title: string;
  category: RoamCategory;
  owner: string;
  likelihood?: number; // 1..5
  impact?: number; // 1..5
}

interface SafeRiskMatrixProps {
  risks: SafeRiskItem[];
  onUpdateRisk: (id: string, updates: Partial<Omit<SafeRiskItem, 'id'>>) => void;
  onAddRiskAtScore: (risk: Omit<SafeRiskItem, 'id'>) => void;
  onDeleteRisk: (id: string) => void;
  defaultOwner: string;
}

const LIKELIHOOD_LABELS = [
  { value: 5, short: 'Almost Certain', desc: '> 80% chance' },
  { value: 4, short: 'Likely', desc: '50–80% chance' },
  { value: 3, short: 'Possible', desc: '25–50% chance' },
  { value: 2, short: 'Unlikely', desc: '10–25% chance' },
  { value: 1, short: 'Rare', desc: '< 10% chance' },
];

const IMPACT_LABELS = [
  { value: 1, short: 'Minimal', desc: 'Negligible' },
  { value: 2, short: 'Minor', desc: 'Small delay' },
  { value: 3, short: 'Moderate', desc: 'Sprint slip' },
  { value: 4, short: 'Major', desc: 'Objective risk' },
  { value: 5, short: 'Severe', desc: 'PI failure' },
];

const ROAM_CHIP_STYLE: Record<RoamCategory, string> = {
  R: 'bg-emerald-700 text-white',
  O: 'bg-blue-700 text-white',
  A: 'bg-amber-600 text-white',
  M: 'bg-orange-600 text-white',
};

export function getRiskScoreMeta(score: number): {
  level: 'Low' | 'Medium' | 'High' | 'Critical';
  cellBg: string;
  cellBorder: string;
  badge: string;
  text: string;
} {
  if (score >= 16) {
    return {
      level: 'Critical',
      cellBg: 'bg-rose-100 hover:bg-rose-200/80',
      cellBorder: 'border-rose-300',
      badge: 'bg-rose-700 text-white',
      text: 'text-rose-900',
    };
  }
  if (score >= 10) {
    return {
      level: 'High',
      cellBg: 'bg-orange-100 hover:bg-orange-200/80',
      cellBorder: 'border-orange-300',
      badge: 'bg-orange-600 text-white',
      text: 'text-orange-900',
    };
  }
  if (score >= 5) {
    return {
      level: 'Medium',
      cellBg: 'bg-amber-50 hover:bg-amber-100',
      cellBorder: 'border-amber-200',
      badge: 'bg-amber-500 text-white',
      text: 'text-amber-900',
    };
  }
  return {
    level: 'Low',
    cellBg: 'bg-emerald-50 hover:bg-emerald-100',
    cellBorder: 'border-emerald-200',
    badge: 'bg-emerald-600 text-white',
    text: 'text-emerald-900',
  };
}

export const SafeRiskMatrix: React.FC<SafeRiskMatrixProps> = ({
  risks,
  onUpdateRisk,
  onAddRiskAtScore,
  onDeleteRisk,
  defaultOwner,
}) => {
  const [hideResolved, setHideResolved] = useState(false);
  const [selectedRiskId, setSelectedRiskId] = useState<string | null>(null);
  const [selectedCell, setSelectedCell] = useState<{
    likelihood: number;
    impact: number;
  } | null>(null);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickCategory, setQuickCategory] = useState<RoamCategory>('O');

  const normalizedRisks = useMemo(
    () =>
      risks.map((r) => {
        const likelihood = Math.min(5, Math.max(1, Math.round(r.likelihood ?? 3)));
        const impact = Math.min(5, Math.max(1, Math.round(r.impact ?? 3)));
        const score = likelihood * impact;
        return { ...r, likelihood, impact, score, meta: getRiskScoreMeta(score) };
      }),
    [risks]
  );

  const visibleRisks = useMemo(
    () =>
      hideResolved
        ? normalizedRisks.filter((r) => r.category !== 'R')
        : normalizedRisks,
    [normalizedRisks, hideResolved]
  );

  const counts = useMemo(() => {
    const out = { Critical: 0, High: 0, Medium: 0, Low: 0 };
    for (const r of visibleRisks) out[r.meta.level]++;
    const active = normalizedRisks.filter((r) => r.category !== 'R');
    const avgExposure =
      active.length > 0
        ? (
            active.reduce((sum, r) => sum + r.score, 0) / active.length
          ).toFixed(1)
        : '0.0';
    return { ...out, avgExposure, activeCount: active.length };
  }, [visibleRisks, normalizedRisks]);

  const selectedRisk =
    normalizedRisks.find((r) => r.id === selectedRiskId) ?? null;

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizePlainText(quickTitle.trim(), 140);
    if (!cleanTitle || !selectedCell) return;
    onAddRiskAtScore({
      title: cleanTitle,
      category: quickCategory,
      owner: defaultOwner,
      likelihood: selectedCell.likelihood,
      impact: selectedCell.impact,
    });
    setQuickTitle('');
    setSelectedCell(null);
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Grid3x3 className="w-4 h-4 text-rose-600" />
            Qualitative Risk Assessment Matrix (Likelihood × Impact)
          </h2>
          <p className="text-[11px] text-slate-500">
            Synced live with your ROAM Risk Register. Click any plotted risk badge to re-score it, or click any grid cell to log a risk at that severity.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <button
            type="button"
            onClick={() => setHideResolved((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border font-semibold transition-colors ${
              hideResolved
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
            {hideResolved ? 'Showing Active Only' : 'Hide Resolved (R)'}
          </button>
          <span className="px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 font-mono font-bold text-slate-800">
            Active Exposure: {counts.avgExposure} / 25
          </span>
        </div>
      </div>

      {/* Severity Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        {(
          [
            {
              label: 'Critical (16–25)',
              count: counts.Critical,
              cls: 'bg-rose-50 border-rose-200 text-rose-900',
              dot: 'bg-rose-600',
            },
            {
              label: 'High (10–15)',
              count: counts.High,
              cls: 'bg-orange-50 border-orange-200 text-orange-900',
              dot: 'bg-orange-500',
            },
            {
              label: 'Medium (5–9)',
              count: counts.Medium,
              cls: 'bg-amber-50 border-amber-200 text-amber-900',
              dot: 'bg-amber-500',
            },
            {
              label: 'Low (1–4)',
              count: counts.Low,
              cls: 'bg-emerald-50 border-emerald-200 text-emerald-900',
              dot: 'bg-emerald-500',
            },
          ] as const
        ).map((item) => (
          <div
            key={item.label}
            className={`rounded-lg border px-3 py-2 flex items-center justify-between ${item.cls}`}
          >
            <span className="inline-flex items-center gap-1.5 font-semibold text-[11px]">
              <span className={`w-2.5 h-2.5 rounded-full ${item.dot}`} />
              {item.label}
            </span>
            <span className="font-mono text-base font-extrabold">{item.count}</span>
          </div>
        ))}
      </div>

      {/* 5×5 Matrix Grid */}
      <div className="overflow-x-auto">
        <div className="min-w-[680px]">
          <div className="grid grid-cols-[128px_repeat(5,1fr)] gap-1.5">
            {/* Top-left axis title */}
            <div className="flex flex-col items-end justify-end pr-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <span>Likelihood ↑</span>
              <span className="text-slate-400">Impact →</span>
            </div>
            {IMPACT_LABELS.map((imp) => (
              <div
                key={imp.value}
                className="text-center pb-1 px-1"
              >
                <div className="text-[11px] font-bold text-slate-800">
                  {imp.value} · {imp.short}
                </div>
                <div className="text-[9.5px] text-slate-500">{imp.desc}</div>
              </div>
            ))}

            {/* Matrix Rows (Likelihood 5 down to 1) */}
            {LIKELIHOOD_LABELS.map((lik) => (
              <React.Fragment key={lik.value}>
                {/* Y-axis label */}
                <div className="flex flex-col items-end justify-center pr-2.5 text-right">
                  <span className="text-[11px] font-bold text-slate-800">
                    {lik.value} · {lik.short}
                  </span>
                  <span className="text-[9.5px] text-slate-500">{lik.desc}</span>
                </div>

                {/* 5 Impact cells */}
                {IMPACT_LABELS.map((imp) => {
                  const score = lik.value * imp.value;
                  const meta = getRiskScoreMeta(score);
                  const cellRisks = visibleRisks.filter(
                    (r) => r.likelihood === lik.value && r.impact === imp.value
                  );
                  const isCellSelected =
                    selectedCell?.likelihood === lik.value &&
                    selectedCell?.impact === imp.value;

                  return (
                    <div
                      key={`${lik.value}-${imp.value}`}
                      onClick={() => {
                        setSelectedCell({
                          likelihood: lik.value,
                          impact: imp.value,
                        });
                        setSelectedRiskId(null);
                      }}
                      className={`min-h-[68px] rounded-lg border p-1.5 cursor-pointer transition-all flex flex-col justify-between ${meta.cellBg} ${meta.cellBorder} ${
                        isCellSelected ? 'ring-2 ring-slate-900 shadow-sm' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-mono text-[9.5px] font-bold ${meta.text} opacity-80`}
                        >
                          {score}
                        </span>
                        {cellRisks.length > 0 && (
                          <span className="font-mono text-[9px] font-bold text-slate-600">
                            {cellRisks.length}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1 mt-1">
                        {cellRisks.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedRiskId(r.id);
                              setSelectedCell(null);
                            }}
                            title={`${r.title} (${r.owner}) — Score ${r.score} (${meta.level})`}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-semibold max-w-full shadow-xs border border-black/10 transition-transform hover:scale-[1.03] ${
                              selectedRiskId === r.id
                                ? 'ring-2 ring-slate-900'
                                : ''
                            } ${
                              r.category === 'R'
                                ? 'bg-white/80 text-slate-600 line-through'
                                : 'bg-white text-slate-900'
                            }`}
                          >
                            <span
                              className={`w-3.5 h-3.5 rounded-xs text-[8.5px] font-extrabold inline-flex items-center justify-center shrink-0 ${
                                ROAM_CHIP_STYLE[r.category]
                              }`}
                            >
                              {r.category}
                            </span>
                            <span className="truncate max-w-[92px]">{r.title}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Risk Quick Re-Scorer */}
      {selectedRisk && (
        <div className="rounded-lg border border-slate-300 bg-slate-50 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${selectedRisk.meta.badge}`}
              >
                {selectedRisk.meta.level} · {selectedRisk.score}
              </span>
              <span className="font-bold text-slate-900 truncate">
                {selectedRisk.title}
              </span>
            </div>
            <div className="text-[11px] text-slate-500">
              Owner: {selectedRisk.owner}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1 font-medium text-slate-700">
              Likelihood:
              <select
                value={selectedRisk.likelihood}
                onChange={(e) =>
                  onUpdateRisk(selectedRisk.id, {
                    likelihood: Number(e.target.value),
                  })
                }
                className="px-1.5 py-1 rounded border border-slate-300 bg-white font-mono"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label className="inline-flex items-center gap-1 font-medium text-slate-700">
              Impact:
              <select
                value={selectedRisk.impact}
                onChange={(e) =>
                  onUpdateRisk(selectedRisk.id, {
                    impact: Number(e.target.value),
                  })
                }
                className="px-1.5 py-1 rounded border border-slate-300 bg-white font-mono"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label className="inline-flex items-center gap-1 font-medium text-slate-700">
              ROAM:
              <select
                value={selectedRisk.category}
                onChange={(e) =>
                  onUpdateRisk(selectedRisk.id, {
                    category: e.target.value as RoamCategory,
                  })
                }
                className="px-1.5 py-1 rounded border border-slate-300 bg-white font-bold"
              >
                <option value="R">R · Resolved</option>
                <option value="O">O · Owned</option>
                <option value="A">A · Accepted</option>
                <option value="M">M · Mitigated</option>
              </select>
            </label>
            <button
              type="button"
              onClick={() => {
                onDeleteRisk(selectedRisk.id);
                setSelectedRiskId(null);
              }}
              className="p-1.5 rounded border border-slate-200 bg-white text-slate-500 hover:text-rose-600 hover:border-rose-200"
              aria-label="Delete selected risk"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Selected Cell Quick-Add Bar */}
      {selectedCell && !selectedRisk && (
        <form
          onSubmit={handleQuickAdd}
          className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 flex flex-wrap items-center gap-2 text-xs"
        >
          <span className="font-semibold text-blue-950 inline-flex items-center gap-1.5">
            {selectedCell.likelihood * selectedCell.impact >= 10 ? (
              <AlertTriangle className="w-3.5 h-3.5 text-orange-600" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
            )}
            Add risk at L{selectedCell.likelihood} × I{selectedCell.impact} (Score{' '}
            {selectedCell.likelihood * selectedCell.impact} ·{' '}
            {getRiskScoreMeta(selectedCell.likelihood * selectedCell.impact).level})
          </span>
          <input
            type="text"
            required
            autoFocus
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Describe program risk..."
            className="flex-1 min-w-[180px] px-2.5 py-1 rounded border border-slate-300 bg-white"
          />
          <select
            value={quickCategory}
            onChange={(e) => setQuickCategory(e.target.value as RoamCategory)}
            className="px-2 py-1 rounded border border-slate-300 bg-white font-semibold"
          >
            <option value="O">O - Owned</option>
            <option value="M">M - Mitigated</option>
            <option value="A">A - Accepted</option>
            <option value="R">R - Resolved</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 text-white font-semibold hover:bg-slate-800"
          >
            <Plus className="w-3.5 h-3.5" />
            Plot Risk
          </button>
          <button
            type="button"
            onClick={() => setSelectedCell(null)}
            className="px-2 py-1 text-slate-600 hover:text-slate-900"
          >
            Cancel
          </button>
        </form>
      )}
    </section>
  );
};
