import React, { useState } from 'react';
import { Calendar, Download, Maximize2, Minimize2, Plus, Trash2 } from 'lucide-react';
import { ExportFormat, HistoricalSprint, ProjectState } from '../types/agile';
import { DEFAULT_HISTORICAL_SPRINTS } from '../data/defaultProject';
import {
  computeBurndownSeries,
  computeTeamVelocity,
} from '../utils/rubricAudit';

interface BurndownViewProps {
  project: ProjectState;
  onUpdateStoryCompletedDay: (storyId: string, day: number) => void;
  onUpdateCurrentDay: (day: number) => void;
  onAddHistoricalSprint: () => void;
  onUpdateHistoricalSprint: (
    sprintId: string,
    updates: Partial<Omit<HistoricalSprint, 'id'>>
  ) => void;
  onDeleteHistoricalSprint: (sprintId: string) => void;
  onExportBurndown: (format: ExportFormat) => void;
  screenshotMode: boolean;
  onToggleScreenshotMode: () => void;
}

export const BurndownView: React.FC<BurndownViewProps> = ({
  project,
  onUpdateStoryCompletedDay,
  onUpdateCurrentDay,
  onAddHistoricalSprint,
  onUpdateHistoricalSprint,
  onDeleteHistoricalSprint,
  onExportBurndown,
  screenshotMode,
  onToggleScreenshotMode,
}) => {
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const [hoveredSprintId, setHoveredSprintId] = useState<string | null>(null);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');
  const [showTargetTrajectory, setShowTargetTrajectory] = useState(true);
  const [showForecast, setShowForecast] = useState(true);
  const [showMilestones, setShowMilestones] = useState(true);
  const [milestoneTableMode, setMilestoneTableMode] = useState<
    'milestones' | 'daily'
  >('milestones');

  const {
    totalPoints,
    completedPoints,
    remainingPoints,
    avgDailyVelocity,
    requiredDailyRate,
    projectedEndRemaining,
    projectedFinishDay,
    milestones,
    series,
  } = computeBurndownSeries(project);

  const pastSprints = project.historicalSprints ?? DEFAULT_HISTORICAL_SPRINTS;
  const velocity = computeTeamVelocity(
    project,
    totalPoints,
    completedPoints,
    project.sprint.currentDay
  );

  // Velocity SVG Bar Chart Geometry
  const velW = 940;
  const velH = 264;
  const velPadL = 52;
  const velPadR = 76;
  const velPadT = 30;
  const velPadB = 46;
  const velChartW = velW - velPadL - velPadR;
  const velChartH = velH - velPadT - velPadB;
  const velMaxRaw = Math.max(
    10,
    velocity.avgHistoricalVelocity,
    ...velocity.bars.flatMap((b) => [
      b.committedPoints,
      b.completedPoints,
      b.projectedPoints ?? 0,
    ])
  );
  const velMaxY = Math.ceil(velMaxRaw / 10) * 10;
  const velYTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(velMaxY * r));
  const velYFor = (val: number) =>
    velPadT + velChartH - (Math.max(0, val) / velMaxY) * velChartH;
  const activeVelocityBar =
    hoveredSprintId !== null
      ? velocity.bars.find((b) => b.id === hoveredSprintId) ?? null
      : null;

  const doneStories = project.stories
    .filter((s) => s.column === 'done')
    .sort((a, b) => (a.completedDay ?? 1) - (b.completedDay ?? 1));

  // Helper to compute exact calendar date for any sprint day without timezone drift
  const dateForSprintDay = (day: number): string => {
    const parts = project.sprint.startDate.split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
      return `Day ${day}`;
    }
    const utc = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + (day - 1)));
    return utc.toISOString().slice(0, 10);
  };

  // SVG Chart Geometry (generous top margin for milestone marker labels)
  const width = 940;
  const height = 428;
  const padLeft = 58;
  const padRight = 56;
  const padTop = 52;
  const padBottom = 46;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const maxY = Math.max(10, Math.ceil(totalPoints / 5) * 5);
  const xForIndex = (idx: number) =>
    series.length > 1 ? padLeft + (idx / (series.length - 1)) * chartW : padLeft;
  const yForValue = (val: number) =>
    padTop + chartH - (Math.max(0, val) / maxY) * chartH;

  const idealPath = series
    .map(
      (pt, i) =>
        `${i === 0 ? 'M' : 'L'} ${xForIndex(i).toFixed(1)} ${yForValue(pt.idealRemaining).toFixed(1)}`
    )
    .join(' ');

  const actualPoints = series
    .map((pt, i) => ({ pt, i }))
    .filter((item) => item.pt.actualRemaining !== null);

  const actualPath = actualPoints
    .map(
      ({ pt, i }, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${xForIndex(i).toFixed(1)} ${yForValue(pt.actualRemaining!).toFixed(1)}`
    )
    .join(' ');

  const actualAreaPath =
    actualPoints.length > 0
      ? `${actualPath} L ${xForIndex(actualPoints[actualPoints.length - 1].i).toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${xForIndex(actualPoints[0].i).toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`
      : '';

  const targetPoints = series
    .map((pt, i) => ({ pt, i }))
    .filter((item) => item.pt.targetTrajectory !== null);

  const targetPath =
    targetPoints.length > 1
      ? targetPoints
          .map(
            ({ pt, i }, idx) =>
              `${idx === 0 ? 'M' : 'L'} ${xForIndex(i).toFixed(1)} ${yForValue(pt.targetTrajectory!).toFixed(1)}`
          )
          .join(' ')
      : '';

  const forecastPoints = series
    .map((pt, i) => ({ pt, i }))
    .filter((item) => item.pt.projectedRemaining !== null);

  const forecastPath =
    forecastPoints.length > 1
      ? forecastPoints
          .map(
            ({ pt, i }, idx) =>
              `${idx === 0 ? 'M' : 'L'} ${xForIndex(i).toFixed(1)} ${yForValue(pt.projectedRemaining!).toFixed(1)}`
          )
          .join(' ')
      : '';

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) =>
    Math.round(maxY * ratio)
  );

  // Horizontal target scope threshold guide lines (50% & 25% of committed scope)
  const targetThresholdLines =
    totalPoints > 0
      ? [
          { label: '50% left', value: Number((totalPoints * 0.5).toFixed(1)) },
          { label: '25% left', value: Number((totalPoints * 0.25).toFixed(1)) },
        ]
      : [];

  const currentPoint =
    series.find((s) => s.day === project.sprint.currentDay) ??
    series[series.length - 1];
  const variance =
    currentPoint && currentPoint.actualRemaining !== null
      ? Number(
          (currentPoint.actualRemaining - currentPoint.idealRemaining).toFixed(1)
        )
      : 0;

  const activeHoverPoint =
    hoveredDay !== null ? series.find((s) => s.day === hoveredDay) : null;
  const activeHoverMilestone =
    hoveredDay !== null ? milestones.find((m) => m.day === hoveredDay) : null;

  const forecastStatusText =
    remainingPoints === 0
      ? 'Sprint complete'
      : projectedEndRemaining === 0 && projectedFinishDay !== null
        ? `On track (est. Day ${Math.min(projectedFinishDay, project.sprint.durationDays)})`
        : projectedFinishDay !== null
          ? `${projectedEndRemaining} pts over target (est. Day ${projectedFinishDay})`
          : 'No completed velocity yet';

  return (
    <div className="h-full overflow-y-auto bg-slate-50/70">
      <div className="max-w-6xl mx-auto px-6 py-6 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              {project.sprint.title} — Burndown Chart
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                {project.sprint.startDate} to {project.sprint.endDate}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">
                {project.githubUsername}/{project.repoName}
              </span>
              <span aria-hidden="true">·</span>
              <span>Task 9 (2 pts)</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!screenshotMode && (
              <>
                <div
                  className="inline-flex items-center bg-slate-200/70 p-0.5 rounded-md"
                  role="group"
                  aria-label="Burndown export format"
                >
                  <button
                    type="button"
                    onClick={() => setExportFormat('png')}
                    className={`px-2 py-1 text-xs font-mono rounded transition-colors ${
                      exportFormat === 'png'
                        ? 'bg-white text-slate-900 shadow-xs font-medium'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    .png
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportFormat('jpeg')}
                    className={`px-2 py-1 text-xs font-mono rounded transition-colors ${
                      exportFormat === 'jpeg'
                        ? 'bg-white text-slate-900 shadow-xs font-medium'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    .jpeg
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onExportBurndown(exportFormat)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Save{' '}
                  <span className="font-mono">
                    09-burndown-chart.{exportFormat}
                  </span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onToggleScreenshotMode}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              {screenshotMode ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  Exit Clean View
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  Clean View
                </>
              )}
            </button>
          </div>
        </div>

        {/* Single-Level Metric Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          <div className="p-4">
            <p className="text-xs text-slate-500">Total Sprint Scope</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {totalPoints} <span className="text-xs font-normal text-slate-500">pts</span>
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">Completed (Done)</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
              {completedPoints} <span className="text-xs font-normal text-slate-500">pts</span>
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">Remaining Work</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-blue-700 tabular-nums">
              {remainingPoints} <span className="text-xs font-normal text-slate-500">pts</span>
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">
              Pace vs. Ideal (Day {project.sprint.currentDay})
            </p>
            <p
              className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                variance <= 2 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {variance > 0 ? `+${variance}` : variance}{' '}
              <span className="text-xs font-normal text-slate-500">pts</span>
            </p>
          </div>
        </div>

        {/* Main Interactive SVG Burndown Chart */}
        <section className="bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            {/* Legend */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              <span className="inline-flex items-center gap-2 text-slate-800 font-medium">
                <span className="w-5 h-0.5 bg-blue-700 inline-block" />
                Actual Remaining
              </span>
              <span className="inline-flex items-center gap-2 text-slate-500">
                <span className="w-5 h-0 border-t-2 border-dashed border-slate-400 inline-block" />
                Ideal Guideline
              </span>
              {showTargetTrajectory && (
                <span className="inline-flex items-center gap-2 text-emerald-800 font-medium">
                  <span className="w-5 h-0 border-t-2 border-dotted border-emerald-600 inline-block" />
                  Target Trajectory
                </span>
              )}
              {showForecast && (
                <span className="inline-flex items-center gap-2 text-amber-800 font-medium">
                  <span className="w-5 h-0 border-t-2 border-dashed border-amber-600 inline-block" />
                  Forecast Pace
                </span>
              )}
              {showMilestones && (
                <span className="inline-flex items-center gap-2 text-slate-700 font-medium">
                  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                    <polygon points="5,0 10,5 5,10 0,5" fill="#0F172A" />
                  </svg>
                  Milestone
                </span>
              )}
            </div>

            {/* Interactive Controls */}
            {!screenshotMode && (
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div
                  className="inline-flex items-center bg-slate-100 p-0.5 rounded-md"
                  role="group"
                  aria-label="Chart guide overlays"
                >
                  <button
                    type="button"
                    onClick={() => setShowTargetTrajectory((v) => !v)}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                      showTargetTrajectory
                        ? 'bg-white text-emerald-800 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Target Line
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowForecast((v) => !v)}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                      showForecast
                        ? 'bg-white text-amber-800 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Forecast
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMilestones((v) => !v)}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                      showMilestones
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Milestones
                  </button>
                </div>

                <div className="flex items-center gap-2 text-slate-600">
                  <label htmlFor="current-day-slider" className="whitespace-nowrap">
                    Day:
                  </label>
                  <input
                    id="current-day-slider"
                    type="range"
                    min={1}
                    max={project.sprint.durationDays}
                    value={project.sprint.currentDay}
                    onChange={(e) => onUpdateCurrentDay(Number(e.target.value))}
                    className="w-24 accent-blue-700"
                  />
                  <span className="font-mono font-semibold text-slate-900 tabular-nums w-12">
                    Day {project.sprint.currentDay}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="relative w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-auto min-w-[700px]"
              role="img"
              aria-label={`Sprint burndown chart with milestones and target trajectories for ${project.sprint.title}`}
            >
              <defs>
                <linearGradient id="burndownArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Horizontal Grid Lines & Y-Axis Labels */}
              {yTicks.map((val) => {
                const y = yForValue(val);
                return (
                  <g key={val}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={width - padRight}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 12}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-500 font-mono text-[11px]"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Target Scope Threshold Guide Lines (50% & 25% remaining) */}
              {showTargetTrajectory &&
                targetThresholdLines.map((line) => {
                  const y = yForValue(line.value);
                  return (
                    <g key={line.label}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={width - padRight}
                        y2={y}
                        stroke="#059669"
                        strokeOpacity="0.28"
                        strokeWidth="1"
                        strokeDasharray="2 4"
                      />
                      <text
                        x={width - padRight + 6}
                        y={y + 3.5}
                        textAnchor="start"
                        className="fill-emerald-700 font-mono text-[9.5px] font-medium"
                      >
                        {line.label}
                      </text>
                    </g>
                  );
                })}

              {/* Y-Axis Title */}
              <text
                x={16}
                y={padTop + chartH / 2}
                transform={`rotate(-90 16 ${padTop + chartH / 2})`}
                textAnchor="middle"
                className="fill-slate-500 text-[11px] font-medium"
              >
                Remaining Story Points
              </text>

              {/* Milestone Vertical Guide Lines & Top Diamond Markers */}
              {showMilestones &&
                milestones.map((ms) => {
                  const idx = series.findIndex((s) => s.day === ms.day);
                  if (idx < 0) return null;
                  const x = xForIndex(idx);
                  const markerColor =
                    ms.status === 'reached'
                      ? '#047857'
                      : ms.status === 'current'
                        ? '#1D4ED8'
                        : '#475569';
                  const idealY = yForValue(ms.targetRemaining);
                  const textAnchor =
                    idx === 0
                      ? 'start'
                      : idx === series.length - 1
                        ? 'end'
                        : 'middle';
                  const labelX =
                    idx === 0 ? x - 2 : idx === series.length - 1 ? x + 2 : x;

                  return (
                    <g key={ms.id}>
                      <line
                        x1={x}
                        y1={padTop - 10}
                        x2={x}
                        y2={padTop + chartH}
                        stroke={markerColor}
                        strokeOpacity={ms.status === 'upcoming' ? 0.25 : 0.35}
                        strokeWidth="1"
                        strokeDasharray="3 3"
                      />
                      {/* Top milestone badge label */}
                      <text
                        x={labelX}
                        y={padTop - 26}
                        textAnchor={textAnchor}
                        className="font-sans text-[10px] font-semibold"
                        fill={markerColor}
                      >
                        {ms.shortLabel}
                      </text>
                      <text
                        x={labelX}
                        y={padTop - 15}
                        textAnchor={textAnchor}
                        className="font-mono text-[9px] fill-slate-500"
                      >
                        D{ms.day} · {ms.targetRemaining}p
                      </text>
                      {/* Diamond marker on ideal guideline */}
                      <polygon
                        points={`${x},${idealY - 5.5} ${x + 5.5},${idealY} ${x},${idealY + 5.5} ${x - 5.5},${idealY}`}
                        fill={markerColor}
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                      {/* Anchor dot at top of milestone line */}
                      <polygon
                        points={`${x},${padTop - 12} ${x + 3.5},${padTop - 8.5} ${x},${padTop - 5} ${x - 3.5},${padTop - 8.5}`}
                        fill={markerColor}
                      />
                    </g>
                  );
                })}

              {/* X-Axis Labels & Current Day Marker */}
              {series.map((pt, i) => {
                const x = xForIndex(i);
                const isToday = pt.day === project.sprint.currentDay;
                return (
                  <g key={pt.day}>
                    {isToday && (
                      <line
                        x1={x}
                        y1={padTop}
                        x2={x}
                        y2={padTop + chartH}
                        stroke="#1D4ED8"
                        strokeOpacity="0.45"
                        strokeWidth="1.25"
                        strokeDasharray="4 3"
                      />
                    )}
                    <text
                      x={x}
                      y={height - 16}
                      textAnchor="middle"
                      className={`font-mono text-[11px] ${
                        isToday
                          ? 'fill-slate-900 font-semibold'
                          : 'fill-slate-500'
                      }`}
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}

              {/* Area Fill */}
              {actualAreaPath && (
                <path d={actualAreaPath} fill="url(#burndownArea)" />
              )}

              {/* Ideal Guideline */}
              <path
                d={idealPath}
                fill="none"
                stroke="#94A3B8"
                strokeWidth="2"
                strokeDasharray="6 5"
              />

              {/* Target Recovery Trajectory (Current Day -> Day N at 0 pts) */}
              {showTargetTrajectory && targetPath && (
                <path
                  d={targetPath}
                  fill="none"
                  stroke="#059669"
                  strokeWidth="2.25"
                  strokeDasharray="2 4"
                  strokeLinecap="round"
                />
              )}

              {/* Velocity-Based Forecast Trajectory */}
              {showForecast && forecastPath && (
                <>
                  <path
                    d={forecastPath}
                    fill="none"
                    stroke="#D97706"
                    strokeWidth="2.25"
                    strokeDasharray="6 4"
                    strokeLinecap="round"
                  />
                  {forecastPoints.length > 0 && (
                    <g>
                      {(() => {
                        const last = forecastPoints[forecastPoints.length - 1];
                        const lx = xForIndex(last.i);
                        const ly = yForValue(last.pt.projectedRemaining!);
                        return (
                          <>
                            <circle
                              cx={lx}
                              cy={ly}
                              r={4}
                              fill="#FEF3C7"
                              stroke="#D97706"
                              strokeWidth="2"
                            />
                            <text
                              x={lx}
                              y={Math.max(padTop + 12, ly - 10)}
                              textAnchor="end"
                              className="fill-amber-800 font-mono text-[10.5px] font-semibold"
                            >
                              Est. {last.pt.projectedRemaining} pts
                            </text>
                          </>
                        );
                      })()}
                    </g>
                  )}
                </>
              )}

              {/* Actual Remaining Curve */}
              {actualPath && (
                <path
                  d={actualPath}
                  fill="none"
                  stroke="#1D4ED8"
                  strokeWidth="2.75"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}

              {/* Data Points & Interactive Hit Targets */}
              {series.map((pt, i) => {
                const x = xForIndex(i);
                const yActual =
                  pt.actualRemaining !== null
                    ? yForValue(pt.actualRemaining)
                    : null;
                const isHovered = hoveredDay === pt.day;
                return (
                  <g
                    key={pt.day}
                    onMouseEnter={() => setHoveredDay(pt.day)}
                    onMouseLeave={() => setHoveredDay(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={x - chartW / (series.length * 2)}
                      y={padTop - 28}
                      width={chartW / series.length}
                      height={chartH + 28}
                      fill="transparent"
                    />
                    {isHovered && (
                      <line
                        x1={x}
                        y1={padTop}
                        x2={x}
                        y2={padTop + chartH}
                        stroke="#94A3B8"
                        strokeOpacity="0.45"
                        strokeWidth="1"
                      />
                    )}
                    {yActual !== null && (
                      <>
                        <circle
                          cx={x}
                          cy={yActual}
                          r={isHovered ? 6 : 4.5}
                          fill="#FFFFFF"
                          stroke="#1D4ED8"
                          strokeWidth="2.5"
                        />
                        <text
                          x={x}
                          y={yActual - 11}
                          textAnchor="middle"
                          className="fill-slate-800 font-mono text-[11px] font-semibold"
                        >
                          {pt.actualRemaining}
                        </text>
                      </>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Hover Summary Strip */}
            <div className="mt-2 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 tabular-nums">
              {activeHoverPoint ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-semibold text-slate-900">
                    {activeHoverPoint.label}
                  </span>
                  {activeHoverMilestone && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-800">
                        Milestone: {activeHoverMilestone.label}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>
                    Ideal:{' '}
                    <strong className="font-mono text-slate-900">
                      {activeHoverPoint.idealRemaining} pts
                    </strong>
                  </span>
                  {activeHoverPoint.actualRemaining !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        Actual:{' '}
                        <strong className="font-mono text-blue-700">
                          {activeHoverPoint.actualRemaining} pts
                        </strong>
                      </span>
                    </>
                  )}
                  {showTargetTrajectory &&
                    activeHoverPoint.targetTrajectory !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          Target:{' '}
                          <strong className="font-mono text-emerald-700">
                            {activeHoverPoint.targetTrajectory} pts
                          </strong>
                        </span>
                      </>
                    )}
                  {showForecast &&
                    activeHoverPoint.projectedRemaining !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          Forecast:{' '}
                          <strong className="font-mono text-amber-700">
                            {activeHoverPoint.projectedRemaining} pts
                          </strong>
                        </span>
                      </>
                    )}
                  {activeHoverPoint.completedOnDay > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-700 font-medium">
                        Burned {activeHoverPoint.completedOnDay} pts
                      </span>
                    </>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>
                    Avg velocity:{' '}
                    <strong className="font-mono text-slate-900">
                      {avgDailyVelocity} pts/day
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Required target pace:{' '}
                    <strong className="font-mono text-emerald-700">
                      {requiredDailyRate} pts/day
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      projectedEndRemaining === 0 && remainingPoints >= 0
                        ? 'text-emerald-700 font-medium'
                        : 'text-amber-700 font-medium'
                    }
                  >
                    Forecast: {forecastStatusText}
                  </span>
                </div>
              )}
              <span className="font-mono text-slate-500">
                {doneStories.length} stories in Done
              </span>
            </div>
          </div>

          {/* Compact Sprint Milestones Timeline Strip */}
          {showMilestones && (
            <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              {milestones.map((ms) => (
                <div key={ms.id} className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 truncate">
                      {ms.label}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                      Day {ms.day}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] tabular-nums">
                    <span className="font-mono text-slate-700">
                      Target {ms.targetRemaining} pts
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span
                      className={
                        ms.status === 'reached'
                          ? 'text-emerald-700 font-medium'
                          : ms.status === 'current'
                            ? 'text-blue-700 font-medium'
                            : 'text-slate-500'
                      }
                    >
                      {ms.status === 'reached'
                        ? 'Passed'
                        : ms.status === 'current'
                          ? 'Today'
                          : 'Upcoming'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">{ms.description}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Detailed Milestone Target Breakdown Table */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Milestone Target Breakdown
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Granular checkpoints tracking target scope, actual burn, variance, and forecasted remaining work
              </p>
            </div>
            {!screenshotMode && (
              <div
                className="inline-flex items-center bg-slate-100 p-0.5 rounded-md text-xs"
                role="group"
                aria-label="Milestone table granularity"
              >
                <button
                  type="button"
                  onClick={() => setMilestoneTableMode('milestones')}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                    milestoneTableMode === 'milestones'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Key Milestones ({milestones.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMilestoneTableMode('daily')}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                    milestoneTableMode === 'daily'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  All Sprint Days ({series.length})
                </button>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            {milestoneTableMode === 'milestones' || screenshotMode ? (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                    <th className="py-2.5 px-6">Milestone</th>
                    <th className="py-2.5 px-3 w-32">Day / Date</th>
                    <th className="py-2.5 px-3 text-right w-28">Target Left</th>
                    <th className="py-2.5 px-3 text-right w-32">Target Done</th>
                    <th className="py-2.5 px-3 text-right w-36">
                      Actual / Forecast
                    </th>
                    <th className="py-2.5 px-3 text-right w-28">Variance</th>
                    <th className="py-2.5 px-3 text-right w-24">Done Stories</th>
                    <th className="py-2.5 px-6 text-right w-24">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {milestones.map((ms) => {
                    const pt = series.find((s) => s.day === ms.day);
                    const targetDonePts = Number(
                      Math.max(0, totalPoints - ms.targetRemaining).toFixed(1)
                    );
                    const targetDonePct =
                      totalPoints > 0
                        ? Math.round((targetDonePts / totalPoints) * 100)
                        : 0;
                    const isFuture = ms.day > project.sprint.currentDay;
                    const comparisonVal = isFuture
                      ? pt?.projectedRemaining ?? null
                      : pt?.actualRemaining ?? null;
                    const varianceVal =
                      comparisonVal !== null
                        ? Number((comparisonVal - ms.targetRemaining).toFixed(1))
                        : null;
                    const storiesDoneByDay = isFuture
                      ? null
                      : doneStories.filter(
                          (s) =>
                            (s.completedDay ?? project.sprint.currentDay) <=
                            ms.day
                        ).length;
                    const markerColor =
                      ms.status === 'reached'
                        ? '#047857'
                        : ms.status === 'current'
                          ? '#1D4ED8'
                          : '#64748B';
                    const isHighlighted = hoveredDay === ms.day;

                    return (
                      <tr
                        key={ms.id}
                        onMouseEnter={() => setHoveredDay(ms.day)}
                        onMouseLeave={() => setHoveredDay(null)}
                        className={`transition-colors ${
                          isHighlighted
                            ? 'bg-slate-100/80'
                            : ms.status === 'current'
                              ? 'bg-blue-50/40'
                              : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <td className="py-3 px-6">
                          <div className="flex items-start gap-2.5">
                            <svg
                              width="10"
                              height="10"
                              viewBox="0 0 10 10"
                              aria-hidden="true"
                              className="mt-1 shrink-0"
                            >
                              <polygon
                                points="5,0 10,5 5,10 0,5"
                                fill={markerColor}
                              />
                            </svg>
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900">
                                {ms.label}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {ms.description}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap">
                          <div className="text-slate-900 font-medium">
                            Day {ms.day}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {dateForSprintDay(ms.day)}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-800 tabular-nums whitespace-nowrap">
                          {ms.targetRemaining} pts
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <span className="text-slate-800">
                            {targetDonePts} pts
                          </span>
                          <span className="block text-[10.5px] text-slate-500">
                            {targetDonePct}% of scope
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {comparisonVal !== null ? (
                            <>
                              <span
                                className={
                                  isFuture
                                    ? 'text-amber-700 font-semibold'
                                    : 'text-blue-700 font-semibold'
                                }
                              >
                                {isFuture
                                  ? `~${comparisonVal} pts`
                                  : `${comparisonVal} pts`}
                              </span>
                              <span className="block text-[10.5px] text-slate-500 font-sans">
                                {isFuture ? 'Velocity forecast' : 'Actual remaining'}
                              </span>
                            </>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono font-medium tabular-nums whitespace-nowrap ${
                            varianceVal === null
                              ? 'text-slate-400'
                              : varianceVal <= 0
                                ? 'text-emerald-700'
                                : varianceVal <= 2
                                  ? 'text-slate-700'
                                  : 'text-amber-700'
                          }`}
                        >
                          {varianceVal === null
                            ? '—'
                            : varianceVal === 0
                              ? 'On target'
                              : `${varianceVal > 0 ? '+' : ''}${varianceVal} pts`}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          {storiesDoneByDay !== null ? storiesDoneByDay : '—'}
                        </td>
                        <td
                          className={`py-3 px-6 text-right font-medium whitespace-nowrap ${
                            ms.status === 'reached'
                              ? 'text-emerald-700'
                              : ms.status === 'current'
                                ? 'text-blue-700'
                                : 'text-slate-500'
                          }`}
                        >
                          {ms.status === 'reached'
                            ? 'Passed'
                            : ms.status === 'current'
                              ? 'Today'
                              : 'Upcoming'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                    <th className="py-2.5 px-6 w-40">Day / Date</th>
                    <th className="py-2.5 px-3 text-right w-28">Ideal Left</th>
                    <th className="py-2.5 px-3 text-right w-28">Actual Left</th>
                    <th className="py-2.5 px-3 text-right w-28">Burned</th>
                    <th className="py-2.5 px-3 text-right w-28">Target Line</th>
                    <th className="py-2.5 px-3 text-right w-28">Forecast</th>
                    <th className="py-2.5 px-6 text-right w-32">Variance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {series.map((pt) => {
                    const isToday = pt.day === project.sprint.currentDay;
                    const isFuture = pt.day > project.sprint.currentDay;
                    const ms = milestones.find((m) => m.day === pt.day);
                    const refVal = isFuture
                      ? pt.projectedRemaining
                      : pt.actualRemaining;
                    const varianceVal =
                      refVal !== null
                        ? Number((refVal - pt.idealRemaining).toFixed(1))
                        : null;
                    const isHighlighted = hoveredDay === pt.day;

                    return (
                      <tr
                        key={pt.day}
                        onMouseEnter={() => setHoveredDay(pt.day)}
                        onMouseLeave={() => setHoveredDay(null)}
                        className={`transition-colors ${
                          isHighlighted
                            ? 'bg-slate-100/80'
                            : isToday
                              ? 'bg-blue-50/40'
                              : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <td className="py-2.5 px-6 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-mono font-medium ${
                                isToday ? 'text-blue-700' : 'text-slate-900'
                              }`}
                            >
                              {pt.label}
                            </span>
                            <span className="font-mono text-[11px] text-slate-400">
                              {dateForSprintDay(pt.day)}
                            </span>
                          </div>
                          {ms && (
                            <div className="text-[10.5px] font-medium text-slate-500 mt-0.5">
                              {ms.label}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          {pt.idealRemaining} pts
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {pt.actualRemaining !== null ? (
                            <span className="font-semibold text-blue-700">
                              {pt.actualRemaining} pts
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {pt.completedOnDay > 0 ? (
                            <span className="text-emerald-700 font-medium">
                              -{pt.completedOnDay} pts
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {pt.targetTrajectory !== null ? (
                            <span className="text-emerald-700">
                              {pt.targetTrajectory} pts
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {pt.projectedRemaining !== null ? (
                            <span className="text-amber-700">
                              ~{pt.projectedRemaining} pts
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td
                          className={`py-2.5 px-6 text-right font-mono font-medium tabular-nums whitespace-nowrap ${
                            varianceVal === null
                              ? 'text-slate-400'
                              : varianceVal <= 0
                                ? 'text-emerald-700'
                                : varianceVal <= 2
                                  ? 'text-slate-700'
                                  : 'text-amber-700'
                          }`}
                        >
                          {varianceVal === null
                            ? '—'
                            : varianceVal === 0
                              ? 'On ideal'
                              : `${varianceVal > 0 ? '+' : ''}${varianceVal} pts`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Team Velocity & Historical Sprint Comparison Widget */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Team Velocity &amp; Sprint Comparison
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Compare past completed sprints against the active sprint pace and forecast
              </p>
            </div>
            {!screenshotMode && (
              <button
                type="button"
                onClick={onAddHistoricalSprint}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Log Past Sprint
              </button>
            )}
          </div>

          {/* Velocity KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-slate-200 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="p-4">
              <p className="text-xs text-slate-500">Historical Avg Velocity</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {velocity.historicalCount > 0 ? velocity.avgHistoricalVelocity : '—'}{' '}
                {velocity.historicalCount > 0 && (
                  <span className="text-xs font-normal text-slate-500">pts</span>
                )}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                {velocity.historicalCount}{' '}
                {velocity.historicalCount === 1 ? 'past sprint' : 'past sprints'} ·{' '}
                {velocity.avgDailyHistoricalRate.toFixed(2)} pts/day
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-slate-500">Avg Predictability</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {velocity.historicalCount > 0 ? `${velocity.avgPredictabilityPct}%` : '—'}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Completed vs. committed scope
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-slate-500">Current Burn Rate</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-blue-700 tabular-nums">
                {velocity.currentDailyRate.toFixed(2)}{' '}
                <span className="text-xs font-normal text-slate-500">pts/day</span>
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                Day {project.sprint.currentDay} of {project.sprint.durationDays} ·{' '}
                {completedPoints} pts done
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-slate-500">Projected vs. Team Avg</p>
              <p
                className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                  velocity.historicalCount === 0
                    ? 'text-slate-900'
                    : velocity.velocityDeltaPts >= 0
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                }`}
              >
                {velocity.projectedCurrentSprintTotal}{' '}
                <span className="text-xs font-normal text-slate-500">pts</span>
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                {velocity.historicalCount > 0
                  ? `${velocity.velocityDeltaPts >= 0 ? '+' : ''}${velocity.velocityDeltaPts} pts (${velocity.velocityDeltaPct >= 0 ? '+' : ''}${velocity.velocityDeltaPct}%)`
                  : 'Add past sprints to benchmark'}
              </p>
            </div>
          </div>

          {/* Velocity Grouped Bar Chart */}
          <div className="px-6 pt-5 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3 text-xs">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <span className="inline-flex items-center gap-2 text-slate-600">
                  <span className="w-3 h-3 rounded-xs bg-slate-300 inline-block" />
                  Committed
                </span>
                <span className="inline-flex items-center gap-2 text-slate-800 font-medium">
                  <span className="w-3 h-3 rounded-xs bg-slate-900 inline-block" />
                  Past Completed
                </span>
                <span className="inline-flex items-center gap-2 text-blue-800 font-medium">
                  <span className="w-3 h-3 rounded-xs bg-blue-700 inline-block" />
                  Current Completed
                </span>
                <span className="inline-flex items-center gap-2 text-amber-800 font-medium">
                  <span className="w-3 h-3 rounded-xs bg-amber-100 border border-dashed border-amber-600 inline-block" />
                  Projected Total
                </span>
                {velocity.historicalCount > 0 && (
                  <span className="inline-flex items-center gap-2 text-slate-600">
                    <span className="w-5 h-0 border-t-2 border-dashed border-slate-500 inline-block" />
                    Avg Velocity
                  </span>
                )}
              </div>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                Req. pace to hit 100%: {requiredDailyRate} pts/day
              </span>
            </div>

            <div className="relative w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${velW} ${velH}`}
                className="w-full h-auto min-w-[660px]"
                role="img"
                aria-label="Team velocity comparison chart across past sprints and the current sprint"
              >
                {/* Horizontal gridlines & Y ticks */}
                {velYTicks.map((val) => {
                  const y = velYFor(val);
                  return (
                    <g key={val}>
                      <line
                        x1={velPadL}
                        y1={y}
                        x2={velW - velPadR}
                        y2={y}
                        stroke="#E2E8F0"
                        strokeWidth="1"
                      />
                      <text
                        x={velPadL - 10}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-500 font-mono text-[10.5px]"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {/* Y-axis title */}
                <text
                  x={14}
                  y={velPadT + velChartH / 2}
                  transform={`rotate(-90 14 ${velPadT + velChartH / 2})`}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10.5px] font-medium"
                >
                  Story Points
                </text>

                {/* Grouped Bars */}
                {velocity.bars.map((bar, idx) => {
                  const count = velocity.bars.length;
                  const slotW = velChartW / count;
                  const centerX = velPadL + slotW * idx + slotW / 2;
                  const barW = Math.min(34, Math.max(16, slotW * 0.28));
                  const gap = 6;
                  const committedX = centerX - barW - gap / 2;
                  const completedX = centerX + gap / 2;
                  const baseY = velPadT + velChartH;
                  const committedY = velYFor(bar.committedPoints);
                  const completedY = velYFor(bar.completedPoints);
                  const committedH = Math.max(0, baseY - committedY);
                  const completedH = Math.max(0, baseY - completedY);
                  const isHovered = hoveredSprintId === bar.id;
                  const hasProjectedCap =
                    bar.isCurrent &&
                    bar.projectedPoints !== null &&
                    bar.projectedPoints > bar.completedPoints;
                  const projY = hasProjectedCap
                    ? velYFor(bar.projectedPoints!)
                    : completedY;
                  const projH = hasProjectedCap
                    ? Math.max(0, completedY - projY)
                    : 0;

                  return (
                    <g
                      key={bar.id}
                      onMouseEnter={() => setHoveredSprintId(bar.id)}
                      onMouseLeave={() => setHoveredSprintId(null)}
                      className="cursor-pointer"
                    >
                      {/* Hover column band */}
                      <rect
                        x={velPadL + slotW * idx + 4}
                        y={velPadT - 6}
                        width={Math.max(10, slotW - 8)}
                        height={velChartH + 10}
                        rx={6}
                        fill={
                          isHovered
                            ? '#F1F5F9'
                            : bar.isCurrent
                              ? '#EFF6FF'
                              : 'transparent'
                        }
                        fillOpacity={isHovered ? 0.9 : 0.45}
                      />

                      {/* Committed Bar */}
                      <rect
                        x={committedX}
                        y={committedY}
                        width={barW}
                        height={committedH}
                        rx={3}
                        fill="#CBD5E1"
                      />
                      <text
                        x={committedX + barW / 2}
                        y={Math.max(velPadT - 10, committedY - 5)}
                        textAnchor="middle"
                        className="fill-slate-500 font-mono text-[10px]"
                      >
                        {bar.committedPoints}
                      </text>

                      {/* Projected Total extension for current sprint */}
                      {hasProjectedCap && (
                        <rect
                          x={completedX}
                          y={projY}
                          width={barW}
                          height={projH}
                          rx={3}
                          fill="#FEF3C7"
                          stroke="#D97706"
                          strokeWidth="1.5"
                          strokeDasharray="4 2"
                        />
                      )}

                      {/* Completed Bar */}
                      <rect
                        x={completedX}
                        y={completedY}
                        width={barW}
                        height={completedH}
                        rx={3}
                        fill={bar.isCurrent ? '#1D4ED8' : '#0F172A'}
                      />

                      {/* Value Label above completed / projected bar */}
                      <text
                        x={completedX + barW / 2}
                        y={Math.max(
                          velPadT - 10,
                          (hasProjectedCap ? projY : completedY) - 5
                        )}
                        textAnchor="middle"
                        className={`font-mono text-[10px] font-semibold ${
                          bar.isCurrent ? 'fill-amber-800' : 'fill-slate-800'
                        }`}
                      >
                        {hasProjectedCap
                          ? `~${bar.projectedPoints}`
                          : bar.completedPoints}
                      </text>

                      {/* X-Axis Labels */}
                      <text
                        x={centerX}
                        y={velH - 22}
                        textAnchor="middle"
                        className={`text-[11px] ${
                          bar.isCurrent
                            ? 'fill-blue-700 font-semibold'
                            : 'fill-slate-700 font-medium'
                        }`}
                      >
                        {bar.shortLabel}
                      </text>
                      <text
                        x={centerX}
                        y={velH - 8}
                        textAnchor="middle"
                        className="fill-slate-500 font-mono text-[9.5px]"
                      >
                        {bar.isCurrent
                          ? `Now (${bar.completedPoints}p)`
                          : `${bar.predictabilityPct}% hit`}
                      </text>
                    </g>
                  );
                })}

                {/* Historical Average Velocity Reference Line */}
                {velocity.historicalCount > 0 && (
                  <g>
                    <line
                      x1={velPadL}
                      y1={velYFor(velocity.avgHistoricalVelocity)}
                      x2={velW - velPadR}
                      y2={velYFor(velocity.avgHistoricalVelocity)}
                      stroke="#475569"
                      strokeWidth="1.75"
                      strokeDasharray="6 4"
                    />
                    <text
                      x={velW - velPadR + 8}
                      y={velYFor(velocity.avgHistoricalVelocity) + 3.5}
                      textAnchor="start"
                      className="fill-slate-700 font-mono text-[10px] font-semibold"
                    >
                      Avg {velocity.avgHistoricalVelocity}
                    </text>
                  </g>
                )}
              </svg>

              {/* Hover Detail / Default Summary */}
              <div className="mt-2 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 tabular-nums">
                {activeVelocityBar ? (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-semibold text-slate-900">
                      {activeVelocityBar.label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Committed:{' '}
                      <strong className="font-mono text-slate-900">
                        {activeVelocityBar.committedPoints} pts
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Completed:{' '}
                      <strong
                        className={`font-mono ${
                          activeVelocityBar.isCurrent
                            ? 'text-blue-700'
                            : 'text-slate-900'
                        }`}
                      >
                        {activeVelocityBar.completedPoints} pts
                      </strong>
                    </span>
                    {activeVelocityBar.projectedPoints !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          Projected Finish:{' '}
                          <strong className="font-mono text-amber-700">
                            {activeVelocityBar.projectedPoints} pts
                          </strong>
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>
                      Rate:{' '}
                      <strong className="font-mono text-slate-900">
                        {activeVelocityBar.dailyRate.toFixed(2)} pts/day
                      </strong>
                    </span>
                  </div>
                ) : (
                  <span>
                    Hover a sprint bar to inspect committed scope, completed velocity,
                    and daily burn rate.
                  </span>
                )}
                <span className="font-mono text-slate-500">
                  {velocity.historicalCount > 0
                    ? `Benchmark: ${velocity.avgHistoricalVelocity} pts / sprint`
                    : 'No historical baseline'}
                </span>
              </div>
            </div>
          </div>

          {/* Inline-Editable Past Sprints Table */}
          <div className="border-t border-slate-200">
            <div className="px-6 py-3 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-800">
                Historical Sprint Baseline
              </h3>
              {!screenshotMode && (
                <span className="text-[11px] text-slate-500">
                  Edit values to recalculate average velocity and forecast instantly
                </span>
              )}
            </div>

            {pastSprints.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 space-y-2.5">
                <p>No past sprints logged for velocity benchmarking yet.</p>
                {!screenshotMode && (
                  <button
                    type="button"
                    onClick={onAddHistoricalSprint}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Log Past Sprint
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/40 text-[11px] font-medium text-slate-500">
                      <th className="py-2.5 px-6">Sprint</th>
                      <th className="py-2.5 px-3 text-right w-28">Committed</th>
                      <th className="py-2.5 px-3 text-right w-28">Completed</th>
                      <th className="py-2.5 px-3 text-right w-24">Days</th>
                      <th className="py-2.5 px-3 text-right w-24">Pts/Day</th>
                      <th className="py-2.5 px-4 text-right w-28">Predictability</th>
                      {!screenshotMode && (
                        <th className="py-2.5 px-4 text-right w-14">
                          <span className="sr-only">Actions</span>
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {pastSprints.map((sprint) => {
                      const safeDays = Math.max(1, sprint.durationDays);
                      const daily = (
                        Math.max(0, sprint.completedPoints) / safeDays
                      ).toFixed(2);
                      const pred =
                        sprint.committedPoints > 0
                          ? Math.round(
                              (Math.max(0, sprint.completedPoints) /
                                sprint.committedPoints) *
                                100
                            )
                          : 0;

                      return (
                        <tr key={sprint.id} className="hover:bg-slate-50/60">
                          <td className="py-2 px-6">
                            {screenshotMode ? (
                              <span className="font-medium text-slate-900">
                                {sprint.title}
                              </span>
                            ) : (
                              <input
                                type="text"
                                value={sprint.title}
                                onChange={(e) =>
                                  onUpdateHistoricalSprint(sprint.id, {
                                    title: e.target.value,
                                  })
                                }
                                aria-label={`Title for ${sprint.title}`}
                                className="w-full min-w-[200px] px-2 py-1 text-xs font-medium text-slate-900 bg-transparent border border-transparent hover:border-slate-300 focus:bg-white focus:border-blue-600 focus:outline-none rounded"
                              />
                            )}
                          </td>
                          <td className="py-2 px-3 text-right">
                            {screenshotMode ? (
                              <span className="font-mono text-slate-700 tabular-nums">
                                {sprint.committedPoints} pts
                              </span>
                            ) : (
                              <input
                                type="number"
                                min={0}
                                max={500}
                                value={sprint.committedPoints}
                                onChange={(e) =>
                                  onUpdateHistoricalSprint(sprint.id, {
                                    committedPoints: Math.max(
                                      0,
                                      Number(e.target.value) || 0
                                    ),
                                  })
                                }
                                aria-label={`Committed points for ${sprint.title}`}
                                className="w-20 px-2 py-1 text-right font-mono text-xs text-slate-800 bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600 tabular-nums"
                              />
                            )}
                          </td>
                          <td className="py-2 px-3 text-right">
                            {screenshotMode ? (
                              <span className="font-mono text-slate-900 font-semibold tabular-nums">
                                {sprint.completedPoints} pts
                              </span>
                            ) : (
                              <input
                                type="number"
                                min={0}
                                max={500}
                                value={sprint.completedPoints}
                                onChange={(e) =>
                                  onUpdateHistoricalSprint(sprint.id, {
                                    completedPoints: Math.max(
                                      0,
                                      Number(e.target.value) || 0
                                    ),
                                  })
                                }
                                aria-label={`Completed points for ${sprint.title}`}
                                className="w-20 px-2 py-1 text-right font-mono text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600 tabular-nums"
                              />
                            )}
                          </td>
                          <td className="py-2 px-3 text-right">
                            {screenshotMode ? (
                              <span className="font-mono text-slate-700 tabular-nums">
                                {safeDays}d
                              </span>
                            ) : (
                              <input
                                type="number"
                                min={1}
                                max={60}
                                value={sprint.durationDays}
                                onChange={(e) =>
                                  onUpdateHistoricalSprint(sprint.id, {
                                    durationDays: Math.max(
                                      1,
                                      Number(e.target.value) || 1
                                    ),
                                  })
                                }
                                aria-label={`Duration days for ${sprint.title}`}
                                className="w-16 px-2 py-1 text-right font-mono text-xs text-slate-800 bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600 tabular-nums"
                              />
                            )}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-slate-700 tabular-nums">
                            {daily}
                          </td>
                          <td
                            className={`py-2 px-4 text-right font-mono font-medium tabular-nums ${
                              pred >= 85
                                ? 'text-emerald-700'
                                : pred >= 70
                                  ? 'text-slate-700'
                                  : 'text-amber-700'
                            }`}
                          >
                            {pred}%
                          </td>
                          {!screenshotMode && (
                            <td className="py-2 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => onDeleteHistoricalSprint(sprint.id)}
                                aria-label={`Remove ${sprint.title}`}
                                title="Remove past sprint"
                                className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                    {/* Active Sprint Comparison Row */}
                    <tr className="bg-blue-50/40 font-medium">
                      <td className="py-2.5 px-6 text-blue-900">
                        {project.sprint.title} (Current · Day {project.sprint.currentDay})
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-800 tabular-nums">
                        {totalPoints} pts
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-blue-700 font-semibold tabular-nums">
                        {completedPoints} pts
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-700 tabular-nums">
                        {project.sprint.durationDays}d
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-blue-700 tabular-nums">
                        {velocity.currentDailyRate.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-blue-800 tabular-nums">
                        {totalPoints > 0
                          ? `${Math.round((completedPoints / totalPoints) * 100)}%`
                          : '0%'}
                      </td>
                      {!screenshotMode && <td className="py-2.5 px-4" />}
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* Completed Stories Timeline Table (Hidden in Clean Screenshot Mode) */}
        {!screenshotMode && (
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Completed Stories Driving Burndown
              </h2>
              <span className="text-xs text-slate-500">
                Adjust completion days to model your sprint velocity
              </span>
            </div>
            {doneStories.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Move estimated stories into the <strong>Done</strong> column on
                the Kanban board to record burndown progress.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-5 w-16">ID</th>
                      <th className="py-2.5 px-4">User Story</th>
                      <th className="py-2.5 px-4 text-right w-28">Estimate</th>
                      <th className="py-2.5 px-5 text-right w-44">
                        Completed Day
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {doneStories.map((story) => (
                      <tr key={story.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-5 font-mono text-xs text-slate-500 tabular-nums">
                          #{story.number}
                        </td>
                        <td className="py-2.5 px-4 text-xs font-medium text-slate-900">
                          {story.title}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {story.estimate ?? 0} pts
                        </td>
                        <td className="py-2.5 px-5 text-right">
                          <select
                            value={
                              story.completedDay ?? project.sprint.currentDay
                            }
                            onChange={(e) =>
                              onUpdateStoryCompletedDay(
                                story.id,
                                Number(e.target.value)
                              )
                            }
                            aria-label={`Completed day for story #${story.number}`}
                            className="px-2.5 py-1 text-xs font-mono bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                          >
                            {Array.from(
                              { length: project.sprint.currentDay },
                              (_, idx) => idx + 1
                            ).map((d) => (
                              <option key={d} value={d}>
                                Day {d}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};
