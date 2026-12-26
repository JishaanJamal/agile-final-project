import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { DEFAULT_HISTORICAL_SPRINTS } from '../data/defaultProject';
import { HistoricalSprint, ProjectState } from '../types/agile';
import {
  appendAuditEvent,
  neutralizeCsvCell,
  sanitizeFilename,
} from '../utils/security';

export interface SprintVelocityChartProps {
  project: ProjectState;
  /** Optional custom list of historical sprints (defaults to project.historicalSprints). */
  historicalSprints?: HistoricalSprint[];
  /** Optional simulated/active current sprint metrics for optional "+ Active" comparison. */
  activeSprint?: {
    title: string;
    committedPoints: number;
    completedPoints: number;
    projectedPoints?: number | null;
    durationDays: number;
    currentDay: number;
  };
  /** Start with historical sprints only (default true) or include active sprint. */
  defaultIncludeActive?: boolean;
  /** Compact mode suits side-by-side overview grids. */
  compact?: boolean;
  /** Optional section heading override. */
  title?: string;
  /** Optional footer slot or action button (e.g. jump to Analytics). */
  headerAction?: React.ReactNode;
}

interface VelocitySeriesItem {
  id: string;
  label: string;
  shortLabel: string;
  committedPoints: number;
  completedPoints: number;
  projectedPoints: number | null;
  durationDays: number;
  predictabilityPct: number;
  variancePts: number; // completed - committed (negative = carryover)
  dailyRate: number;
  rollingAvg: number;
  isCurrent: boolean;
}

function makeShortSprintLabel(title: string, idx: number, isCurrent: boolean): string {
  const colonSplit = title.split(':')[0].trim();
  if (colonSplit.length <= 14) return colonSplit;
  if (isCurrent) return 'Active Sprint';
  return `Sprint ${idx + 1}`;
}

export const SprintVelocityChart: React.FC<SprintVelocityChartProps> = ({
  project,
  historicalSprints,
  activeSprint,
  defaultIncludeActive = false,
  compact = false,
  title = 'Sprint Velocity: Committed vs Completed',
  headerAction,
}) => {
  const [includeActive, setIncludeActive] = useState(
    Boolean(defaultIncludeActive && activeSprint)
  );
  const [showAvgLine, setShowAvgLine] = useState(true);
  const [showRollingLine, setShowRollingLine] = useState(true);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const pastSprints =
    historicalSprints ?? project.historicalSprints ?? DEFAULT_HISTORICAL_SPRINTS;

  const data = useMemo(() => {
    const rawItems: {
      id: string;
      label: string;
      shortLabel: string;
      committedPoints: number;
      completedPoints: number;
      projectedPoints: number | null;
      durationDays: number;
      elapsedDays: number;
      isCurrent: boolean;
    }[] = pastSprints.map((hs, idx) => ({
      id: hs.id,
      label: hs.title,
      shortLabel: makeShortSprintLabel(hs.title, idx, false),
      committedPoints: Math.max(0, hs.committedPoints),
      completedPoints: Math.max(0, hs.completedPoints),
      projectedPoints: null,
      durationDays: Math.max(1, hs.durationDays || 10),
      elapsedDays: Math.max(1, hs.durationDays || 10),
      isCurrent: false,
    }));

    if (includeActive && activeSprint) {
      const elapsed = Math.max(1, activeSprint.currentDay);
      const duration = Math.max(1, activeSprint.durationDays);
      rawItems.push({
        id: '__active-sprint__',
        label: `${activeSprint.title} (Active · Day ${elapsed}/${duration})`,
        shortLabel: 'Active',
        committedPoints: Math.max(0, activeSprint.committedPoints),
        completedPoints: Math.max(0, activeSprint.completedPoints),
        projectedPoints:
          activeSprint.projectedPoints != null
            ? Math.max(0, activeSprint.projectedPoints)
            : null,
        durationDays: duration,
        elapsedDays: elapsed,
        isCurrent: true,
      });
    }

    const histOnly = pastSprints;
    const avgCompleted =
      histOnly.length > 0
        ? Math.round(
            (histOnly.reduce((sum, s) => sum + s.completedPoints, 0) /
              histOnly.length) *
              10
          ) / 10
        : 0;
    const avgCommitted =
      histOnly.length > 0
        ? Math.round(
            (histOnly.reduce((sum, s) => sum + s.committedPoints, 0) /
              histOnly.length) *
              10
          ) / 10
        : 0;
    const avgPredictabilityPct =
      histOnly.length > 0
        ? Math.round(
            histOnly.reduce(
              (sum, s) =>
                sum +
                (s.committedPoints > 0
                  ? (s.completedPoints / s.committedPoints) * 100
                  : 0),
              0
            ) / histOnly.length
          )
        : 0;
    const totalCommitted = histOnly.reduce((s, x) => s + x.committedPoints, 0);
    const totalCompleted = histOnly.reduce((s, x) => s + x.completedPoints, 0);
    const totalCarryover = Math.max(0, totalCommitted - totalCompleted);
    const bestCompleted =
      histOnly.length > 0
        ? Math.max(...histOnly.map((s) => s.completedPoints))
        : 0;
    const lowestCompleted =
      histOnly.length > 0
        ? Math.min(...histOnly.map((s) => s.completedPoints))
        : 0;

    // Velocity trend: compare latest historical sprint vs average of earlier ones
    const trendDelta =
      histOnly.length >= 2
        ? Math.round(
            (histOnly[histOnly.length - 1].completedPoints -
              histOnly.slice(0, -1).reduce((s, x) => s + x.completedPoints, 0) /
                (histOnly.length - 1)) *
              10
          ) / 10
        : 0;

    const items: VelocitySeriesItem[] = rawItems.map((it, idx) => {
      const windowSlice = rawItems
        .slice(Math.max(0, idx - 2), idx + 1)
        .filter((w) => !w.isCurrent || w.projectedPoints !== null);
      const rollingNumerator = windowSlice.reduce(
        (sum, w) => sum + (w.isCurrent ? w.projectedPoints ?? w.completedPoints : w.completedPoints),
        0
      );
      const rollingAvg =
        windowSlice.length > 0
          ? Math.round((rollingNumerator / windowSlice.length) * 10) / 10
          : it.completedPoints;

      const effectiveForRatio = it.committedPoints;
      const predictabilityPct =
        effectiveForRatio > 0
          ? Math.round((it.completedPoints / effectiveForRatio) * 100)
          : 0;

      return {
        id: it.id,
        label: it.label,
        shortLabel: it.shortLabel,
        committedPoints: it.committedPoints,
        completedPoints: it.completedPoints,
        projectedPoints: it.projectedPoints,
        durationDays: it.durationDays,
        predictabilityPct,
        variancePts: it.completedPoints - it.committedPoints,
        dailyRate: Number((it.completedPoints / it.elapsedDays).toFixed(2)),
        rollingAvg,
        isCurrent: it.isCurrent,
      };
    });

    const maxVal = Math.max(
      10,
      avgCompleted,
      ...items.flatMap((it) => [
        it.committedPoints,
        it.completedPoints,
        it.projectedPoints ?? 0,
        it.rollingAvg,
      ])
    );
    const niceMax = Math.ceil(maxVal / 10) * 10;

    return {
      items,
      niceMax,
      avgCompleted,
      avgCommitted,
      avgPredictabilityPct,
      totalCommitted,
      totalCompleted,
      totalCarryover,
      bestCompleted,
      lowestCompleted,
      trendDelta,
      historicalCount: histOnly.length,
    };
  }, [pastSprints, includeActive, activeSprint]);

  const activeItem =
    hoveredId !== null
      ? data.items.find((it) => it.id === hoveredId) ?? null
      : null;

  // SVG Geometry
  const svgW = compact ? 580 : 720;
  const svgH = compact ? 225 : 260;
  const padL = 44;
  const padR = 54;
  const padT = 22;
  const padB = 46;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const slotW = data.items.length > 0 ? plotW / data.items.length : plotW;
  const barW = Math.min(34, Math.max(14, slotW * 0.28));
  const barGap = Math.max(4, Math.min(10, slotW * 0.06));

  const yFor = (val: number) =>
    padT + plotH - (Math.min(data.niceMax, Math.max(0, val)) / data.niceMax) * plotH;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(data.niceMax * f));

  const rollingPoints = data.items.map((it, idx) => {
    const cx = padL + slotW * idx + slotW / 2;
    return `${cx.toFixed(1)},${yFor(it.rollingAvg).toFixed(1)}`;
  });

  const handleExportCsv = () => {
    const headers = [
      'Sprint',
      'Scope',
      'Committed (pts)',
      'Completed (pts)',
      'Projected (pts)',
      'Variance (pts)',
      'Predictability (%)',
      'Duration (days)',
      'Daily Rate (pts/day)',
    ];
    const rows = data.items.map((it) =>
      [
        it.label,
        it.isCurrent ? 'Active' : 'Historical',
        it.committedPoints,
        it.completedPoints,
        it.projectedPoints ?? '',
        it.variancePts,
        it.predictabilityPct,
        it.durationDays,
        it.dailyRate,
      ]
        .map(neutralizeCsvCell)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `${sanitizeFilename(project.repoName, 'project')}-velocity-${dateStamp}.csv`;
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    appendAuditEvent({
      category: 'export',
      action: 'velocity_csv_exported',
      actor: project.displayName,
      detail: `Exported sprint velocity comparison CSV (${filename}, ${data.items.length} sprints).`,
    });
  };

  return (
    <section
      aria-label="Sprint velocity committed versus completed chart"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3.5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-blue-700 shrink-0" />
            <span>{title}</span>
          </h2>
          <p className="text-[11.5px] text-slate-500 mt-0.5">
            {includeActive && activeSprint
              ? `Comparing ${data.historicalCount} past historical sprints plus the active sprint.`
              : `Comparing committed scope vs delivered story points across ${data.historicalCount} past historical sprints.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {activeSprint && (
            <button
              type="button"
              onClick={() => setIncludeActive((v) => !v)}
              className={`px-2 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                includeActive
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {includeActive ? 'Historical + Active' : 'Historical Only'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAvgLine((v) => !v)}
            className={`px-2 py-1 text-[11px] font-medium rounded-md border transition-colors ${
              showAvgLine
                ? 'bg-blue-50 text-blue-800 border-blue-200'
                : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Avg Line
          </button>
          <button
            type="button"
            onClick={() => setShowRollingLine((v) => !v)}
            className={`px-2 py-1 text-[11px] font-medium rounded-md border transition-colors ${
              showRollingLine
                ? 'bg-violet-50 text-violet-800 border-violet-200'
                : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
            }`}
          >
            3-Sprint Trend
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            title="Export velocity table as formula-safe CSV"
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <Download className="w-3 h-3" />
            CSV
          </button>
          {headerAction}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
          <div className="flex items-center justify-between text-[10.5px] font-medium text-slate-500">
            <span>Avg Completed</span>
            {data.historicalCount >= 2 && (
              <span
                className={`inline-flex items-center gap-0.5 font-mono font-semibold ${
                  data.trendDelta >= 0 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {data.trendDelta >= 0 ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                {data.trendDelta >= 0 ? '+' : ''}
                {data.trendDelta}
              </span>
            )}
          </div>
          <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
            {data.historicalCount > 0 ? `${data.avgCompleted} pts` : '—'}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
          <div className="text-[10.5px] font-medium text-slate-500">
            Avg Predictability
          </div>
          <div
            className={`mt-0.5 font-mono text-base font-bold tabular-nums ${
              data.avgPredictabilityPct >= 85
                ? 'text-emerald-700'
                : data.avgPredictabilityPct >= 70
                  ? 'text-amber-700'
                  : 'text-rose-700'
            }`}
          >
            {data.historicalCount > 0 ? `${data.avgPredictabilityPct}%` : '—'}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
          <div className="text-[10.5px] font-medium text-slate-500">
            Delivery Range
          </div>
          <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
            {data.historicalCount > 0
              ? `${data.lowestCompleted}–${data.bestCompleted} pts`
              : '—'}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
          <div className="text-[10.5px] font-medium text-slate-500">
            Total Carryover
          </div>
          <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
            {data.historicalCount > 0 ? `${data.totalCarryover} pts` : '—'}
            {data.historicalCount > 0 && (
              <span className="ml-1 text-[10px] font-normal text-slate-500">
                of {data.totalCommitted}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 border border-slate-400/60" />
          Committed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-blue-600" />
          Completed
        </span>
        {includeActive && activeSprint && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs border-2 border-dashed border-emerald-600 bg-emerald-50" />
            Projected Active
          </span>
        )}
        {showAvgLine && data.historicalCount > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0 border-t-2 border-dashed border-emerald-600" />
            Hist. Avg ({data.avgCompleted} pts)
          </span>
        )}
        {showRollingLine && data.items.length >= 2 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-violet-600 rounded" />
            3-Sprint Rolling Avg
          </span>
        )}
      </div>

      {/* SVG Grouped Bar Chart */}
      {data.items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 py-10 text-center text-xs text-slate-500">
          No historical sprints logged yet. Add a past sprint in Sprint Analytics to
          benchmark committed vs completed velocity.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full min-w-[440px] h-auto select-none"
            role="img"
            aria-label={`Grouped bar chart comparing committed and completed story points across ${data.items.length} sprints`}
          >
            {/* Horizontal grid lines + Y-axis labels */}
            {yTicks.map((tick) => {
              const gy = yFor(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padL}
                    x2={svgW - padR}
                    y1={gy}
                    y2={gy}
                    stroke={tick === 0 ? '#94A3B8' : '#E2E8F0'}
                    strokeWidth={tick === 0 ? 1.1 : 0.8}
                  />
                  <text
                    x={padL - 8}
                    y={gy + 3.5}
                    textAnchor="end"
                    fontSize="10"
                    fill="#64748B"
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {/* Bars per Sprint */}
            {data.items.map((it, idx) => {
              const centerX = padL + slotW * idx + slotW / 2;
              const committedX = centerX - barGap / 2 - barW;
              const completedX = centerX + barGap / 2;

              const committedY = yFor(it.committedPoints);
              const committedH = Math.max(2, yFor(0) - committedY);

              const completedY = yFor(it.completedPoints);
              const completedH = Math.max(2, yFor(0) - completedY);

              const isHovered = hoveredId === it.id;
              const completedFill = it.isCurrent
                ? '#0D9488'
                : it.predictabilityPct >= 90
                  ? '#2563EB'
                  : it.predictabilityPct >= 75
                    ? '#3B82F6'
                    : '#F59E0B';

              const badgeColor =
                it.predictabilityPct >= 90
                  ? '#047857'
                  : it.predictabilityPct >= 75
                    ? '#1D4ED8'
                    : '#B45309';

              return (
                <g
                  key={it.id}
                  tabIndex={0}
                  onMouseEnter={() => setHoveredId(it.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(it.id)}
                  onBlur={() => setHoveredId(null)}
                  className="cursor-pointer outline-none"
                >
                  {/* Subtle hover column highlight */}
                  <rect
                    x={padL + slotW * idx + 4}
                    y={padT - 4}
                    width={slotW - 8}
                    height={plotH + 8}
                    rx={6}
                    fill={isHovered ? '#F1F5F9' : 'transparent'}
                  />

                  {/* Committed bar */}
                  <rect
                    x={committedX}
                    y={committedY}
                    width={barW}
                    height={committedH}
                    rx={3}
                    fill={isHovered ? '#94A3B8' : '#CBD5E1'}
                    className="transition-all duration-150"
                  />
                  <text
                    x={committedX + barW / 2}
                    y={committedY - 4}
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="#475569"
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                    fontWeight="600"
                  >
                    {it.committedPoints}
                  </text>

                  {/* Projected outline bar for active sprint */}
                  {it.isCurrent && it.projectedPoints !== null && it.projectedPoints > it.completedPoints && (
                    <rect
                      x={completedX}
                      y={yFor(it.projectedPoints)}
                      width={barW}
                      height={Math.max(2, yFor(0) - yFor(it.projectedPoints))}
                      rx={3}
                      fill="#ECFDF5"
                      stroke="#059669"
                      strokeWidth="1.5"
                      strokeDasharray="3 2"
                    />
                  )}

                  {/* Completed bar */}
                  <rect
                    x={completedX}
                    y={completedY}
                    width={barW}
                    height={completedH}
                    rx={3}
                    fill={completedFill}
                    opacity={isHovered ? 1 : 0.92}
                    className="transition-all duration-150"
                  />
                  <text
                    x={completedX + barW / 2}
                    y={completedY - 4}
                    textAnchor="middle"
                    fontSize="9.5"
                    fill={it.isCurrent ? '#0F766E' : '#1E3A8A'}
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                    fontWeight="700"
                  >
                    {it.completedPoints}
                  </text>

                  {/* Sprint label & predictability % */}
                  <text
                    x={centerX}
                    y={yFor(0) + 15}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight={it.isCurrent ? '700' : '600'}
                    fill="#1E293B"
                  >
                    {it.shortLabel}
                  </text>
                  <text
                    x={centerX}
                    y={yFor(0) + 28}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="700"
                    fill={badgeColor}
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                  >
                    {it.predictabilityPct}%
                  </text>
                </g>
              );
            })}

            {/* Historical Average Velocity Reference Line */}
            {showAvgLine && data.historicalCount > 0 && (
              <g pointerEvents="none">
                <line
                  x1={padL}
                  x2={svgW - padR}
                  y1={yFor(data.avgCompleted)}
                  y2={yFor(data.avgCompleted)}
                  stroke="#059669"
                  strokeWidth="1.5"
                  strokeDasharray="5 4"
                />
                <text
                  x={svgW - padR + 5}
                  y={yFor(data.avgCompleted) + 3.5}
                  fontSize="9.5"
                  fontWeight="700"
                  fill="#047857"
                  fontFamily="ui-monospace, SFMono-Regular, monospace"
                >
                  Avg {data.avgCompleted}
                </text>
              </g>
            )}

            {/* 3-Sprint Rolling Average Trend Line */}
            {showRollingLine && data.items.length >= 2 && (
              <g pointerEvents="none">
                <polyline
                  points={rollingPoints.join(' ')}
                  fill="none"
                  stroke="#7C3AED"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {data.items.map((it, idx) => {
                  const cx = padL + slotW * idx + slotW / 2;
                  const cy = yFor(it.rollingAvg);
                  return (
                    <circle
                      key={`roll-${it.id}`}
                      cx={cx}
                      cy={cy}
                      r={hoveredId === it.id ? 4.2 : 3}
                      fill="#FFFFFF"
                      stroke="#7C3AED"
                      strokeWidth="2"
                    />
                  );
                })}
              </g>
            )}
          </svg>
        </div>
      )}

      {/* Interactive Sprint Detail Footer */}
      <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 min-h-[34px]">
        {activeItem ? (
          <>
            <span className="font-semibold text-slate-900">{activeItem.label}</span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums">
              <span>
                Committed:{' '}
                <strong className="text-slate-900">
                  {activeItem.committedPoints} pts
                </strong>
              </span>
              <span>
                Completed:{' '}
                <strong className="text-blue-700">
                  {activeItem.completedPoints} pts
                </strong>
              </span>
              {activeItem.projectedPoints !== null && (
                <span>
                  Projected:{' '}
                  <strong className="text-emerald-700">
                    {activeItem.projectedPoints} pts
                  </strong>
                </span>
              )}
              <span>
                Variance:{' '}
                <strong
                  className={
                    activeItem.variancePts >= 0
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                  }
                >
                  {activeItem.variancePts >= 0 ? '+' : ''}
                  {activeItem.variancePts} pts
                </strong>
              </span>
              <span>
                Rate:{' '}
                <strong className="text-slate-900">
                  {activeItem.dailyRate.toFixed(2)} pts/d
                </strong>
              </span>
              <span>
                Predictability:{' '}
                <strong className="text-slate-900">
                  {activeItem.predictabilityPct}%
                </strong>
              </span>
            </div>
          </>
        ) : (
          <>
            <span>
              Hover or focus any sprint bar to inspect committed scope, delivered
              points, carryover variance, and daily burn rate.
            </span>
            <span className="font-mono text-slate-500">
              {data.historicalCount > 0
                ? `Avg committed: ${data.avgCommitted} pts · Avg completed: ${data.avgCompleted} pts`
                : 'No baseline logged'}
            </span>
          </>
        )}
      </div>
    </section>
  );
};
