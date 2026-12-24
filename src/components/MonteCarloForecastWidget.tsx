import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Dices,
  Info,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Target,
} from 'lucide-react';
import { DEFAULT_HISTORICAL_SPRINTS } from '../data/defaultProject';
import { HistoricalSprint, ProjectState } from '../types/agile';

interface MonteCarloForecastWidgetProps {
  project: ProjectState;
  currentDay: number;
  projectedCurrentSprintPts: number;
  expanded?: boolean;
  onExpand?: () => void;
}

type ScopePreset = 'sprint' | 'backlog' | 'custom';
type TrialPreset = 1000 | 5000 | 10000;

interface HistogramBucket {
  sprints: number;
  count: number;
  probabilityPct: number;
  cumulativePct: number;
  dateLabel: string;
  fullDate: string;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function parseIsoDateUtc(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  if (!match) return new Date(Date.UTC(2026, 11, 24));
  return new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  );
}

function addDaysUtc(base: Date, days: number): Date {
  const d = new Date(base.getTime());
  d.setUTCDate(d.getUTCDate() + Math.round(days));
  return d;
}

function toIsoDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatShortDate(d: Date): string {
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function formatFullDate(d: Date): string {
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)
  );
  return sorted[idx];
}

export const MonteCarloForecastWidget: React.FC<MonteCarloForecastWidgetProps> = ({
  project,
  currentDay,
  projectedCurrentSprintPts,
  expanded = false,
  onExpand,
}) => {
  const historicalSprints: HistoricalSprint[] =
    project.historicalSprints ?? DEFAULT_HISTORICAL_SPRINTS;
  const sprintLengthDays = Math.max(5, project.sprint.durationDays || 14);

  const scopeTotals = useMemo(() => {
    const activeSprintStories = project.stories.filter(
      (s) => s.sprint === project.sprint.title
    );
    const activeRemaining = (
      activeSprintStories.length > 0 ? activeSprintStories : project.stories
    )
      .filter((s) => s.column !== 'done')
      .reduce((sum, s) => sum + (s.estimate ?? 0), 0);

    const allRemaining = project.stories
      .filter((s) => s.column !== 'done')
      .reduce((sum, s) => sum + (s.estimate ?? 0), 0);

    // If user has a small backlog, offer a sensible default multi-sprint scope so the forecast shows a meaningful distribution
    const defaultBacklogPts = Math.max(
      allRemaining,
      activeRemaining > 0 ? activeRemaining : 60
    );
    return {
      activeRemaining,
      allRemaining,
      defaultBacklogPts,
    };
  }, [project.stories, project.sprint.title]);

  const [scopePreset, setScopePreset] = useState<ScopePreset>(() =>
    scopeTotals.allRemaining >= 35 ? 'backlog' : 'custom'
  );
  const [customPoints, setCustomPoints] = useState<number>(() =>
    Math.max(60, Math.round(scopeTotals.allRemaining * 2.5) || 60)
  );
  const [trials, setTrials] = useState<TrialPreset>(5000);
  const [includeCurrentSprint, setIncludeCurrentSprint] = useState(true);
  const [recencyWeight, setRecencyWeight] = useState(false);
  const [scopeCreepPct, setScopeCreepPct] = useState(10);
  const [seed, setSeed] = useState(20261224);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [targetDate, setTargetDate] = useState<string>(() => {
    const start = parseIsoDateUtc(project.sprint.endDate);
    return toIsoDate(addDaysUtc(start, sprintLengthDays * 4));
  });

  const targetPoints =
    scopePreset === 'sprint'
      ? Math.max(1, scopeTotals.activeRemaining)
      : scopePreset === 'backlog'
        ? Math.max(1, scopeTotals.allRemaining)
        : Math.max(1, customPoints);

  const forecastStartDate = useMemo(() => {
    const sprintStart = parseIsoDateUtc(project.sprint.startDate);
    const base = addDaysUtc(sprintStart, Math.max(0, currentDay - 1));
    return base;
  }, [project.sprint.startDate, currentDay]);

  const simulation = useMemo(() => {
    // Build throughput sample pool (points per sprint)
    const baseSamples: number[] = historicalSprints
      .map((hs) => {
        const normalized =
          hs.durationDays > 0
            ? (hs.completedPoints / hs.durationDays) * sprintLengthDays
            : hs.completedPoints;
        return Math.max(0, Math.round(normalized));
      })
      .filter((v) => v > 0);

    if (includeCurrentSprint && projectedCurrentSprintPts > 0) {
      baseSamples.push(Math.round(projectedCurrentSprintPts));
    }

    const samplePool =
      baseSamples.length >= 2
        ? baseSamples
        : baseSamples.length === 1
          ? [
              Math.max(1, Math.round(baseSamples[0] * 0.8)),
              baseSamples[0],
              Math.max(1, Math.round(baseSamples[0] * 1.2)),
            ]
          : [16, 20, 22, 26];

    // Optional recency weighting duplicates the newest half of samples
    const weightedPool = recencyWeight
      ? [
          ...samplePool,
          ...samplePool.slice(Math.floor(samplePool.length / 2)),
        ]
      : samplePool;

    const mean =
      samplePool.reduce((sum, v) => sum + v, 0) / samplePool.length;
    const variance =
      samplePool.reduce((sum, v) => sum + (v - mean) ** 2, 0) /
      samplePool.length;
    const stdDev = Math.sqrt(variance);
    const covPct = mean > 0 ? Math.round((stdDev / mean) * 100) : 0;
    const sortedSamples = [...samplePool].sort((a, b) => a - b);

    const rng = mulberry32(seed);
    const maxSprintsCap = 60;
    const sprintResults: number[] = new Array(trials);
    const exactDaysResults: number[] = new Array(trials);
    const countBySprint = new Map<number, number>();

    for (let t = 0; t < trials; t++) {
      // Triangular scope-creep multiplier centered at scopeCreepPct / 2
      const creep =
        scopeCreepPct > 0
          ? 1 + (scopeCreepPct / 100) * ((rng() + rng()) / 2)
          : 1;
      let remaining = targetPoints * creep;
      let sprintsUsed = 0;

      while (remaining > 0 && sprintsUsed < maxSprintsCap) {
        const draw =
          weightedPool[Math.floor(rng() * weightedPool.length)] || mean || 1;
        if (draw >= remaining) {
          const fraction = remaining / draw;
          exactDaysResults[t] = (sprintsUsed + fraction) * sprintLengthDays;
          sprintsUsed += 1;
          remaining = 0;
        } else {
          remaining -= draw;
          sprintsUsed += 1;
        }
      }

      if (remaining > 0) {
        exactDaysResults[t] = maxSprintsCap * sprintLengthDays;
      }

      sprintResults[t] = sprintsUsed;
      countBySprint.set(sprintsUsed, (countBySprint.get(sprintsUsed) ?? 0) + 1);
    }

    sprintResults.sort((a, b) => a - b);
    exactDaysResults.sort((a, b) => a - b);

    const p50Sprints = percentile(sprintResults, 50);
    const p70Sprints = percentile(sprintResults, 70);
    const p85Sprints = percentile(sprintResults, 85);
    const p95Sprints = percentile(sprintResults, 95);

    const p50Days = percentile(exactDaysResults, 50);
    const p70Days = percentile(exactDaysResults, 70);
    const p85Days = percentile(exactDaysResults, 85);
    const p95Days = percentile(exactDaysResults, 95);

    const minSprint = sprintResults[0] ?? 1;
    const maxSprint = Math.min(
      maxSprintsCap,
      Math.max(sprintResults[sprintResults.length - 1] ?? 1, minSprint + 1)
    );

    // Build contiguous histogram buckets
    const buckets: HistogramBucket[] = [];
    let cumulative = 0;
    for (let s = minSprint; s <= maxSprint; s++) {
      const count = countBySprint.get(s) ?? 0;
      cumulative += count;
      const d = addDaysUtc(forecastStartDate, s * sprintLengthDays);
      buckets.push({
        sprints: s,
        count,
        probabilityPct: (count / trials) * 100,
        cumulativePct: (cumulative / trials) * 100,
        dateLabel: formatShortDate(d),
        fullDate: formatFullDate(d),
      });
    }

    // Target date probability check
    const chosenTarget = parseIsoDateUtc(targetDate);
    const daysUntilTarget = Math.max(
      0,
      Math.round(
        (chosenTarget.getTime() - forecastStartDate.getTime()) / 86400000
      )
    );
    let hits = 0;
    for (let i = 0; i < exactDaysResults.length; i++) {
      if (exactDaysResults[i] <= daysUntilTarget) hits++;
      else break;
    }
    const targetOddsPct = (hits / trials) * 100;

    return {
      samplePool,
      minSample: sortedSamples[0] ?? 0,
      maxSample: sortedSamples[sortedSamples.length - 1] ?? 0,
      mean: Number(mean.toFixed(1)),
      stdDev: Number(stdDev.toFixed(1)),
      covPct,
      percentiles: [
        {
          id: 'P50',
          label: '50% Likely',
          sprints: p50Sprints,
          days: Math.round(p50Days),
          date: addDaysUtc(forecastStartDate, p50Days),
          tone: 'slate' as const,
        },
        {
          id: 'P70',
          label: '70% Balanced',
          sprints: p70Sprints,
          days: Math.round(p70Days),
          date: addDaysUtc(forecastStartDate, p70Days),
          tone: 'blue' as const,
        },
        {
          id: 'P85',
          label: '85% Target',
          sprints: p85Sprints,
          days: Math.round(p85Days),
          date: addDaysUtc(forecastStartDate, p85Days),
          tone: 'emerald' as const,
        },
        {
          id: 'P95',
          label: '95% Safe',
          sprints: p95Sprints,
          days: Math.round(p95Days),
          date: addDaysUtc(forecastStartDate, p95Days),
          tone: 'violet' as const,
        },
      ],
      buckets,
      p50Sprints,
      p85Sprints,
      p95Sprints,
      targetOddsPct,
      daysUntilTarget,
    };
  }, [
    historicalSprints,
    sprintLengthDays,
    includeCurrentSprint,
    projectedCurrentSprintPts,
    recencyWeight,
    scopeCreepPct,
    seed,
    trials,
    targetPoints,
    forecastStartDate,
    targetDate,
  ]);

  // SVG chart layout
  const chart = useMemo(() => {
    const w = 720;
    const h = expanded ? 250 : 210;
    const padL = 42;
    const padR = 42;
    const padT = 22;
    const padB = 42;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const n = Math.max(1, simulation.buckets.length);
    const maxProb = Math.max(
      10,
      ...simulation.buckets.map((b) => b.probabilityPct)
    );
    const niceMaxProb = Math.ceil(maxProb / 10) * 10;
    const slotW = plotW / n;
    const barW = Math.min(36, Math.max(6, slotW * 0.7));

    const cxFor = (idx: number) => padL + slotW * idx + slotW / 2;
    const yProbFor = (pct: number) =>
      padT + plotH - (pct / niceMaxProb) * plotH;
    const yCumFor = (pct: number) => padT + plotH - (pct / 100) * plotH;

    const sCurvePath =
      simulation.buckets.length > 1
        ? `M ${simulation.buckets
            .map(
              (b, i) => `${cxFor(i).toFixed(1)},${yCumFor(b.cumulativePct).toFixed(1)}`
            )
            .join(' L ')}`
        : '';

    const sprintToX = (sprintVal: number) => {
      const idx = simulation.buckets.findIndex((b) => b.sprints === sprintVal);
      return idx >= 0 ? cxFor(idx) : null;
    };

    const yLeftTicks = [0, 0.25, 0.5, 0.75, 1].map((t) =>
      Math.round(niceMaxProb * t)
    );
    const yRightTicks = [0, 25, 50, 75, 100];

    return {
      w,
      h,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      barW,
      cxFor,
      yProbFor,
      yCumFor,
      sCurvePath,
      sprintToX,
      yLeftTicks,
      yRightTicks,
    };
  }, [simulation.buckets, expanded]);

  const hoveredBucket =
    hoveredIdx !== null ? simulation.buckets[hoveredIdx] : null;

  const oddsTone =
    simulation.targetOddsPct >= 85
      ? {
          bg: 'bg-emerald-50 border-emerald-200 text-emerald-800',
          label: 'High Confidence',
        }
      : simulation.targetOddsPct >= 60
        ? {
            bg: 'bg-amber-50 border-amber-200 text-amber-800',
            label: 'Moderate Risk',
          }
        : {
            bg: 'bg-rose-50 border-rose-200 text-rose-800',
            label: 'At Risk',
          };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
            <Dices className="w-4 h-4 text-indigo-600 shrink-0" />
            Monte Carlo Velocity Forecast
            <span className="ml-1 px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-800 font-mono text-[10px] font-semibold">
              {trials.toLocaleString()} trials
            </span>
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Estimates completion dates for{' '}
            <strong className="font-mono text-slate-800">{targetPoints} pts</strong>{' '}
            using {simulation.samplePool.length} sprint velocity samples (avg{' '}
            <strong className="font-mono text-slate-800">{simulation.mean}</strong>{' '}
            ± {simulation.stdDev} pts · {simulation.covPct}% volatility).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSeed((s) => (s + 7919) % 2147483647)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[11px] font-medium"
            title="Run a fresh random simulation"
          >
            <RefreshCw className="w-3 h-3" />
            Re-run
          </button>
          {onExpand && !expanded && (
            <button
              type="button"
              onClick={onExpand}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-medium"
            >
              <Sparkles className="w-3 h-3" />
              Deep Dive
            </button>
          )}
        </div>
      </div>

      {/* Controls Bar */}
      <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px]">
        {/* Scope Preset */}
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-slate-600 inline-flex items-center gap-1">
            <Target className="w-3.5 h-3.5 text-slate-500" />
            Scope:
          </span>
          <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
            {(
              [
                { id: 'sprint', label: `Sprint (${scopeTotals.activeRemaining})` },
                { id: 'backlog', label: `Backlog (${scopeTotals.allRemaining})` },
                { id: 'custom', label: 'Custom' },
              ] as { id: ScopePreset; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setScopePreset(opt.id)}
                className={`px-2 py-0.5 rounded font-medium whitespace-nowrap transition-colors ${
                  scopePreset === opt.id
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {scopePreset === 'custom' && (
            <div className="inline-flex items-center gap-1">
              <input
                type="number"
                min={5}
                max={1000}
                step={5}
                value={customPoints}
                onChange={(e) =>
                  setCustomPoints(Math.max(1, Number(e.target.value) || 1))
                }
                aria-label="Custom backlog points"
                className="w-16 px-1.5 py-0.5 rounded border border-slate-300 bg-white font-mono text-[11px] font-semibold text-slate-900"
              />
              <span className="text-slate-500">pts</span>
            </div>
          )}
        </div>

        {/* Scope Creep Buffer */}
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-slate-600 inline-flex items-center gap-1">
            <SlidersHorizontal className="w-3 h-3 text-slate-500" />
            Scope Creep:
          </span>
          <input
            type="range"
            min={0}
            max={40}
            step={5}
            value={scopeCreepPct}
            onChange={(e) => setScopeCreepPct(Number(e.target.value))}
            aria-label="Scope creep buffer percentage"
            className="w-20 accent-indigo-600"
          />
          <span className="font-mono font-semibold text-slate-800 w-9">
            +{scopeCreepPct}%
          </span>
        </div>

        {/* Trial count */}
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-slate-600">Trials:</span>
          <select
            value={trials}
            onChange={(e) => setTrials(Number(e.target.value) as TrialPreset)}
            aria-label="Simulation trial count"
            className="px-1.5 py-0.5 rounded border border-slate-300 bg-white font-mono text-[11px] text-slate-800"
          >
            <option value={1000}>1,000</option>
            <option value={5000}>5,000</option>
            <option value={10000}>10,000</option>
          </select>
        </div>

        {/* Toggles */}
        <label className="inline-flex items-center gap-1 text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeCurrentSprint}
            onChange={(e) => setIncludeCurrentSprint(e.target.checked)}
            className="accent-indigo-600 rounded"
          />
          Include active sprint
        </label>
        <label className="inline-flex items-center gap-1 text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={recencyWeight}
            onChange={(e) => setRecencyWeight(e.target.checked)}
            className="accent-indigo-600 rounded"
          />
          Weight recent sprints
        </label>
      </div>

      {/* Percentile Outcome Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {simulation.percentiles.map((pct) => {
          const isTarget = pct.id === 'P85';
          const borderClass =
            pct.tone === 'emerald'
              ? 'border-emerald-300 bg-emerald-50/50'
              : pct.tone === 'blue'
                ? 'border-blue-200 bg-blue-50/40'
                : pct.tone === 'violet'
                  ? 'border-violet-200 bg-violet-50/40'
                  : 'border-slate-200 bg-slate-50/60';
          const badgeClass =
            pct.tone === 'emerald'
              ? 'bg-emerald-600 text-white'
              : pct.tone === 'blue'
                ? 'bg-blue-700 text-white'
                : pct.tone === 'violet'
                  ? 'bg-violet-600 text-white'
                  : 'bg-slate-700 text-white';

          return (
            <div
              key={pct.id}
              className={`rounded-lg border px-3 py-2.5 transition-colors ${borderClass}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${badgeClass}`}
                >
                  {pct.id}
                </span>
                <span className="text-[10.5px] font-semibold text-slate-600">
                  {pct.label}
                </span>
              </div>
              <div className="mt-1.5 font-mono text-sm font-bold text-slate-900 tabular-nums">
                {formatFullDate(pct.date)}
              </div>
              <div className="text-[11px] font-mono text-slate-600 tabular-nums">
                {pct.sprints} {pct.sprints === 1 ? 'sprint' : 'sprints'} · ~
                {Math.max(1, Math.round(pct.days / 7))}w ({pct.days}d)
                {isTarget && (
                  <span className="ml-1 text-[10px] font-sans font-semibold text-emerald-700">
                    Recommended
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Chart + Target Date Checker */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch">
        <div className="xl:col-span-9 rounded-lg border border-slate-200 bg-white p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-600">
            <span className="font-semibold text-slate-800">
              Completion Probability Distribution &amp; Cumulative S-Curve
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-indigo-500" /> Finish in Sprint (%)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-0.5 bg-emerald-600 inline-block" /> Cumulative (%)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-0.5 border-t border-dashed border-emerald-700 inline-block" /> P85 Target
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <svg
              viewBox={`0 0 ${chart.w} ${chart.h}`}
              className={`w-full min-w-[460px] ${expanded ? 'max-h-[290px]' : 'max-h-[225px]'} h-auto`}
              role="img"
              aria-label="Monte Carlo completion probability histogram and cumulative curve"
            >
              {/* Horizontal grid lines */}
              {chart.yLeftTicks.map((tick) => {
                const y = chart.yProbFor(tick);
                return (
                  <g key={`l-${tick}`}>
                    <line
                      x1={chart.padL}
                      x2={chart.w - chart.padR}
                      y1={y}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeDasharray={tick === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={chart.padL - 7}
                      y={y + 3}
                      textAnchor="end"
                      fontSize="9.5"
                      fill="#64748B"
                      fontFamily="monospace"
                    >
                      {tick}%
                    </text>
                  </g>
                );
              })}

              {/* Right Y-axis ticks (Cumulative %) */}
              {chart.yRightTicks.map((tick) => (
                <text
                  key={`r-${tick}`}
                  x={chart.w - chart.padR + 7}
                  y={chart.yCumFor(tick) + 3}
                  textAnchor="start"
                  fontSize="9.5"
                  fill="#059669"
                  fontFamily="monospace"
                >
                  {tick}%
                </text>
              ))}

              {/* Histogram bars */}
              {simulation.buckets.map((bucket, idx) => {
                const cx = chart.cxFor(idx);
                const baseLine = chart.yProbFor(0);
                const yTop = chart.yProbFor(bucket.probabilityPct);
                const isHovered = hoveredIdx === idx;
                const fill =
                  bucket.sprints <= simulation.p50Sprints
                    ? '#94A3B8'
                    : bucket.sprints <= simulation.p85Sprints
                      ? '#4F46E5'
                      : bucket.sprints <= simulation.p95Sprints
                        ? '#10B981'
                        : '#8B5CF6';

                const labelStep = Math.max(
                  1,
                  Math.ceil(simulation.buckets.length / 9)
                );
                const showLabel =
                  idx === 0 ||
                  idx === simulation.buckets.length - 1 ||
                  idx % labelStep === 0;

                return (
                  <g
                    key={bucket.sprints}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    {isHovered && (
                      <rect
                        x={cx - chart.barW * 0.68}
                        y={chart.padT}
                        width={chart.barW * 1.36}
                        height={chart.plotH}
                        rx="3"
                        fill="#EEF2FF"
                      />
                    )}
                    <rect
                      x={cx - chart.barW / 2}
                      y={yTop}
                      width={chart.barW}
                      height={Math.max(1, baseLine - yTop)}
                      rx="3"
                      fill={fill}
                      opacity={isHovered ? 1 : 0.85}
                    />
                    {showLabel && (
                      <>
                        <text
                          x={cx}
                          y={chart.h - 21}
                          textAnchor="middle"
                          fontSize="9.5"
                          fontWeight="600"
                          fill="#334155"
                          fontFamily="monospace"
                        >
                          +{bucket.sprints}s
                        </text>
                        <text
                          x={cx}
                          y={chart.h - 9}
                          textAnchor="middle"
                          fontSize="8.5"
                          fill="#64748B"
                        >
                          {bucket.dateLabel}
                        </text>
                      </>
                    )}
                  </g>
                );
              })}

              {/* Cumulative S-curve */}
              {chart.sCurvePath && (
                <path
                  d={chart.sCurvePath}
                  fill="none"
                  stroke="#059669"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pointerEvents="none"
                />
              )}
              {simulation.buckets.map((b, idx) => (
                <circle
                  key={`c-${b.sprints}`}
                  cx={chart.cxFor(idx)}
                  cy={chart.yCumFor(b.cumulativePct)}
                  r={hoveredIdx === idx ? 4.2 : 2.3}
                  fill="#FFFFFF"
                  stroke="#059669"
                  strokeWidth="1.8"
                  pointerEvents="none"
                />
              ))}

              {/* Vertical P50 / P85 / P95 markers */}
              {[
                { label: 'P50', s: simulation.p50Sprints, color: '#475569' },
                { label: 'P85', s: simulation.p85Sprints, color: '#047857' },
                { label: 'P95', s: simulation.p95Sprints, color: '#6D28D9' },
              ].map((m) => {
                const x = chart.sprintToX(m.s);
                if (x === null) return null;
                return (
                  <g key={m.label} pointerEvents="none">
                    <line
                      x1={x}
                      x2={x}
                      y1={chart.padT}
                      y2={chart.padT + chart.plotH}
                      stroke={m.color}
                      strokeWidth="1.3"
                      strokeDasharray="3 3"
                    />
                    <rect
                      x={x - 14}
                      y={chart.padT - 15}
                      width={28}
                      height={13}
                      rx="3"
                      fill={m.color}
                    />
                    <text
                      x={x}
                      y={chart.padT - 5.5}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontWeight="700"
                      fill="#FFFFFF"
                      fontFamily="monospace"
                    >
                      {m.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Hover summary strip (no overlapping SVG tooltip) */}
          <div className="min-h-[26px] px-2.5 py-1 rounded bg-slate-50 border border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 tabular-nums">
            {hoveredBucket ? (
              <>
                <span className="font-semibold text-slate-900">
                  +{hoveredBucket.sprints}{' '}
                  {hoveredBucket.sprints === 1 ? 'Sprint' : 'Sprints'} (
                  {hoveredBucket.fullDate})
                </span>
                <span className="font-mono">
                  Trials: <strong>{hoveredBucket.count.toLocaleString()}</strong> ·
                  Exact: <strong>{hoveredBucket.probabilityPct.toFixed(1)}%</strong>{' '}
                  · By this date:{' '}
                  <strong className="text-emerald-700">
                    {hoveredBucket.cumulativePct.toFixed(1)}%
                  </strong>
                </span>
              </>
            ) : (
              <span>
                Hover any bar to inspect exact finish probability and cumulative
                confidence by sprint date.
              </span>
            )}
          </div>
        </div>

        {/* Target Date Probability Checker */}
        <div className="xl:col-span-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 flex flex-col justify-between gap-3">
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <CalendarClock className="w-4 h-4 text-indigo-600 shrink-0" />
              Will We Hit a Deadline?
            </div>
            <div>
              <label className="block text-[10.5px] font-medium text-slate-600 mb-1">
                Target Completion Date
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => {
                  if (e.target.value) setTargetDate(e.target.value);
                }}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-mono text-slate-900"
              />
            </div>

            <div className={`rounded-lg border p-3 space-y-1 ${oddsTone.bg}`}>
              <div className="text-[10.5px] font-semibold uppercase tracking-wide">
                {oddsTone.label}
              </div>
              <div className="font-mono text-2xl font-bold tabular-nums leading-none">
                {simulation.targetOddsPct.toFixed(1)}%
              </div>
              <div className="text-[11px] leading-snug pt-0.5">
                chance of completing <strong>{targetPoints} pts</strong> within{' '}
                {simulation.daysUntilTarget} days.
              </div>
            </div>
          </div>

          <div className="rounded-md border border-slate-200 bg-white px-2.5 py-2 text-[10.5px] text-slate-600 space-y-1">
            <div className="font-semibold text-slate-800 flex items-center gap-1">
              <Info className="w-3 h-3 text-slate-400" />
              Velocity Basis
            </div>
            <div className="font-mono text-slate-700 leading-relaxed">
              Samples: [{simulation.samplePool.join(', ')}] pts
            </div>
            <div className="flex justify-between font-mono text-slate-500">
              <span>Min {simulation.minSample}</span>
              <span>Avg {simulation.mean}</span>
              <span>Max {simulation.maxSample}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Expanded Interpretation Table */}
      {expanded && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 space-y-1.5">
            <h3 className="text-xs font-semibold text-slate-900">
              How This Forecast Works
            </h3>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Each trial randomly samples historical sprint throughput (points
              completed normalized to a {sprintLengthDays}-day sprint) with
              replacement and deducts it from your remaining scope until zero.
              Optional scope creep applies a triangular buffer between 0% and +
              {scopeCreepPct}%. Repeating this {trials.toLocaleString()} times
              reveals realistic delivery uncertainty instead of a single optimistic
              average date.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3 py-1.5 font-semibold">Bucket</th>
                  <th className="px-3 py-1.5 font-semibold">Est. Date</th>
                  <th className="px-3 py-1.5 font-semibold text-right">
                    Hit Rate
                  </th>
                  <th className="px-3 py-1.5 font-semibold text-right">
                    Cumulative
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {simulation.buckets.slice(0, 8).map((b) => (
                  <tr key={b.sprints} className="hover:bg-slate-50">
                    <td className="px-3 py-1 text-slate-800">
                      +{b.sprints} {b.sprints === 1 ? 'sprint' : 'sprints'}
                    </td>
                    <td className="px-3 py-1 text-slate-600">{b.fullDate}</td>
                    <td className="px-3 py-1 text-right text-slate-700">
                      {b.probabilityPct.toFixed(1)}%
                    </td>
                    <td className="px-3 py-1 text-right font-semibold text-emerald-700">
                      {b.cumulativePct.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
