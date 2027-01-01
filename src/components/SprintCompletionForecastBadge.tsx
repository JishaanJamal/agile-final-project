import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { HistoricalSprint, ProjectState } from '../types/agile';

interface SprintCompletionForecastBadgeProps {
  project: ProjectState;
  totalPoints: number;
  completedPoints: number;
  remainingPoints: number;
  avgDailyVelocity: number;
  historicalSprints: HistoricalSprint[];
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export const SprintCompletionForecastBadge: React.FC<
  SprintCompletionForecastBadgeProps
> = ({
  project,
  totalPoints,
  completedPoints,
  remainingPoints,
  avgDailyVelocity,
  historicalSprints,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const forecast = useMemo(() => {
    const durationDays = Math.max(2, project.sprint.durationDays || 10);
    const currentDay = clamp(project.sprint.currentDay || 1, 1, durationDays);
    const remainingDays = Math.max(0, durationDays - currentDay);
    const elapsedRatio = currentDay / durationDays;

    const validHistory = historicalSprints.filter((h) => h.committedPoints > 0);
    const rates = validHistory.map((h) =>
      clamp(h.completedPoints / h.committedPoints, 0.1, 1.35)
    );

    // Recency-weighted completion rate (latest sprints carry more weight)
    let weightedSum = 0;
    let weightTotal = 0;
    rates.forEach((rate, idx) => {
      const weight = 1 + idx * 0.35;
      weightedSum += rate * weight;
      weightTotal += weight;
    });
    const weightedHistRate =
      weightTotal > 0 ? weightedSum / weightTotal : 0.85;

    const histAvgCompleted =
      validHistory.length > 0
        ? validHistory.reduce((s, h) => s + h.completedPoints, 0) /
          validHistory.length
        : totalPoints * weightedHistRate;

    const meanRate =
      rates.length > 0
        ? rates.reduce((s, r) => s + r, 0) / rates.length
        : weightedHistRate;
    const varianceRate =
      rates.length > 1
        ? rates.reduce((s, r) => s + (r - meanRate) ** 2, 0) / rates.length
        : 0.02;
    const stdDevRate = Math.sqrt(varianceRate);

    // Blend historical completion rate with live sprint burn pace.
    // Early in the sprint, historical rate dominates; later, live pace takes over.
    const historyWeight =
      remainingPoints === 0 ? 0 : clamp(1 - 0.7 * elapsedRatio, 0.25, 0.9);
    const liveWeight = 1 - historyWeight;

    const histProjectedTotal = totalPoints * Math.min(1.15, weightedHistRate);
    const liveProjectedTotal =
      avgDailyVelocity > 0
        ? completedPoints + avgDailyVelocity * remainingDays
        : histProjectedTotal;

    const rawBlendedVelocity =
      remainingPoints === 0
        ? completedPoints
        : histProjectedTotal * historyWeight + liveProjectedTotal * liveWeight;

    const estimatedFinalVelocity = Math.round(
      clamp(rawBlendedVelocity, completedPoints, Math.max(totalPoints, completedPoints))
    );

    // Confidence band (+/- 1 sigma scaled by remaining uncertainty)
    const uncertaintyScale = Math.max(0.25, 1 - elapsedRatio * 0.6);
    const spreadPts = Math.max(
      1,
      Math.round(totalPoints * Math.max(0.06, stdDevRate) * uncertaintyScale)
    );
    const lowPts = Math.max(completedPoints, estimatedFinalVelocity - spreadPts);
    const highPts = Math.min(
      Math.max(totalPoints, Math.round(rawBlendedVelocity)),
      estimatedFinalVelocity + spreadPts
    );

    const completionPct =
      totalPoints > 0
        ? Math.round(clamp((estimatedFinalVelocity / totalPoints) * 100, 0, 100))
        : 100;
    const carryoverPts = Math.max(0, totalPoints - estimatedFinalVelocity);

    // Blended daily rate & finish day estimate
    const histDailyRate =
      validHistory.length > 0
        ? validHistory.reduce(
            (s, h) => s + h.completedPoints / Math.max(1, durationDays),
            0
          ) / validHistory.length
        : totalPoints / durationDays;
    const blendedDailyRate =
      avgDailyVelocity > 0
        ? histDailyRate * historyWeight + avgDailyVelocity * liveWeight
        : histDailyRate;

    const estimatedFinishDay =
      remainingPoints === 0
        ? currentDay
        : blendedDailyRate > 0
          ? Math.ceil(currentDay + remainingPoints / blendedDailyRate)
          : null;

    // Smooth logistic probability of finishing 100% of committed scope on time
    let onTimeProbPct = 99;
    if (remainingPoints > 0 && totalPoints > 0) {
      const gapRatio = (rawBlendedVelocity - totalPoints) / totalPoints;
      const sigma = Math.max(0.08, stdDevRate);
      const z = gapRatio / sigma;
      onTimeProbPct = Math.round(clamp((1 / (1 + Math.exp(-z * 1.65))) * 100, 6, 98));
    }

    const confidence: 'High' | 'Medium' | 'Low' =
      validHistory.length >= 3 && stdDevRate <= 0.11
        ? 'High'
        : validHistory.length >= 2 && stdDevRate <= 0.22
          ? 'Medium'
          : 'Low';

    const status: 'Completed' | 'On Track' | 'Watch' | 'At Risk' =
      remainingPoints === 0
        ? 'Completed'
        : completionPct >= 95
          ? 'On Track'
          : completionPct >= 80
            ? 'Watch'
            : 'At Risk';

    const recommendation =
      remainingPoints === 0
        ? 'All committed scope is complete. Consider pulling a stretch item or preparing the sprint review.'
        : status === 'On Track'
          ? `Pacing comfortably at ~${round1(blendedDailyRate)} pts/day. Historical completion rates support finishing on schedule.`
          : status === 'Watch'
            ? `Slight carryover risk (~${carryoverPts} pts). Focus on closing active Review/QA items and unblocking flagged work.`
            : `High carryover risk (~${carryoverPts} pts). Consider de-scoping 1 low-priority story or pairing on remaining blockers.`;

    return {
      estimatedFinalVelocity,
      lowPts,
      highPts,
      completionPct,
      carryoverPts,
      onTimeProbPct,
      estimatedFinishDay,
      weightedHistRatePct: Math.round(weightedHistRate * 100),
      histAvgCompleted: Math.round(histAvgCompleted),
      histWeightPct: Math.round(historyWeight * 100),
      liveWeightPct: Math.round(liveWeight * 100),
      blendedDailyRate: round1(blendedDailyRate),
      sampleCount: validHistory.length,
      durationDays,
      confidence,
      status,
      recommendation,
    };
  }, [
    project.sprint.durationDays,
    project.sprint.currentDay,
    historicalSprints,
    totalPoints,
    completedPoints,
    remainingPoints,
    avgDailyVelocity,
  ]);

  const tone =
    forecast.status === 'Completed' || forecast.status === 'On Track'
      ? {
          badge:
            'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100/70',
          dot: 'bg-emerald-500',
          bar: 'bg-emerald-500',
          icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
          pill: 'bg-emerald-100 text-emerald-800',
        }
      : forecast.status === 'Watch'
        ? {
            badge:
              'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100/70',
            dot: 'bg-amber-500',
            bar: 'bg-amber-500',
            icon: <TrendingUp className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
            pill: 'bg-amber-100 text-amber-800',
          }
        : {
            badge:
              'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100/70',
            dot: 'bg-rose-500',
            bar: 'bg-rose-500',
            icon: <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />,
            pill: 'bg-rose-100 text-rose-800',
          };

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Open AI sprint completion forecast details"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition-colors whitespace-nowrap ${tone.badge}`}
      >
        <Sparkles className="w-3 h-3 shrink-0" />
        <span>AI Forecast:</span>
        <span className="font-mono tabular-nums">
          ~{forecast.estimatedFinalVelocity} pts ({forecast.completionPct}%)
        </span>
        <span className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-bold ${tone.pill}`}>
          {forecast.status}
        </span>
        <ChevronDown
          className={`w-3 h-3 opacity-70 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Sprint completion forecast breakdown"
          className="absolute left-0 top-full mt-2 z-40 w-[340px] max-w-[92vw] rounded-xl border border-slate-200 bg-white shadow-xl p-4 space-y-3 text-xs text-slate-700"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-1.5 font-bold text-slate-900">
                <Sparkles className="w-3.5 h-3.5 text-blue-700" />
                Sprint Completion Forecast
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Blended historical completion rate + active burn pace
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close forecast details"
              className="p-0.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Primary Velocity Estimate */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-600">
                Estimated Final Velocity
              </span>
              <span className="text-[10.5px] font-semibold px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
                {forecast.confidence} confidence
              </span>
            </div>
            <div className="flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-2xl font-bold text-slate-900">
                {forecast.estimatedFinalVelocity} pts
              </span>
              <span className="text-[11px] text-slate-500">
                / {totalPoints} committed
              </span>
            </div>
            <div className="text-[10.5px] font-mono text-slate-500 tabular-nums">
              Likely range: <strong>{forecast.lowPts}–{forecast.highPts} pts</strong>
              {forecast.carryoverPts > 0
                ? ` · ~${forecast.carryoverPts} pts carryover`
                : ' · 0 pts carryover'}
            </div>
          </div>

          {/* On-Time Completion Probability */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-slate-600">
                On-time finish probability
              </span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {forecast.onTimeProbPct}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${tone.bar}`}
                style={{ width: `${forecast.onTimeProbPct}%` }}
              />
            </div>
            <div className="flex justify-between text-[10.5px] text-slate-500 font-mono tabular-nums">
              <span>Blended pace: {forecast.blendedDailyRate} pts/day</span>
              <span>
                Est. finish:{' '}
                {forecast.estimatedFinishDay !== null
                  ? `Day ${forecast.estimatedFinishDay}`
                  : 'TBD'}
              </span>
            </div>
          </div>

          {/* Model Inputs */}
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-md border border-slate-200 px-2.5 py-1.5">
              <div className="text-slate-500">Hist. Completion</div>
              <div className="font-mono font-semibold text-slate-900 tabular-nums">
                {forecast.weightedHistRatePct}%{' '}
                <span className="text-[10px] font-normal text-slate-500">
                  ({forecast.sampleCount} sprints)
                </span>
              </div>
            </div>
            <div className="rounded-md border border-slate-200 px-2.5 py-1.5">
              <div className="text-slate-500">Model Blend</div>
              <div className="font-mono font-semibold text-slate-900 tabular-nums">
                {forecast.histWeightPct}% hist / {forecast.liveWeightPct}% live
              </div>
            </div>
            <div className="rounded-md border border-slate-200 px-2.5 py-1.5">
              <div className="text-slate-500">Hist. Avg Done</div>
              <div className="font-mono font-semibold text-slate-900 tabular-nums">
                {forecast.histAvgCompleted} pts
              </div>
            </div>
            <div className="rounded-md border border-slate-200 px-2.5 py-1.5">
              <div className="text-slate-500">Live Burn Rate</div>
              <div className="font-mono font-semibold text-slate-900 tabular-nums">
                {avgDailyVelocity} pts/day
              </div>
            </div>
          </div>

          {/* Recommendation */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 flex items-start gap-2 text-[11px] leading-snug text-slate-700">
            {tone.icon}
            <span>{forecast.recommendation}</span>
          </div>

          <p className="text-[10px] text-slate-400 leading-tight">
            Computed locally in real time from recency-weighted historical completion rates and active sprint pace.
          </p>
        </div>
      )}
    </div>
  );
};
