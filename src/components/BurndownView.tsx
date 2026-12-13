import React, { useState } from 'react';
import { Calendar, Download, Maximize2, Minimize2 } from 'lucide-react';
import { ExportFormat, ProjectState } from '../types/agile';
import { computeBurndownSeries } from '../utils/rubricAudit';

interface BurndownViewProps {
  project: ProjectState;
  onUpdateStoryCompletedDay: (storyId: string, day: number) => void;
  onUpdateCurrentDay: (day: number) => void;
  onExportBurndown: (format: ExportFormat) => void;
  screenshotMode: boolean;
  onToggleScreenshotMode: () => void;
}

export const BurndownView: React.FC<BurndownViewProps> = ({
  project,
  onUpdateStoryCompletedDay,
  onUpdateCurrentDay,
  onExportBurndown,
  screenshotMode,
  onToggleScreenshotMode,
}) => {
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');

  const { totalPoints, completedPoints, remainingPoints, series } =
    computeBurndownSeries(project);

  const doneStories = project.stories
    .filter((s) => s.column === 'done')
    .sort((a, b) => (a.completedDay ?? 1) - (b.completedDay ?? 1));

  // SVG Chart Geometry
  const width = 920;
  const height = 400;
  const padLeft = 58;
  const padRight = 32;
  const padTop = 28;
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

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) =>
    Math.round(maxY * ratio)
  );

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

        {/* Single-Level Metric Strip (Zero nested card boxes) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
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
            <p className="text-xs text-slate-500">Pace vs. Ideal (Day {project.sprint.currentDay})</p>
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
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-6 text-xs">
              <span className="inline-flex items-center gap-2 text-slate-700 font-medium">
                <span className="w-5 h-0.5 bg-blue-700 inline-block" />
                Actual Remaining Story Points
              </span>
              <span className="inline-flex items-center gap-2 text-slate-500">
                <span className="w-5 h-0 border-t-2 border-dashed border-slate-400 inline-block" />
                Ideal Burndown Guideline
              </span>
            </div>

            {!screenshotMode && (
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <label htmlFor="current-day-slider" className="whitespace-nowrap">
                  Current Sprint Day:
                </label>
                <input
                  id="current-day-slider"
                  type="range"
                  min={1}
                  max={project.sprint.durationDays}
                  value={project.sprint.currentDay}
                  onChange={(e) => onUpdateCurrentDay(Number(e.target.value))}
                  className="w-28 accent-blue-700"
                />
                <span className="font-mono font-semibold text-slate-900 tabular-nums w-12">
                  Day {project.sprint.currentDay}
                </span>
              </div>
            )}
          </div>

          <div className="relative w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-auto min-w-[680px]"
              role="img"
              aria-label={`Sprint burndown chart for ${project.sprint.title}`}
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

              {/* X-Axis Labels */}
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
                        stroke="#94A3B8"
                        strokeWidth="1"
                        strokeDasharray="3 3"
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
                      y={padTop}
                      width={chartW / series.length}
                      height={chartH}
                      fill="transparent"
                    />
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
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold text-slate-900">
                    {activeHoverPoint.label}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Ideal:{' '}
                    <strong className="font-mono text-slate-900">
                      {activeHoverPoint.idealRemaining} pts
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Actual Remaining:{' '}
                    <strong className="font-mono text-blue-700">
                      {activeHoverPoint.actualRemaining !== null
                        ? `${activeHoverPoint.actualRemaining} pts`
                        : 'Future day'}
                    </strong>
                  </span>
                  {activeHoverPoint.completedOnDay > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-700 font-medium">
                        Burned {activeHoverPoint.completedOnDay} pts on this day
                      </span>
                    </>
                  )}
                </div>
              ) : (
                <span>
                  Hover any sprint day on the chart to inspect daily ideal vs.
                  actual remaining points.
                </span>
              )}
              <span className="font-mono text-slate-500">
                {doneStories.length} stories in Done
              </span>
            </div>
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
