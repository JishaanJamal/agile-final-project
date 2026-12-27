import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Layers,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  DEFAULT_HISTORICAL_SPRINTS,
  DEFAULT_WIP_LIMITS,
  KANBAN_COLUMNS,
} from '../data/defaultProject';
import {
  ColumnId,
  HistoricalSprint,
  ProjectState,
  UserStory,
  WorkspaceView,
} from '../types/agile';
import { computeTeamVelocity } from '../utils/rubricAudit';
import { getIssueKey, IssueTypeIcon, PriorityIcon } from './IssueMetaIcons';
import { MonteCarloForecastWidget } from './MonteCarloForecastWidget';
import { SprintCapacityCalculator } from './SprintCapacityCalculator';
import { SprintHealthInsights } from './SprintHealthInsights';
import { SprintVelocityChart } from './SprintVelocityChart';
import { TestCoverageWidget } from './TestCoverageWidget';

interface SprintAnalyticsViewProps {
  project: ProjectState;
  onNavigateView?: (view: WorkspaceView) => void;
  onSelectStory?: (story: UserStory) => void;
  onAddHistoricalSprint?: () => void;
  onUpdateHistoricalSprint?: (
    sprintId: string,
    updates: Partial<Omit<HistoricalSprint, 'id'>>
  ) => void;
  onDeleteHistoricalSprint?: (sprintId: string) => void;
  onUpdateCurrentDay?: (day: number) => void;
  screenshotMode?: boolean;
  onToggleScreenshotMode?: () => void;
}

type AnalyticsTab = 'overview' | 'forecast' | 'velocity' | 'capacity' | 'quality' | 'cfd' | 'flow';
type CfdUnit = 'points' | 'issues';

interface CfdStageMeta {
  id: ColumnId;
  label: string;
  fill: string;
  swatch: string;
}

const CFD_STAGES: CfdStageMeta[] = [
  { id: 'done', label: 'Done', fill: '#10B981', swatch: 'bg-emerald-500' },
  { id: 'review-qa', label: 'Review / QA', fill: '#8B5CF6', swatch: 'bg-violet-500' },
  { id: 'in-progress', label: 'In Progress', fill: '#2563EB', swatch: 'bg-blue-600' },
  { id: 'sprint-backlog', label: 'Sprint Backlog', fill: '#38BDF8', swatch: 'bg-sky-400' },
  { id: 'product-backlog', label: 'Product Backlog', fill: '#CBD5E1', swatch: 'bg-slate-300' },
];

export const SprintAnalyticsView: React.FC<SprintAnalyticsViewProps> = ({
  project,
  onNavigateView,
  onSelectStory,
  onAddHistoricalSprint,
  onUpdateHistoricalSprint,
  onDeleteHistoricalSprint,
  onUpdateCurrentDay,
  screenshotMode = false,
  onToggleScreenshotMode,
}) => {
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('overview');
  const [cfdUnit, setCfdUnit] = useState<CfdUnit>('points');
  const [showForecast, setShowForecast] = useState(true);
  const [hiddenStages, setHiddenStages] = useState<Record<ColumnId, boolean>>({
    done: false,
    'review-qa': false,
    'in-progress': false,
    'sprint-backlog': false,
    'product-backlog': false,
  });
  const [hoveredVelIdx, setHoveredVelIdx] = useState<number | null>(null);
  const [hoveredCfdIdx, setHoveredCfdIdx] = useState<number | null>(null);

  const durationDays = Math.max(2, project.sprint.durationDays);
  const actualCurrentDay = Math.min(durationDays, Math.max(1, project.sprint.currentDay));
  const [simDay, setSimDay] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const currentDay = simDay ?? actualCurrentDay;

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setSimDay((prev) => {
        const base = prev ?? 1;
        if (base >= durationDays) {
          setIsPlaying(false);
          return durationDays;
        }
        return base + 1;
      });
    }, 650);
    return () => window.clearInterval(timer);
  }, [isPlaying, durationDays]);

  const wipLimits = project.wipLimits ?? DEFAULT_WIP_LIMITS;
  const historicalSprints = project.historicalSprints ?? DEFAULT_HISTORICAL_SPRINTS;

  const sprintMetrics = useMemo(() => {
    const sprintStories = project.stories.filter(
      (s) => s.sprint === project.sprint.title
    );
    const scope = sprintStories.length > 0 ? sprintStories : project.stories;
    const committedPts = scope.reduce((sum, s) => sum + (s.estimate ?? 0), 0);
    const completedPts = scope
      .filter((s) => s.column === 'done')
      .reduce((sum, s) => sum + (s.estimate ?? 0), 0);
    const remainingPts = Math.max(0, committedPts - completedPts);
    const doneCount = scope.filter((s) => s.column === 'done').length;
    const completionPct =
      committedPts > 0 ? Math.round((completedPts / committedPts) * 100) : 0;
    const activeWipStories = project.stories.filter(
      (s) => s.column === 'in-progress' || s.column === 'review-qa'
    );
    const flaggedCount = project.stories.filter((s) => s.flagged).length;

    return {
      scope,
      committedPts,
      completedPts,
      remainingPts,
      doneCount,
      completionPct,
      activeWipCount: activeWipStories.length,
      flaggedCount,
    };
  }, [project.stories, project.sprint.title]);

  const velocity = useMemo(
    () =>
      computeTeamVelocity(
        project,
        sprintMetrics.committedPts,
        sprintMetrics.completedPts,
        currentDay
      ),
    [project, sprintMetrics.committedPts, sprintMetrics.completedPts, currentDay]
  );

  // Rolling 3-sprint average series for trend line
  const velocityChart = useMemo(() => {
    const bars = velocity.bars;
    const maxVal = Math.max(
      10,
      ...bars.map((b) =>
        Math.max(b.committedPoints, b.completedPoints, b.projectedPoints ?? 0)
      ),
      velocity.avgHistoricalVelocity
    );
    const niceMax = Math.ceil(maxVal / 5) * 5 + 5;

    const w = 680;
    const h = 230;
    const padL = 42;
    const padR = 18;
    const padT = 18;
    const padB = 38;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const slotW = bars.length > 0 ? plotW / bars.length : plotW;
    const barW = Math.min(26, Math.max(12, slotW * 0.28));

    const yFor = (val: number) => padT + plotH - (val / niceMax) * plotH;
    const cxFor = (idx: number) => padL + slotW * idx + slotW / 2;

    const trendPoints = bars.map((b, idx) => {
      const windowSlice = bars.slice(Math.max(0, idx - 2), idx + 1);
      const avg =
        windowSlice.reduce(
          (sum, item) =>
            sum +
            (item.isCurrent && item.projectedPoints !== null
              ? item.projectedPoints
              : item.completedPoints),
          0
        ) / windowSlice.length;
      return { x: cxFor(idx), y: yFor(avg), avg: Number(avg.toFixed(1)) };
    });

    const trendPath =
      trendPoints.length > 1
        ? `M ${trendPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ')}`
        : '';

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(niceMax * t));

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
      niceMax,
      yFor,
      cxFor,
      trendPoints,
      trendPath,
      yTicks,
      bars,
    };
  }, [velocity]);

  // Cumulative Flow Diagram across sprint days (with optional forecast days)
  const cfdData = useMemo(() => {
    const valOf = (s: UserStory) => (cfdUnit === 'points' ? s.estimate ?? 0 : 1);
    const totalVal = Math.max(
      1,
      project.stories.reduce((sum, s) => sum + valOf(s), 0)
    );
    const maxDay = showForecast ? durationDays : currentDay;

    const stageTargets: Record<ColumnId, number> = {
      done: project.stories
        .filter((s) => s.column === 'done')
        .reduce((sum, s) => sum + valOf(s), 0),
      'review-qa': project.stories
        .filter((s) => s.column === 'review-qa')
        .reduce((sum, s) => sum + valOf(s), 0),
      'in-progress': project.stories
        .filter((s) => s.column === 'in-progress')
        .reduce((sum, s) => sum + valOf(s), 0),
      'sprint-backlog': project.stories
        .filter((s) => s.column === 'sprint-backlog')
        .reduce((sum, s) => sum + valOf(s), 0),
      'product-backlog': project.stories
        .filter((s) => s.column === 'product-backlog')
        .reduce((sum, s) => sum + valOf(s), 0),
    };

    const dailyRate = Math.max(
      0.5,
      stageTargets.done / Math.max(1, currentDay)
    );

    const points = Array.from({ length: maxDay }, (_, idx) => {
      const day = idx + 1;
      const isForecast = day > currentDay;

      if (!isForecast) {
        const done = project.stories
          .filter(
            (s) => s.column === 'done' && (s.completedDay ?? currentDay) <= day
          )
          .reduce((sum, s) => sum + valOf(s), 0);

        const factor = day / Math.max(1, currentDay);
        const review = Math.round(stageTargets['review-qa'] * factor);
        const inProg = Math.round(
          stageTargets['in-progress'] * Math.min(1, 0.25 + factor * 0.75)
        );
        const sprintBacklog = Math.round(
          stageTargets['sprint-backlog'] * (1 - factor * 0.35) +
            Math.max(0, stageTargets.done - done) * 0.45
        );
        const assignedSoFar = done + review + inProg + sprintBacklog;
        const prodBacklog = Math.max(0, totalVal - assignedSoFar);

        const values: Record<ColumnId, number> = {
          done,
          'review-qa': Math.min(review, Math.max(0, totalVal - done)),
          'in-progress': Math.min(
            inProg,
            Math.max(0, totalVal - done - review)
          ),
          'sprint-backlog': Math.min(
            sprintBacklog,
            Math.max(0, totalVal - done - review - inProg)
          ),
          'product-backlog': prodBacklog,
        };

        return { day, isForecast: false, values };
      }

      // Forecast days smoothly drain Sprint Backlog / In Progress into Done
      const extraDays = day - currentDay;
      const projectedDone = Math.min(
        totalVal,
        Math.round(stageTargets.done + dailyRate * extraDays)
      );
      const remaining = Math.max(0, totalVal - projectedDone);
      const review = Math.min(remaining, Math.round(stageTargets['review-qa'] * Math.max(0.2, 1 - extraDays / Math.max(1, durationDays - currentDay + 1))));
      const inProg = Math.min(
        Math.max(0, remaining - review),
        Math.round(stageTargets['in-progress'] * Math.max(0.2, 1 - extraDays / Math.max(1, durationDays - currentDay + 2)))
      );
      const prodBacklog = Math.min(
        Math.max(0, remaining - review - inProg),
        stageTargets['product-backlog']
      );
      const sprintBacklog = Math.max(0, remaining - review - inProg - prodBacklog);

      return {
        day,
        isForecast: true,
        values: {
          done: projectedDone,
          'review-qa': review,
          'in-progress': inProg,
          'sprint-backlog': sprintBacklog,
          'product-backlog': prodBacklog,
        },
      };
    });

    const w = 680;
    const h = 230;
    const padL = 42;
    const padR = 18;
    const padT = 18;
    const padB = 34;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const visibleStages = CFD_STAGES.filter((st) => !hiddenStages[st.id]);
    const maxVisibleTotal = Math.max(
      1,
      ...points.map((p) =>
        visibleStages.reduce((sum, st) => sum + p.values[st.id], 0)
      )
    );
    const niceMax = cfdUnit === 'points' ? Math.ceil(maxVisibleTotal / 5) * 5 : Math.max(5, maxVisibleTotal);

    const xFor = (idx: number) =>
      points.length > 1 ? padL + (idx / (points.length - 1)) * plotW : padL;
    const yFor = (val: number) => padT + plotH - (val / niceMax) * plotH;

    // Build stacked area bands from bottom (Done) to top (Product Backlog)
    const cumulative: number[][] = [];
    const bands = visibleStages.map((stage, sIdx) => {
      const prevTop = sIdx === 0 ? points.map(() => 0) : cumulative[sIdx - 1];
      const nextTop = points.map((p, pIdx) => prevTop[pIdx] + p.values[stage.id]);
      cumulative.push(nextTop);

      const topCoords = nextTop.map(
        (v, i) => `${xFor(i).toFixed(1)},${yFor(v).toFixed(1)}`
      );
      const botCoords = prevTop
        .map((v, i) => `${xFor(i).toFixed(1)},${yFor(v).toFixed(1)}`)
        .reverse();
      return {
        stage,
        path: `M ${topCoords.join(' L ')} L ${botCoords.join(' L ')} Z`,
      };
    });

    const todayX =
      points.length > 1
        ? xFor(Math.min(points.length - 1, currentDay - 1))
        : padL;
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(niceMax * t));

    return {
      w,
      h,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      niceMax,
      points,
      bands,
      xFor,
      yFor,
      todayX,
      yTicks,
    };
  }, [project.stories, cfdUnit, showForecast, currentDay, durationDays, hiddenStages]);

  const wipHealth = useMemo(() => {
    return KANBAN_COLUMNS.map((col) => {
      const count = project.stories.filter((s) => s.column === col.id).length;
      const pts = project.stories
        .filter((s) => s.column === col.id)
        .reduce((sum, s) => sum + (s.estimate ?? 0), 0);
      const limit = wipLimits[col.id] ?? null;
      const over = limit !== null && count > limit;
      return { col, count, pts, limit, over };
    });
  }, [project.stories, wipLimits]);

  const bottleneck = useMemo(() => {
    const overCol = wipHealth.find((w) => w.over);
    if (overCol) {
      return {
        type: 'warning' as const,
        message: `${overCol.col.title} exceeds WIP limit (${overCol.count}/${overCol.limit} items). Consider swarming before pulling new work.`,
      };
    }
    const active = wipHealth.filter(
      (w) => w.col.id === 'in-progress' || w.col.id === 'review-qa'
    );
    const highest = active.sort((a, b) => b.pts - a.pts)[0];
    if (highest && highest.pts > 0) {
      return {
        type: 'info' as const,
        message: `Highest active flow load is in ${highest.col.title} (${highest.count} items · ${highest.pts} pts). Flow is within WIP limits.`,
      };
    }
    return {
      type: 'ok' as const,
      message: 'All workflow stages are balanced with zero WIP bottlenecks.',
    };
  }, [wipHealth]);

  const toggleStage = (id: ColumnId) => {
    setHiddenStages((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderVelocityCard = (expanded = false) => {
    const hoveredBar =
      hoveredVelIdx !== null ? velocityChart.bars[hoveredVelIdx] : null;
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-blue-700" />
              Velocity Trends
            </h2>
            <p className="text-[11px] text-slate-500">
              Committed vs. completed points across {velocity.bars.length} sprints
              with 3-sprint rolling average.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[10.5px] font-medium text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-300" /> Committed
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-blue-700" /> Completed
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" /> Current
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-0.5 bg-amber-500 inline-block" /> Rolling Avg
            </span>
          </div>
        </div>

        <div className="relative overflow-x-auto">
          <svg
            viewBox={`0 0 ${velocityChart.w} ${velocityChart.h}`}
            className={`w-full min-w-[460px] ${expanded ? 'max-h-[340px]' : 'max-h-[250px]'} h-auto`}
            role="img"
            aria-label="Sprint velocity trends bar chart"
          >
            {/* Horizontal grid lines */}
            {velocityChart.yTicks.map((tick) => {
              const y = velocityChart.yFor(tick);
              return (
                <g key={tick}>
                  <line
                    x1={velocityChart.padL}
                    x2={velocityChart.w - velocityChart.padR}
                    y1={y}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray={tick === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={velocityChart.padL - 8}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="10"
                    fill="#64748B"
                    fontFamily="monospace"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {/* Historical average reference line */}
            {velocity.avgHistoricalVelocity > 0 && (
              <g>
                <line
                  x1={velocityChart.padL}
                  x2={velocityChart.w - velocityChart.padR}
                  y1={velocityChart.yFor(velocity.avgHistoricalVelocity)}
                  y2={velocityChart.yFor(velocity.avgHistoricalVelocity)}
                  stroke="#0F172A"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                  opacity="0.45"
                />
                <text
                  x={velocityChart.w - velocityChart.padR - 2}
                  y={velocityChart.yFor(velocity.avgHistoricalVelocity) - 4}
                  textAnchor="end"
                  fontSize="9.5"
                  fontWeight="600"
                  fill="#334155"
                  fontFamily="monospace"
                >
                  Avg {velocity.avgHistoricalVelocity} pts
                </text>
              </g>
            )}

            {/* Sprint bars */}
            {velocityChart.bars.map((bar, idx) => {
              const cx = velocityChart.cxFor(idx);
              const baseLine = velocityChart.yFor(0);
              const cY = velocityChart.yFor(bar.committedPoints);
              const dY = velocityChart.yFor(bar.completedPoints);
              const pY =
                bar.projectedPoints !== null
                  ? velocityChart.yFor(bar.projectedPoints)
                  : null;
              const isHovered = hoveredVelIdx === idx;

              return (
                <g
                  key={bar.id}
                  onMouseEnter={() => setHoveredVelIdx(idx)}
                  onMouseLeave={() => setHoveredVelIdx(null)}
                  className="cursor-pointer"
                >
                  {isHovered && (
                    <rect
                      x={cx - velocityChart.barW * 1.45}
                      y={velocityChart.padT}
                      width={velocityChart.barW * 2.9}
                      height={velocityChart.plotH}
                      rx="4"
                      fill="#EFF6FF"
                    />
                  )}
                  {/* Committed bar */}
                  <rect
                    x={cx - velocityChart.barW - 1.5}
                    y={cY}
                    width={velocityChart.barW}
                    height={Math.max(0, baseLine - cY)}
                    rx="3"
                    fill="#CBD5E1"
                  />
                  {/* Projected ghost bar on current sprint */}
                  {bar.isCurrent && pY !== null && bar.projectedPoints! > bar.completedPoints && (
                    <rect
                      x={cx + 1.5}
                      y={pY}
                      width={velocityChart.barW}
                      height={Math.max(0, baseLine - pY)}
                      rx="3"
                      fill="#ECFDF5"
                      stroke="#10B981"
                      strokeWidth="1.2"
                      strokeDasharray="3 2"
                    />
                  )}
                  {/* Completed bar */}
                  <rect
                    x={cx + 1.5}
                    y={dY}
                    width={velocityChart.barW}
                    height={Math.max(0, baseLine - dY)}
                    rx="3"
                    fill={bar.isCurrent ? '#10B981' : '#1D4ED8'}
                  />
                  {/* Completed label */}
                  <text
                    x={cx + 1.5 + velocityChart.barW / 2}
                    y={dY - 4}
                    textAnchor="middle"
                    fontSize="9"
                    fontWeight="600"
                    fill={bar.isCurrent ? '#047857' : '#1E3A8A'}
                    fontFamily="monospace"
                  >
                    {bar.completedPoints}
                  </text>
                  {/* X-axis sprint label */}
                  <text
                    x={cx}
                    y={velocityChart.h - 14}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight={bar.isCurrent ? '700' : '500'}
                    fill={bar.isCurrent ? '#0F172A' : '#64748B'}
                  >
                    {bar.shortLabel}
                  </text>
                </g>
              );
            })}

            {/* Rolling 3-sprint trend line */}
            {velocityChart.trendPath && (
              <path
                d={velocityChart.trendPath}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {velocityChart.trendPoints.map((pt, idx) => (
              <circle
                key={idx}
                cx={pt.x}
                cy={pt.y}
                r="3.2"
                fill="#FFFFFF"
                stroke="#F59E0B"
                strokeWidth="2"
              />
            ))}
          </svg>
        </div>

        {/* Live hover summary strip (prevents overlapping SVG tooltips) */}
        <div className="min-h-[28px] px-3 py-1 rounded-md bg-slate-50 border border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 tabular-nums">
          {hoveredBar ? (
            <>
              <span className="font-semibold text-slate-900">
                {hoveredBar.label}
                {hoveredBar.isCurrent ? ' (Active)' : ''}
              </span>
              <span className="font-mono">
                Committed: <strong>{hoveredBar.committedPoints}</strong> pts ·
                Completed: <strong>{hoveredBar.completedPoints}</strong> pts ·
                Rate: <strong>{hoveredBar.dailyRate}</strong>/day ·
                Predictability: <strong>{hoveredBar.predictabilityPct}%</strong>
                {hoveredBar.projectedPoints !== null
                  ? ` · Forecast: ${hoveredBar.projectedPoints} pts`
                  : ''}
              </span>
            </>
          ) : (
            <span>
              Hover any sprint bar to inspect committed vs. completed velocity,
              daily burn rate, and predictability.
            </span>
          )}
        </div>
      </section>
    );
  };

  const renderCfdCard = (expanded = false) => {
    const hoveredPoint =
      hoveredCfdIdx !== null ? cfdData.points[hoveredCfdIdx] : null;
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-violet-600" />
              Cumulative Flow Diagram (CFD)
            </h2>
            <p className="text-[11px] text-slate-500">
              Stacked workflow distribution across {cfdUnit === 'points' ? 'story points' : 'issue count'} from Day 1 to Day{' '}
              {showForecast ? durationDays : currentDay}.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
              {(['points', 'issues'] as CfdUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setCfdUnit(u)}
                  className={`px-2 py-0.5 rounded font-medium capitalize transition-colors ${
                    cfdUnit === u
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowForecast((v) => !v)}
              className={`px-2 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                showForecast
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Forecast
            </button>
          </div>
        </div>

        {/* Clickable stage filter legend */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {CFD_STAGES.slice()
            .reverse()
            .map((stage) => {
              const hidden = hiddenStages[stage.id];
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => toggleStage(stage.id)}
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border transition-colors ${
                    hidden
                      ? 'bg-slate-50 text-slate-400 border-slate-200 line-through'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-xs ${stage.swatch} ${
                      hidden ? 'opacity-30' : ''
                    }`}
                  />
                  {stage.label}
                </button>
              );
            })}
        </div>

        <div className="relative overflow-x-auto">
          <svg
            viewBox={`0 0 ${cfdData.w} ${cfdData.h}`}
            className={`w-full min-w-[460px] ${expanded ? 'max-h-[340px]' : 'max-h-[250px]'} h-auto`}
            role="img"
            aria-label="Cumulative flow diagram stacked area chart"
          >
            {/* Grid ticks */}
            {cfdData.yTicks.map((tick) => {
              const y = cfdData.yFor(tick);
              return (
                <g key={tick}>
                  <line
                    x1={cfdData.padL}
                    x2={cfdData.w - cfdData.padR}
                    y1={y}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray={tick === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={cfdData.padL - 8}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="10"
                    fill="#64748B"
                    fontFamily="monospace"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {/* Stacked Area Bands */}
            {cfdData.bands.map((b) => (
              <path
                key={b.stage.id}
                d={b.path}
                fill={b.stage.fill}
                opacity="0.86"
              />
            ))}

            {/* Forecast shade overlay */}
            {showForecast && currentDay < durationDays && (
              <rect
                x={cfdData.todayX}
                y={cfdData.padT}
                width={Math.max(0, cfdData.w - cfdData.padR - cfdData.todayX)}
                height={cfdData.plotH}
                fill="#FFFFFF"
                opacity="0.3"
                pointerEvents="none"
              />
            )}

            {/* Today vertical marker */}
            <line
              x1={cfdData.todayX}
              x2={cfdData.todayX}
              y1={cfdData.padT}
              y2={cfdData.padT + cfdData.plotH}
              stroke="#0F172A"
              strokeWidth="1.4"
              strokeDasharray="4 3"
            />
            <text
              x={cfdData.todayX}
              y={cfdData.padT - 5}
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="700"
              fill="#0F172A"
              fontFamily="monospace"
            >
              Day {currentDay}
            </text>

            {/* Interactive vertical hit zones */}
            {cfdData.points.map((p, idx) => {
              const x = cfdData.xFor(idx);
              const sliceW =
                cfdData.points.length > 1
                  ? cfdData.plotW / (cfdData.points.length - 1)
                  : cfdData.plotW;
              return (
                <g
                  key={p.day}
                  onMouseEnter={() => setHoveredCfdIdx(idx)}
                  onMouseLeave={() => setHoveredCfdIdx(null)}
                  className="cursor-crosshair"
                >
                  <rect
                    x={x - sliceW / 2}
                    y={cfdData.padT}
                    width={sliceW}
                    height={cfdData.plotH}
                    fill="transparent"
                  />
                  {hoveredCfdIdx === idx && (
                    <line
                      x1={x}
                      x2={x}
                      y1={cfdData.padT}
                      y2={cfdData.padT + cfdData.plotH}
                      stroke="#0F172A"
                      strokeWidth="1"
                      opacity="0.6"
                    />
                  )}
                  {(idx === 0 ||
                    idx === cfdData.points.length - 1 ||
                    idx % Math.max(1, Math.floor(cfdData.points.length / 7)) === 0) && (
                    <text
                      x={x}
                      y={cfdData.h - 12}
                      textAnchor="middle"
                      fontSize="10"
                      fill={p.isForecast ? '#94A3B8' : '#64748B'}
                      fontFamily="monospace"
                    >
                      D{p.day}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Live hover breakdown */}
        <div className="min-h-[28px] px-3 py-1 rounded-md bg-slate-50 border border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 tabular-nums">
          {hoveredPoint ? (
            <>
              <span className="font-semibold text-slate-900">
                Day {hoveredPoint.day}
                {hoveredPoint.isForecast ? ' (Forecast)' : ' (Actual)'}
              </span>
              <span className="font-mono flex flex-wrap gap-x-2.5">
                {CFD_STAGES.filter((st) => !hiddenStages[st.id]).map((st) => (
                  <span key={st.id}>
                    {st.label.split(' ')[0]}:{' '}
                    <strong>{hoveredPoint.values[st.id]}</strong>
                  </span>
                ))}
              </span>
            </>
          ) : (
            <span>
              Hover any day on the chart to inspect stage counts; click legend
              pills to isolate specific columns.
            </span>
          )}
        </div>
      </section>
    );
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50/60">
      <div className="max-w-[1440px] mx-auto px-4 py-3 space-y-3">
        {/* Compact Header + Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <h1 className="text-base font-semibold tracking-tight text-slate-900 flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-blue-700" />
              Sprint Analytics
            </h1>
            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 font-mono text-[11px] font-semibold">
              {project.sprint.title} · Day {currentDay}/{durationDays}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-xs">
              {(
                [
                  { id: 'overview', label: 'Overview' },
                  { id: 'forecast', label: 'Monte Carlo' },
                  { id: 'velocity', label: 'Velocity Trends' },
                  { id: 'capacity', label: 'Capacity' },
                  { id: 'quality', label: 'Quality & Tests' },
                  { id: 'cfd', label: 'Cumulative Flow' },
                  { id: 'flow', label: 'Cycle & WIP' },
                ] as { id: AnalyticsTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-2.5 py-1 rounded font-medium whitespace-nowrap transition-colors ${
                    activeTab === tab.id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            {onNavigateView && (
              <button
                type="button"
                onClick={() => onNavigateView('burndown')}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                <TrendingDown className="w-3.5 h-3.5" />
                Burndown
              </button>
            )}
            {onToggleScreenshotMode && (
              <button
                type="button"
                onClick={onToggleScreenshotMode}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                {screenshotMode ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" /> Exit
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" /> Clean View
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500 flex items-center justify-between">
              <span>Avg Velocity</span>
              <span
                className={`inline-flex items-center gap-0.5 font-mono text-[10.5px] font-semibold ${
                  velocity.velocityDeltaPts >= 0
                    ? 'text-emerald-700'
                    : 'text-amber-700'
                }`}
              >
                {velocity.velocityDeltaPts >= 0 ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                {velocity.velocityDeltaPts >= 0 ? '+' : ''}
                {velocity.velocityDeltaPts} pts
              </span>
            </div>
            <div className="mt-0.5 font-mono text-xl font-bold text-slate-900 tabular-nums">
              {velocity.avgHistoricalVelocity}{' '}
              <span className="text-xs font-normal text-slate-500">pts / sprint</span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">
              Predictability Ratio
            </div>
            <div className="mt-0.5 font-mono text-xl font-bold text-blue-700 tabular-nums">
              {velocity.avgPredictabilityPct}%{' '}
              <span className="text-xs font-normal text-slate-500">
                ({velocity.historicalCount} sprints)
              </span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">
              Daily Throughput
            </div>
            <div className="mt-0.5 font-mono text-xl font-bold text-emerald-700 tabular-nums">
              {velocity.currentDailyRate}{' '}
              <span className="text-xs font-normal text-slate-500">
                pts/day (avg {velocity.avgDailyHistoricalRate})
              </span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500 flex items-center justify-between">
              <span>Active WIP / Scope</span>
              {sprintMetrics.flaggedCount > 0 && (
                <span className="text-[10.5px] font-semibold text-rose-600">
                  {sprintMetrics.flaggedCount} flagged
                </span>
              )}
            </div>
            <div className="mt-0.5 font-mono text-xl font-bold text-slate-900 tabular-nums">
              {sprintMetrics.activeWipCount}{' '}
              <span className="text-xs font-normal text-slate-500">
                in flight · {sprintMetrics.completionPct}% done
              </span>
            </div>
          </div>
        </div>

        {/* Interactive Sprint Day Replay Simulator */}
        {!screenshotMode && (
          <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (isPlaying) {
                    setIsPlaying(false);
                  } else {
                    if (currentDay >= durationDays) setSimDay(1);
                    else if (simDay === null) setSimDay(1);
                    setIsPlaying(true);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-semibold"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-3 h-3" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3" />
                    Replay Sprint
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setSimDay(Math.max(1, currentDay - 1));
                }}
                aria-label="Previous sprint day"
                className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setSimDay(Math.min(durationDays, currentDay + 1));
                }}
                aria-label="Next sprint day"
                className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
              <span className="font-mono text-[11px] font-semibold text-slate-700 whitespace-nowrap">
                Day {currentDay} / {durationDays}
                {simDay !== null && simDay !== actualCurrentDay && (
                  <span className="ml-1.5 text-[10px] font-bold text-amber-700 uppercase">
                    Preview
                  </span>
                )}
              </span>
              <input
                type="range"
                min={1}
                max={durationDays}
                value={currentDay}
                aria-label="Simulate sprint day"
                onChange={(e) => {
                  setIsPlaying(false);
                  setSimDay(Number(e.target.value));
                }}
                className="flex-1 accent-blue-700"
              />
            </div>

            {simDay !== null && (
              <div className="flex items-center gap-1.5 shrink-0">
                {onUpdateCurrentDay && simDay !== actualCurrentDay && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateCurrentDay(simDay);
                      setSimDay(null);
                      setIsPlaying(false);
                    }}
                    className="px-2 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-800 text-[11px] font-semibold hover:bg-emerald-100"
                  >
                    Save Day {simDay}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setSimDay(null);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 text-slate-600 text-[11px] hover:bg-slate-50"
                >
                  <RotateCcw className="w-3 h-3" />
                  Live (Day {actualCurrentDay})
                </button>
              </div>
            )}
          </div>
        )}

        {/* OVERVIEW: Both core charts side-by-side above the fold */}
        {activeTab === 'overview' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              <SprintVelocityChart
                project={project}
                historicalSprints={historicalSprints}
                compact
                defaultIncludeActive={false}
                activeSprint={{
                  title: project.sprint.title,
                  committedPoints: sprintMetrics.committedPts,
                  completedPoints: sprintMetrics.completedPts,
                  projectedPoints:
                    velocity.bars.find((b) => b.isCurrent)?.projectedPoints ??
                    null,
                  durationDays,
                  currentDay,
                }}
                headerAction={
                  <button
                    type="button"
                    onClick={() => setActiveTab('velocity')}
                    className="px-2 py-1 text-[11px] font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    Expand
                  </button>
                }
              />
              {renderCfdCard(false)}
            </div>

            {/* Compact Bottleneck & WIP Health bar */}
            <div
              className={`rounded-lg border px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
                bottleneck.type === 'warning'
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : bottleneck.type === 'info'
                    ? 'bg-blue-50/70 border-blue-200 text-blue-950'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 font-medium">
                {bottleneck.type === 'warning' ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                ) : (
                  <Gauge className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                )}
                {bottleneck.message}
              </span>
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                {wipHealth.map((w) => (
                  <span
                    key={w.col.id}
                    className={`px-2 py-0.5 rounded border ${
                      w.over
                        ? 'bg-rose-100 border-rose-300 text-rose-800 font-bold'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    {w.col.title.split(' ')[0]}: {w.count}
                    {w.limit ? `/${w.limit}` : ''}
                  </span>
                ))}
              </div>
            </div>
            {/* Automated Sprint Health Insights */}
            <SprintHealthInsights
              project={project}
              currentDay={currentDay}
              onNavigateView={onNavigateView}
              compact
            />

            {/* Test Coverage & Automated Pass Rate */}
            <TestCoverageWidget
              project={project}
              currentDay={currentDay}
              onExpand={() => setActiveTab('quality')}
            />

            {/* Predictive Monte Carlo Velocity Forecast */}
            <MonteCarloForecastWidget
              project={project}
              currentDay={currentDay}
              projectedCurrentSprintPts={
                velocity.bars.find((b) => b.isCurrent)?.projectedPoints ??
                Math.round(velocity.currentDailyRate * durationDays)
              }
              onExpand={() => setActiveTab('forecast')}
            />
          </div>
        )}

        {/* MONTE CARLO FORECAST TAB */}
        {activeTab === 'forecast' && (
          <MonteCarloForecastWidget
            project={project}
            currentDay={currentDay}
            projectedCurrentSprintPts={
              velocity.bars.find((b) => b.isCurrent)?.projectedPoints ??
              Math.round(velocity.currentDailyRate * durationDays)
            }
            expanded
          />
        )}

        {/* DEDICATED CAPACITY CALCULATOR TAB */}
        {activeTab === 'capacity' && (
          <SprintCapacityCalculator
            project={project}
            committedSprintPoints={sprintMetrics.committedPts}
            variant="embedded"
            onNavigateView={onNavigateView}
          />
        )}

        {/* QUALITY & TEST COVERAGE TAB */}
        {activeTab === 'quality' && (
          <TestCoverageWidget
            project={project}
            currentDay={currentDay}
            expanded
          />
        )}

        {/* VELOCITY TRENDS TAB */}
        {activeTab === 'velocity' && (
          <div className="space-y-3">
            <SprintVelocityChart
              project={project}
              historicalSprints={historicalSprints}
              defaultIncludeActive={false}
              activeSprint={{
                title: project.sprint.title,
                committedPoints: sprintMetrics.committedPts,
                completedPoints: sprintMetrics.completedPts,
                projectedPoints:
                  velocity.bars.find((b) => b.isCurrent)?.projectedPoints ??
                  null,
                durationDays,
                currentDay,
              }}
            />

            <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-900">
                  Historical Sprint Velocity Data
                </h3>
                {onAddHistoricalSprint && (
                  <button
                    type="button"
                    onClick={onAddHistoricalSprint}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-700 text-white text-xs font-medium hover:bg-blue-800"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Sprint
                  </button>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs min-w-[600px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-2 font-semibold">Sprint</th>
                      <th className="px-4 py-2 font-semibold w-28">Committed</th>
                      <th className="px-4 py-2 font-semibold w-28">Completed</th>
                      <th className="px-4 py-2 font-semibold w-24">Days</th>
                      <th className="px-4 py-2 font-semibold w-28">Predictability</th>
                      {onDeleteHistoricalSprint && (
                        <th className="px-4 py-2 font-semibold w-14 text-right">
                          Action
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {historicalSprints.map((hs) => {
                      const pct =
                        hs.committedPoints > 0
                          ? Math.round((hs.completedPoints / hs.committedPoints) * 100)
                          : 0;
                      return (
                        <tr key={hs.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2">
                            {onUpdateHistoricalSprint ? (
                              <input
                                type="text"
                                value={hs.title}
                                onChange={(e) =>
                                  onUpdateHistoricalSprint(hs.id, {
                                    title: e.target.value,
                                  })
                                }
                                className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                              />
                            ) : (
                              <span className="font-medium text-slate-900">
                                {hs.title}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2 font-mono">
                            {onUpdateHistoricalSprint ? (
                              <input
                                type="number"
                                min={0}
                                value={hs.committedPoints}
                                onChange={(e) =>
                                  onUpdateHistoricalSprint(hs.id, {
                                    committedPoints: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="w-20 px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                              />
                            ) : (
                              hs.committedPoints
                            )}
                          </td>
                          <td className="px-4 py-2 font-mono">
                            {onUpdateHistoricalSprint ? (
                              <input
                                type="number"
                                min={0}
                                value={hs.completedPoints}
                                onChange={(e) =>
                                  onUpdateHistoricalSprint(hs.id, {
                                    completedPoints: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="w-20 px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                              />
                            ) : (
                              hs.completedPoints
                            )}
                          </td>
                          <td className="px-4 py-2 font-mono">
                            {onUpdateHistoricalSprint ? (
                              <input
                                type="number"
                                min={1}
                                value={hs.durationDays}
                                onChange={(e) =>
                                  onUpdateHistoricalSprint(hs.id, {
                                    durationDays: Math.max(1, Number(e.target.value) || 1),
                                  })
                                }
                                className="w-16 px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                              />
                            ) : (
                              hs.durationDays
                            )}
                          </td>
                          <td className="px-4 py-2 font-mono font-semibold text-slate-700">
                            {pct}%
                          </td>
                          {onDeleteHistoricalSprint && (
                            <td className="px-4 py-2 text-right">
                              <button
                                type="button"
                                onClick={() => onDeleteHistoricalSprint(hs.id)}
                                className="p-1 text-slate-400 hover:text-rose-600"
                                aria-label={`Delete ${hs.title}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* CUMULATIVE FLOW TAB */}
        {activeTab === 'cfd' && (
          <div className="space-y-3">
            {renderCfdCard(true)}
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
              {wipHealth.map((w) => (
                <div
                  key={w.col.id}
                  className={`rounded-lg border p-3 bg-white ${
                    w.over ? 'border-rose-300 bg-rose-50/40' : 'border-slate-200'
                  }`}
                >
                  <div className="text-[11px] font-semibold text-slate-600">
                    {w.col.title}
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {w.count}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      items · {w.pts} pts
                    </span>
                  </div>
                  {w.limit !== null && (
                    <div
                      className={`mt-1 text-[10.5px] font-semibold ${
                        w.over ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      WIP Limit: {w.limit} {w.over ? '(Over!)' : '(OK)'}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CYCLE & WIP TAB */}
        {activeTab === 'flow' && (
          <div className="space-y-3">
            <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Stage WIP vs. Limits
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                {wipHealth.map((w) => {
                  const pct =
                    w.limit && w.limit > 0
                      ? Math.min(100, Math.round((w.count / w.limit) * 100))
                      : Math.min(100, w.count * 20);
                  return (
                    <div key={w.col.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">
                          {w.col.title}
                        </span>
                        <span
                          className={`font-mono font-bold ${
                            w.over ? 'text-rose-600' : 'text-slate-600'
                          }`}
                        >
                          {w.count}
                          {w.limit ? `/${w.limit}` : ''}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            w.over ? 'bg-rose-500' : 'bg-blue-600'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {w.pts} pts in column
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-200">
                <h2 className="text-xs font-semibold text-slate-900">
                  Story Flow Ledger ({project.stories.length} items)
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs min-w-[680px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold w-28">Key</th>
                      <th className="px-3 py-2 font-semibold">Summary</th>
                      <th className="px-3 py-2 font-semibold w-32">Stage</th>
                      <th className="px-3 py-2 font-semibold w-24">Priority</th>
                      <th className="px-3 py-2 font-semibold w-20 text-right">
                        Points
                      </th>
                      <th className="px-3 py-2 font-semibold w-28 text-right">
                        Completed Day
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {project.stories.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono text-slate-500 flex items-center gap-1.5">
                          <IssueTypeIcon type={s.issueType} />
                          {getIssueKey(project.repoName, s.number)}
                        </td>
                        <td className="px-3 py-2">
                          {onSelectStory ? (
                            <button
                              type="button"
                              onClick={() => onSelectStory(s)}
                              className="font-medium text-slate-900 hover:text-blue-700 text-left"
                            >
                              {s.title}
                            </button>
                          ) : (
                            <span className="font-medium text-slate-900">
                              {s.title}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {KANBAN_COLUMNS.find((c) => c.id === s.column)?.title}
                        </td>
                        <td className="px-3 py-2">
                          <PriorityIcon priority={s.priority} />
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-semibold text-slate-800">
                          {s.estimate ?? '–'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-600">
                          {s.column === 'done'
                            ? `Day ${s.completedDay ?? currentDay}`
                            : 'Active'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
