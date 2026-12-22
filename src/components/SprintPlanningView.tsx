import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Gauge,
  Kanban,
  Maximize2,
  Minimize2,
  TrendingDown,
  Users,
} from 'lucide-react';
import {
  DEFAULT_WIP_LIMITS,
  KANBAN_COLUMNS,
} from '../data/defaultProject';
import {
  ProjectState,
  SprintPlanStageId,
  WorkspaceView,
} from '../types/agile';
import { computeTeamVelocity } from '../utils/rubricAudit';

interface SprintPlanningViewProps {
  project: ProjectState;
  onUpdateStageNote: (stage: SprintPlanStageId, note: string) => void;
  onToggleCheck: (checkKey: string) => void;
  onNavigateView: (view: WorkspaceView) => void;
  screenshotMode: boolean;
  onToggleScreenshotMode: () => void;
}

interface StageMeta {
  id: SprintPlanStageId;
  label: string;
  subtitle: string;
  color: string;
  softBg: string;
  softBorder: string;
  checklist: { key: string; label: string }[];
}

const STAGES: StageMeta[] = [
  {
    id: 'inputs',
    label: 'Inputs',
    subtitle: 'Product backlog, prior sprint velocity & team capacity',
    color: '#2684FF',
    softBg: 'bg-blue-50/80',
    softBorder: 'border-blue-200',
    checklist: [
      { key: 'inputs-refined', label: 'Product Backlog items prioritized and refined' },
      { key: 'inputs-velocity', label: 'Historical team velocity reviewed for capacity' },
      { key: 'inputs-dates', label: 'Sprint start/end dates and availability confirmed' },
    ],
  },
  {
    id: 'what',
    label: 'The what',
    subtitle: 'Sprint goal & which backlog stories we commit to',
    color: '#00B8D9',
    softBg: 'bg-cyan-50/80',
    softBorder: 'border-cyan-200',
    checklist: [
      { key: 'what-goal', label: 'Clear Sprint Goal agreed by Product Owner & team' },
      { key: 'what-scope', label: 'Committed stories fit within velocity forecast' },
      { key: 'what-estimates', label: 'All committed stories carry Fibonacci estimates' },
    ],
  },
  {
    id: 'how',
    label: 'The how',
    subtitle: 'Technical plan, Gherkin acceptance criteria & WIP limits',
    color: '#36B37E',
    softBg: 'bg-emerald-50/80',
    softBorder: 'border-emerald-200',
    checklist: [
      { key: 'how-gherkin', label: 'Acceptance criteria written in Given/When/Then' },
      { key: 'how-subtasks', label: 'Complex stories broken into actionable subtasks' },
      { key: 'how-wip', label: 'Column WIP limits aligned for steady flow' },
    ],
  },
  {
    id: 'who',
    label: 'The who',
    subtitle: 'Ownership, pairing & balanced workload distribution',
    color: '#6554C0',
    softBg: 'bg-violet-50/80',
    softBorder: 'border-violet-200',
    checklist: [
      { key: 'who-owners', label: 'Every active sprint story has a clear owner' },
      { key: 'who-reviewers', label: 'QA / code review pairing plan established' },
      { key: 'who-blockers', label: 'Dependencies and cross-team handoffs flagged' },
    ],
  },
  {
    id: 'outputs',
    label: 'Outputs',
    subtitle: 'Actionable Sprint Backlog, board ready & burndown live',
    color: '#0747A6',
    softBg: 'bg-indigo-50/80',
    softBorder: 'border-indigo-200',
    checklist: [
      { key: 'outputs-backlog', label: 'Sprint Backlog finalized and linked to sprint' },
      { key: 'outputs-board', label: 'Kanban board columns and WIP caps ready' },
      { key: 'outputs-burndown', label: 'Burndown tracking and milestones verified' },
    ],
  },
];

export const SprintPlanningView: React.FC<SprintPlanningViewProps> = ({
  project,
  onUpdateStageNote,
  onToggleCheck,
  onNavigateView,
  screenshotMode,
  onToggleScreenshotMode,
}) => {
  const [activeStageId, setActiveStageId] = useState<SprintPlanStageId>('what');

  const stageNotes = project.sprintPlanningNotes ?? {};
  const checks = project.sprintPlanningChecks ?? {};
  const wipLimits = project.wipLimits ?? DEFAULT_WIP_LIMITS;

  const activeStage =
    STAGES.find((s) => s.id === activeStageId) ?? STAGES[1];

  const velocity = useMemo(() => {
    const sprintStories = project.stories.filter(
      (s) => s.sprint === project.sprint.title
    );
    const committed = sprintStories.reduce(
      (sum, s) => sum + (s.estimate ?? 0),
      0
    );
    const completed = sprintStories
      .filter((s) => s.column === 'done')
      .reduce((sum, s) => sum + (s.estimate ?? 0), 0);
    return computeTeamVelocity(
      project,
      committed,
      completed,
      project.sprint.currentDay
    );
  }, [project]);

  const stats = useMemo(() => {
    const sprintStories = project.stories.filter(
      (s) => s.sprint === project.sprint.title
    );
    const backlogStories = project.stories.filter(
      (s) => s.column === 'product-backlog'
    );
    const committedPts = sprintStories.reduce(
      (sum, s) => sum + (s.estimate ?? 0),
      0
    );
    const completedPts = sprintStories
      .filter((s) => s.column === 'done')
      .reduce((sum, s) => sum + (s.estimate ?? 0), 0);
    const estimatedCount = sprintStories.filter(
      (s) => (s.estimate ?? 0) > 0
    ).length;
    const gherkinComplete = sprintStories.filter(
      (s) =>
        s.acceptanceCriteria.length > 0 &&
        s.acceptanceCriteria.every((c) => c.given && c.when && c.then)
    ).length;
    const totalSubtasks = sprintStories.reduce(
      (sum, s) => sum + (s.subtaskCount ?? 0),
      0
    );
    const flaggedCount = sprintStories.filter((s) => s.flagged).length;

    const assigneeMap = new Map<string, { count: number; points: number }>();
    sprintStories.forEach((s) => {
      const key = s.assignee || 'Unassigned';
      const curr = assigneeMap.get(key) ?? { count: 0, points: 0 };
      assigneeMap.set(key, {
        count: curr.count + 1,
        points: curr.points + (s.estimate ?? 0),
      });
    });

    const wipSummary = KANBAN_COLUMNS.filter(
      (c) => (wipLimits[c.id] ?? null) !== null
    ).map((col) => {
      const current = project.stories.filter((s) => s.column === col.id).length;
      const limit = wipLimits[col.id] as number;
      return {
        id: col.id,
        title: col.title,
        current,
        limit,
        over: current > limit,
      };
    });

    const capacityPct =
      velocity.avgHistoricalVelocity > 0
        ? Math.min(130, Math.round((committedPts / velocity.avgHistoricalVelocity) * 100))
        : 0;

    return {
      sprintStories,
      backlogStories,
      committedPts,
      completedPts,
      remainingPts: Math.max(0, committedPts - completedPts),
      estimatedCount,
      gherkinComplete,
      totalSubtasks,
      flaggedCount,
      assignees: Array.from(assigneeMap.entries()),
      wipSummary,
      capacityPct,
    };
  }, [project.stories, project.sprint.title, wipLimits, velocity.avgHistoricalVelocity]);

  return (
    <div className="h-full overflow-y-auto bg-white">
      <div className="max-w-6xl mx-auto px-6 py-6 space-y-7">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Sprint Planning
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              {project.sprint.title} · {project.sprint.startDate} to{' '}
              {project.sprint.endDate} · Click any step in the loop to inspect
              live metrics and planning checklists.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!screenshotMode && (
              <button
                type="button"
                onClick={() => onNavigateView('board')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap"
              >
                <Kanban className="w-3.5 h-3.5" />
                Open Kanban Board
              </button>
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

        {/* Iconic Sprint Planning Loop SVG Diagram (Faithful to Reference Image) */}
        <section className="rounded-xl bg-white py-3 flex flex-col items-center">
          <div className="w-full max-w-[820px]">
            <svg
              viewBox="0 0 820 380"
              className="w-full h-auto select-none"
              aria-label="Sprint planning loop diagram showing Inputs, The what, The how, The who, and Outputs"
            >
              <defs>
                <linearGradient id="spBlueGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#3B93FF" />
                  <stop offset="50%" stopColor="#1A73F8" />
                  <stop offset="100%" stopColor="#0052CC" />
                </linearGradient>
              </defs>

              {/* Dashed outer "Sprint planning" box */}
              <rect
                x="212"
                y="22"
                width="396"
                height="332"
                fill="#EDF4FF"
                stroke="#253858"
                strokeWidth="3"
                strokeDasharray="14 10"
              />
              <text
                x="230"
                y="54"
                fill="#172B4D"
                fontSize="20"
                fontWeight="700"
                fontFamily="system-ui, -apple-system, sans-serif"
              >
                Sprint planning
              </text>

              {/* Continuous sweeping loop arrow matching reference silhouette */}
              <path
                d="M 48 292 C 190 302, 340 296, 420 278 C 520 256, 560 198, 540 132 C 522 76, 430 62, 346 98 C 254 136, 232 222, 304 282 C 378 342, 558 326, 738 264"
                fill="none"
                stroke="url(#spBlueGrad)"
                strokeWidth="22"
                strokeLinecap="butt"
              />
              {/* Crisp arrowhead pointing up-right on Outputs */}
              <path
                d="M 702 246 L 748 260 L 728 302"
                fill="none"
                stroke="#0052CC"
                strokeWidth="22"
                strokeLinecap="butt"
                strokeLinejoin="miter"
              />

              {/* Interactive Hit Targets & Labels */}
              {/* 1. Inputs */}
              <g
                className="cursor-pointer"
                onClick={() => setActiveStageId('inputs')}
              >
                <rect x="65" y="232" width="120" height="44" rx="8" fill="transparent" />
                <text
                  x="110"
                  y="272"
                  fill="#1E78FF"
                  fontSize="19"
                  fontWeight={activeStageId === 'inputs' ? '800' : '700'}
                  textAnchor="middle"
                  fontFamily="system-ui, -apple-system, sans-serif"
                  style={{
                    textDecoration: activeStageId === 'inputs' ? 'underline' : 'none',
                  }}
                >
                  Inputs
                </text>
              </g>

              {/* 2. The what (cyan, rotated along upper-left arc) */}
              <g
                className="cursor-pointer"
                onClick={() => setActiveStageId('what')}
              >
                <text
                  x="312"
                  y="108"
                  fill="#00B8D9"
                  fontSize="20"
                  fontWeight={activeStageId === 'what' ? '800' : '700'}
                  textAnchor="middle"
                  transform="rotate(-32 312 108)"
                  fontFamily="system-ui, -apple-system, sans-serif"
                  style={{
                    textDecoration: activeStageId === 'what' ? 'underline' : 'none',
                  }}
                >
                  The what
                </text>
              </g>

              {/* 3. The how (emerald, rotated along upper-right arc) */}
              <g
                className="cursor-pointer"
                onClick={() => setActiveStageId('how')}
              >
                <text
                  x="512"
                  y="88"
                  fill="#36B37E"
                  fontSize="20"
                  fontWeight={activeStageId === 'how' ? '800' : '700'}
                  textAnchor="middle"
                  transform="rotate(26 512 88)"
                  fontFamily="system-ui, -apple-system, sans-serif"
                  style={{
                    textDecoration: activeStageId === 'how' ? 'underline' : 'none',
                  }}
                >
                  The how
                </text>
              </g>

              {/* 4. The who (purple, rotated along inner-bottom curve) */}
              <g
                className="cursor-pointer"
                onClick={() => setActiveStageId('who')}
              >
                <text
                  x="468"
                  y="246"
                  fill="#6554C0"
                  fontSize="20"
                  fontWeight={activeStageId === 'who' ? '800' : '700'}
                  textAnchor="middle"
                  transform="rotate(-34 468 246)"
                  fontFamily="system-ui, -apple-system, sans-serif"
                  style={{
                    textDecoration: activeStageId === 'who' ? 'underline' : 'none',
                  }}
                >
                  The who
                </text>
              </g>

              {/* 5. Outputs */}
              <g
                className="cursor-pointer"
                onClick={() => setActiveStageId('outputs')}
              >
                <text
                  x="676"
                  y="264"
                  fill="#0747A6"
                  fontSize="19"
                  fontWeight={activeStageId === 'outputs' ? '800' : '700'}
                  textAnchor="middle"
                  transform="rotate(-22 676 264)"
                  fontFamily="system-ui, -apple-system, sans-serif"
                  style={{
                    textDecoration: activeStageId === 'outputs' ? 'underline' : 'none',
                  }}
                >
                  Outputs
                </text>
              </g>
            </svg>
          </div>

          {/* Interactive Stage Switcher Pills */}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            {STAGES.map((stage, idx) => {
              const isActive = stage.id === activeStageId;
              const doneCount = stage.checklist.filter((c) => checks[c.key]).length;
              return (
                <React.Fragment key={stage.id}>
                  <button
                    type="button"
                    onClick={() => setActiveStageId(stage.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                      isActive
                        ? 'text-white shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                    style={
                      isActive
                        ? { backgroundColor: stage.color, borderColor: stage.color }
                        : undefined
                    }
                  >
                    <span>{stage.label}</span>
                    <span
                      className={`font-mono text-[10px] tabular-nums ${
                        isActive ? 'text-white/85' : 'text-slate-400'
                      }`}
                    >
                      {doneCount}/{stage.checklist.length}
                    </span>
                  </button>
                  {idx < STAGES.length - 1 && (
                    <ArrowRight className="w-3.5 h-3.5 text-slate-300 hidden sm:inline" />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </section>

        {/* Active Stage Live Data Panel */}
        <section
          className={`rounded-xl border p-5 sm:p-6 space-y-5 ${activeStage.softBg} ${activeStage.softBorder}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2
                className="text-base font-bold tracking-tight"
                style={{ color: activeStage.color }}
              >
                {activeStage.label}
              </h2>
              <p className="text-xs text-slate-600">{activeStage.subtitle}</p>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono text-slate-600 tabular-nums">
              <span>{stats.sprintStories.length} sprint stories</span>
              <span>·</span>
              <span>{stats.committedPts} pts committed</span>
              <span>·</span>
              <span>Avg velocity: {velocity.avgHistoricalVelocity} pts</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Live Snapshot Card */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
              <h3 className="text-xs font-bold text-slate-900">
                Live Workspace Snapshot
              </h3>

              {activeStageId === 'inputs' && (
                <div className="space-y-2 text-xs text-slate-700">
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span>Backlog stories awaiting sprint</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {stats.backlogStories.length}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span>Past sprint avg velocity</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {velocity.avgHistoricalVelocity} pts
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span>Sprint duration</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {project.sprint.durationDays} days
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span>Historical sprints logged</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {project.historicalSprints?.length ?? 3}
                    </span>
                  </div>
                </div>
              )}

              {activeStageId === 'what' && (
                <div className="space-y-3 text-xs text-slate-700">
                  <div className="flex justify-between">
                    <span>Committed vs. Avg Velocity</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {stats.committedPts} / {velocity.avgHistoricalVelocity} pts
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        stats.capacityPct > 110
                          ? 'bg-rose-500'
                          : stats.capacityPct > 95
                            ? 'bg-amber-500'
                            : 'bg-cyan-500'
                      }`}
                      style={{ width: `${Math.min(100, stats.capacityPct)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {stats.estimatedCount}/{stats.sprintStories.length} committed
                    stories carry Fibonacci story point estimates.
                  </p>
                </div>
              )}

              {activeStageId === 'how' && (
                <div className="space-y-2 text-xs text-slate-700">
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span>Gherkin criteria complete</span>
                    <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                      {stats.gherkinComplete}/{stats.sprintStories.length}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span>Total subtasks planned</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {stats.totalSubtasks}
                    </span>
                  </div>
                  <div className="pt-1 space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                      <Gauge className="w-3.5 h-3.5" />
                      Active WIP Limits
                    </div>
                    {stats.wipSummary.map((w) => (
                      <div
                        key={w.id}
                        className="flex justify-between text-[11px] font-mono tabular-nums"
                      >
                        <span className="text-slate-600">{w.title}</span>
                        <span
                          className={
                            w.over
                              ? 'text-rose-600 font-bold'
                              : 'text-emerald-700 font-semibold'
                          }
                        >
                          {w.current}/{w.limit}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeStageId === 'who' && (
                <div className="space-y-2 text-xs text-slate-700">
                  {stats.assignees.map(([name, info]) => (
                    <div
                      key={name}
                      className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0"
                    >
                      <span className="inline-flex items-center gap-1.5 font-mono">
                        <Users className="w-3 h-3 text-violet-600" />
                        {name === 'Unassigned' ? name : `@${name}`}
                      </span>
                      <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                        {info.count} stories · {info.points} pts
                      </span>
                    </div>
                  ))}
                  {stats.flaggedCount > 0 && (
                    <p className="text-[11px] font-medium text-amber-700 pt-1">
                      {stats.flaggedCount} flagged item(s) need coordination.
                    </p>
                  )}
                </div>
              )}

              {activeStageId === 'outputs' && (
                <div className="space-y-2.5 text-xs text-slate-700">
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span>Completed points</span>
                    <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                      {stats.completedPts} pts
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span>Remaining points</span>
                    <span className="font-mono font-semibold text-blue-700 tabular-nums">
                      {stats.remainingPts} pts
                    </span>
                  </div>
                  <div className="pt-1 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigateView('board')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 text-white text-[11px] font-medium hover:bg-slate-800"
                    >
                      <Kanban className="w-3 h-3" />
                      Kanban Board
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateView('burndown')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 text-[11px] font-medium hover:bg-slate-50"
                    >
                      <TrendingDown className="w-3 h-3" />
                      Burndown
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Readiness Checklist Card */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5">
              <h3 className="text-xs font-bold text-slate-900">
                Planning Checklist
              </h3>
              <ul className="space-y-2">
                {activeStage.checklist.map((item) => {
                  const checked = Boolean(checks[item.key]);
                  return (
                    <li key={item.key}>
                      <button
                        type="button"
                        disabled={screenshotMode}
                        onClick={() => onToggleCheck(item.key)}
                        className="w-full text-left flex items-start gap-2 text-xs text-slate-700 hover:text-slate-900 disabled:pointer-events-none"
                      >
                        {checked ? (
                          <CheckCircle2
                            className="w-4 h-4 mt-0.5 shrink-0"
                            style={{ color: activeStage.color }}
                          />
                        ) : (
                          <Circle className="w-4 h-4 mt-0.5 shrink-0 text-slate-300" />
                        )}
                        <span className={checked ? 'line-through text-slate-400' : ''}>
                          {item.label}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Stage Notes Card */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 flex flex-col">
              <label
                htmlFor="sprint-plan-note"
                className="text-xs font-bold text-slate-900 mb-2"
              >
                {activeStage.label} Notes
              </label>
              <textarea
                id="sprint-plan-note"
                rows={4}
                disabled={screenshotMode}
                value={stageNotes[activeStage.id] ?? ''}
                onChange={(e) =>
                  onUpdateStageNote(activeStage.id, e.target.value)
                }
                placeholder={`Capture decisions and notes for "${activeStage.label}"...`}
                className="flex-1 w-full resize-none rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-blue-600"
              />
              <p className="mt-1.5 text-[11px] text-slate-400">
                Saved automatically to your workspace.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
