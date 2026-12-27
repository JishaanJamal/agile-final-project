import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Download, Flag, Maximize2, Minimize2, Plus, Trash2, X } from 'lucide-react';
import { ExportFormat, HistoricalSprint, ProjectState } from '../types/agile';
import { DEFAULT_HISTORICAL_SPRINTS } from '../data/defaultProject';
import {
  computeBurndownSeries,
  computeTeamVelocity,
} from '../utils/rubricAudit';
import {
  appendAuditEvent,
  safeJsonParse,
  sanitizePlainText,
} from '../utils/security';
import { SprintCompletionForecastBadge } from './SprintCompletionForecastBadge';
import { SprintVelocityChart } from './SprintVelocityChart';

type MilestoneAccent = 'violet' | 'amber' | 'rose' | 'teal' | 'blue';

interface CustomMilestone {
  id: string;
  day: number;
  label: string;
  shortLabel: string;
  description: string;
  color: MilestoneAccent;
}

interface UnifiedMilestone {
  id: string;
  day: number;
  label: string;
  shortLabel: string;
  targetRemaining: number;
  description: string;
  status: 'reached' | 'current' | 'upcoming';
  isCustom: boolean;
  accent: MilestoneAccent | null;
}

const CUSTOM_MILESTONES_STORAGE_KEY = 'agile-burndown-custom-milestones-v1';

const ACCENT_STYLES: Record<
  MilestoneAccent,
  {
    label: string;
    hex: string;
    pillBg: string;
    pillBorder: string;
    bandFill: string;
    dotClass: string;
    textClass: string;
  }
> = {
  violet: {
    label: 'Violet',
    hex: '#6D28D9',
    pillBg: '#F5F3FF',
    pillBorder: '#C4B5FD',
    bandFill: '#7C3AED',
    dotClass: 'bg-violet-600',
    textClass: 'text-violet-700',
  },
  amber: {
    label: 'Amber',
    hex: '#B45309',
    pillBg: '#FFFBEB',
    pillBorder: '#FCD34D',
    bandFill: '#D97706',
    dotClass: 'bg-amber-600',
    textClass: 'text-amber-700',
  },
  rose: {
    label: 'Rose',
    hex: '#BE123C',
    pillBg: '#FFF1F2',
    pillBorder: '#FDA4AF',
    bandFill: '#E11D48',
    dotClass: 'bg-rose-600',
    textClass: 'text-rose-700',
  },
  teal: {
    label: 'Teal',
    hex: '#0F766E',
    pillBg: '#F0FDFA',
    pillBorder: '#5EEAD4',
    bandFill: '#0D9488',
    dotClass: 'bg-teal-600',
    textClass: 'text-teal-700',
  },
  blue: {
    label: 'Blue',
    hex: '#1D4ED8',
    pillBg: '#EFF6FF',
    pillBorder: '#93C5FD',
    bandFill: '#2563EB',
    dotClass: 'bg-blue-600',
    textClass: 'text-blue-700',
  },
};

const QUICK_CHECKPOINT_PRESETS: Array<{
  label: string;
  shortLabel: string;
  description: string;
  color: MilestoneAccent;
}> = [
  {
    label: 'Design Review',
    shortLabel: 'Design Rev',
    description: 'UX sign-off on sprint screens',
    color: 'violet',
  },
  {
    label: 'API Freeze',
    shortLabel: 'API Freeze',
    description: 'Lock endpoint contracts & mocks',
    color: 'amber',
  },
  {
    label: 'Demo Dry-Run',
    shortLabel: 'Dry-Run',
    description: 'Internal rehearsal before Sprint Review',
    color: 'teal',
  },
];

function loadCustomMilestones(durationDays: number): CustomMilestone[] {
  try {
    const raw = localStorage.getItem(CUSTOM_MILESTONES_STORAGE_KEY);
    const parsed = safeJsonParse<unknown>(raw, []);
    if (!Array.isArray(parsed)) return [];
    const maxDay = Math.max(2, durationDays);
    return parsed
      .filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) && typeof item === 'object'
      )
      .map((item, idx) => {
        const rawColor = String(item.color ?? 'violet');
        const color: MilestoneAccent =
          rawColor in ACCENT_STYLES
            ? (rawColor as MilestoneAccent)
            : 'violet';
        const label = sanitizePlainText(String(item.label ?? ''), 48).trim();
        const shortLabel = sanitizePlainText(
          String(item.shortLabel ?? label.slice(0, 12)),
          14
        ).trim();
        const description = sanitizePlainText(
          String(item.description ?? ''),
          120
        ).trim();
        const dayNum = Math.round(Number(item.day));
        return {
          id: sanitizePlainText(String(item.id ?? `cm-${idx}`), 48),
          day: Math.min(maxDay, Math.max(1, Number.isFinite(dayNum) ? dayNum : 2)),
          label,
          shortLabel: shortLabel || label.slice(0, 12) || 'Check',
          description: description || 'Custom project checkpoint',
          color,
        };
      })
      .filter((item) => item.label.length > 0)
      .slice(0, 12);
  } catch {
    return [];
  }
}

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
  const [pinnedMilestoneId, setPinnedMilestoneId] = useState<string | null>(
    null
  );
  const [customMilestones, setCustomMilestones] = useState<CustomMilestone[]>(
    () => loadCustomMilestones(project.sprint.durationDays)
  );
  const [customFormOpen, setCustomFormOpen] = useState(false);
  const [newMsDay, setNewMsDay] = useState(() =>
    Math.max(2, Math.min(project.sprint.durationDays - 1, project.sprint.currentDay + 1))
  );
  const [newMsLabel, setNewMsLabel] = useState('');
  const [newMsShortLabel, setNewMsShortLabel] = useState('');
  const [newMsDesc, setNewMsDesc] = useState('');
  const [newMsColor, setNewMsColor] = useState<MilestoneAccent>('violet');

  useEffect(() => {
    try {
      localStorage.setItem(
        CUSTOM_MILESTONES_STORAGE_KEY,
        JSON.stringify(customMilestones)
      );
    } catch {
      // Ignore storage quota issues gracefully
    }
  }, [customMilestones]);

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

  const allMilestones = useMemo<UnifiedMilestone[]>(() => {
    const duration = Math.max(2, project.sprint.durationDays);
    const idealAt = (d: number) =>
      Number((totalPoints - ((d - 1) / (duration - 1)) * totalPoints).toFixed(1));
    const statusFor = (d: number): UnifiedMilestone['status'] =>
      d < project.sprint.currentDay
        ? 'reached'
        : d === project.sprint.currentDay
          ? 'current'
          : 'upcoming';

    const builtIn: UnifiedMilestone[] = milestones.map((m) => ({
      ...m,
      isCustom: false,
      accent: null,
    }));

    const custom: UnifiedMilestone[] = customMilestones.map((cm) => {
      const clampedDay = Math.min(duration, Math.max(1, cm.day));
      return {
        id: cm.id,
        day: clampedDay,
        label: cm.label,
        shortLabel: cm.shortLabel,
        targetRemaining: idealAt(clampedDay),
        description: cm.description,
        status: statusFor(clampedDay),
        isCustom: true,
        accent: cm.color,
      };
    });

    return [...builtIn, ...custom].sort((a, b) => {
      if (a.day !== b.day) return a.day - b.day;
      return Number(a.isCustom) - Number(b.isCustom);
    });
  }, [
    milestones,
    customMilestones,
    project.sprint.durationDays,
    project.sprint.currentDay,
    totalPoints,
  ]);

  const getMilestoneColors = (ms: UnifiedMilestone) => {
    if (ms.isCustom && ms.accent) {
      const a = ACCENT_STYLES[ms.accent];
      return {
        line: a.hex,
        pillBg: a.pillBg,
        pillBorder: a.pillBorder,
        bandFill: a.bandFill,
        text: a.hex,
        badgeClass: a.textClass,
      };
    }
    if (ms.status === 'reached') {
      return {
        line: '#047857',
        pillBg: '#ECFDF5',
        pillBorder: '#6EE7B7',
        bandFill: '#059669',
        text: '#047857',
        badgeClass: 'text-emerald-700',
      };
    }
    if (ms.status === 'current') {
      return {
        line: '#1D4ED8',
        pillBg: '#EFF6FF',
        pillBorder: '#93C5FD',
        bandFill: '#2563EB',
        text: '#1D4ED8',
        badgeClass: 'text-blue-700',
      };
    }
    return {
      line: '#475569',
      pillBg: '#F8FAFC',
      pillBorder: '#CBD5E1',
      bandFill: '#64748B',
      text: '#334155',
      badgeClass: 'text-slate-600',
    };
  };

  const handleAddCustomMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    const label = sanitizePlainText(newMsLabel, 48).trim();
    if (!label) return;
    const clampedDay = Math.min(
      Math.max(2, project.sprint.durationDays),
      Math.max(1, Math.round(newMsDay))
    );
    const shortLabel =
      sanitizePlainText(newMsShortLabel, 14).trim() || label.slice(0, 11);
    const description =
      sanitizePlainText(newMsDesc, 120).trim() || 'Custom project checkpoint';
    const next: CustomMilestone = {
      id: `custom-ms-${Date.now()}`,
      day: clampedDay,
      label,
      shortLabel,
      description,
      color: newMsColor,
    };
    setCustomMilestones((prev) => [...prev.slice(-11), next]);
    setPinnedMilestoneId(next.id);
    setShowMilestones(true);
    setNewMsLabel('');
    setNewMsShortLabel('');
    setNewMsDesc('');
    setCustomFormOpen(false);
    appendAuditEvent({
      actor: project.githubUsername,
      category: 'workflow',
      action: 'burndown_milestone_added',
      detail: `Added checkpoint "${label}" on Day ${clampedDay}.`,
      severity: 'info',
    });
  };

  const handleDeleteCustomMilestone = (id: string) => {
    const removed = customMilestones.find((m) => m.id === id);
    setCustomMilestones((prev) => prev.filter((m) => m.id !== id));
    if (pinnedMilestoneId === id) {
      setPinnedMilestoneId(null);
    }
    if (removed) {
      appendAuditEvent({
        actor: project.githubUsername,
        category: 'workflow',
        action: 'burndown_milestone_removed',
        detail: `Removed checkpoint "${removed.label}" (Day ${removed.day}).`,
        severity: 'info',
      });
    }
  };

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

  // SVG Chart Geometry (generous top headroom for staggered vertical milestone pill markers)
  const width = 940;
  const height = 456;
  const padLeft = 58;
  const padRight = 56;
  const padTop = 76;
  const padBottom = 48;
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

  const pinnedMilestone =
    pinnedMilestoneId !== null
      ? allMilestones.find((m) => m.id === pinnedMilestoneId) ?? null
      : null;
  const activeHoverPoint =
    hoveredDay !== null
      ? series.find((s) => s.day === hoveredDay)
      : pinnedMilestone
        ? series.find((s) => s.day === pinnedMilestone.day) ?? null
        : null;
  const activeHoverMilestones =
    hoveredDay !== null
      ? allMilestones.filter((m) => m.day === hoveredDay)
      : pinnedMilestone
        ? [pinnedMilestone]
        : [];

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
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                {project.sprint.title} — Burndown Chart
              </h1>
              <SprintCompletionForecastBadge
                project={project}
                totalPoints={totalPoints}
                completedPoints={completedPoints}
                remainingPoints={remainingPoints}
                avgDailyVelocity={avgDailyVelocity}
                historicalSprints={pastSprints}
              />
            </div>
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
                <>
                  <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                    <span className="w-0 h-3.5 border-l-2 border-dashed border-emerald-700 inline-block" />
                    <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true">
                      <polygon points="5,0 10,5 5,10 0,5" fill="#047857" />
                    </svg>
                    Checkpoint
                  </span>
                  {customMilestones.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-violet-700 font-medium">
                      <Flag className="w-3 h-3" />
                      Custom ({customMilestones.length})
                    </span>
                  )}
                </>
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

              {/* Vertical Milestone Checkpoint Line Markers & Staggered Top Pill Badges */}
              {showMilestones &&
                (() => {
                  const placedByRow: Array<Array<{ left: number; right: number }>> = [
                    [],
                    [],
                    [],
                  ];
                  const laidOut = allMilestones
                    .map((ms) => {
                      const idx = series.findIndex((s) => s.day === ms.day);
                      if (idx < 0) return null;
                      const x = xForIndex(idx);
                      const labelText = `${ms.shortLabel} · D${ms.day}`;
                      const pillW = Math.max(
                        62,
                        Math.min(118, Math.round(labelText.length * 6 + 16))
                      );
                      const rawLeft = x - pillW / 2;
                      const clampedLeft = Math.max(
                        padLeft - 6,
                        Math.min(width - padRight + 6 - pillW, rawLeft)
                      );
                      const pillRight = clampedLeft + pillW;

                      let row = 0;
                      while (row < 2) {
                        const overlaps = placedByRow[row].some(
                          (slot) =>
                            !(pillRight + 6 <= slot.left || clampedLeft - 6 >= slot.right)
                        );
                        if (!overlaps) break;
                        row += 1;
                      }
                      placedByRow[row].push({ left: clampedLeft, right: pillRight });
                      return { ms, idx, x, labelText, pillW, clampedLeft, row };
                    })
                    .filter((item): item is NonNullable<typeof item> => item !== null);

                  return laidOut.map(
                    ({ ms, x, labelText, pillW, clampedLeft, row }) => {
                      const colors = getMilestoneColors(ms);
                      const idealY = yForValue(ms.targetRemaining);
                      const isPinned = pinnedMilestoneId === ms.id;
                      const isDayHovered = hoveredDay === ms.day;
                      const isActive = isPinned || isDayHovered;
                      const pillH = 19;
                      const pillY = padTop - 28 - row * 23;
                      const connectorTopY = pillY + pillH;

                      return (
                        <g
                          key={ms.id}
                          onMouseEnter={() => setHoveredDay(ms.day)}
                          onMouseLeave={() => setHoveredDay(null)}
                          onClick={() =>
                            setPinnedMilestoneId((prev) =>
                              prev === ms.id ? null : ms.id
                            )
                          }
                          className="cursor-pointer"
                          role="button"
                          tabIndex={0}
                          aria-label={`Milestone ${ms.label} on Day ${ms.day}, target ${ms.targetRemaining} points`}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setPinnedMilestoneId((prev) =>
                                prev === ms.id ? null : ms.id
                              );
                            }
                          }}
                        >
                          {/* Subtle vertical highlight band when active or pinned */}
                          {isActive && (
                            <rect
                              x={x - 10}
                              y={padTop}
                              width={20}
                              height={chartH}
                              fill={colors.bandFill}
                              fillOpacity={isPinned ? 0.12 : 0.08}
                              rx="2"
                            />
                          )}

                          {/* Vertical checkpoint line spanning pill tag to baseline */}
                          <line
                            x1={x}
                            y1={connectorTopY}
                            x2={x}
                            y2={padTop + chartH}
                            stroke={colors.line}
                            strokeOpacity={
                              isActive
                                ? 0.9
                                : ms.isCustom
                                  ? 0.65
                                  : ms.status === 'upcoming'
                                    ? 0.42
                                    : 0.6
                            }
                            strokeWidth={isActive ? 2.25 : ms.isCustom ? 1.75 : 1.5}
                            strokeDasharray={
                              ms.status === 'reached' || isPinned
                                ? undefined
                                : ms.isCustom
                                  ? '6 3'
                                  : '4 3'
                            }
                          />

                          {/* Rounded pill label badge */}
                          <rect
                            x={clampedLeft}
                            y={pillY}
                            width={pillW}
                            height={pillH}
                            rx="5"
                            fill={isActive ? colors.line : colors.pillBg}
                            stroke={isActive ? colors.line : colors.pillBorder}
                            strokeWidth={isPinned ? 1.6 : 1.1}
                          />
                          <text
                            x={clampedLeft + pillW / 2}
                            y={pillY + 13}
                            textAnchor="middle"
                            className="font-mono text-[9.5px] font-semibold select-none"
                            fill={isActive ? '#FFFFFF' : colors.text}
                          >
                            {labelText}
                          </text>

                          {/* Diamond anchor marker on ideal guideline */}
                          <polygon
                            points={`${x},${idealY - (isActive ? 7 : 5.5)} ${x + (isActive ? 7 : 5.5)},${idealY} ${x},${idealY + (isActive ? 7 : 5.5)} ${x - (isActive ? 7 : 5.5)},${idealY}`}
                            fill={colors.line}
                            stroke="#FFFFFF"
                            strokeWidth="1.75"
                          />

                          {/* Bottom tick diamond resting cleanly on the X-axis baseline */}
                          <polygon
                            points={`${x},${padTop + chartH - 4} ${x + 4},${padTop + chartH} ${x},${padTop + chartH + 4} ${x - 4},${padTop + chartH}`}
                            fill={colors.line}
                            stroke="#FFFFFF"
                            strokeWidth="1"
                          />
                        </g>
                      );
                    }
                  );
                })()}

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
                  {activeHoverMilestones.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                        <Flag className="w-3 h-3 text-slate-500" />
                        {activeHoverMilestones.map((m) => m.label).join(', ')}
                        {pinnedMilestone && hoveredDay === null && (
                          <button
                            type="button"
                            onClick={() => setPinnedMilestoneId(null)}
                            className="ml-1 inline-flex items-center gap-0.5 text-[10.5px] font-normal text-slate-500 hover:text-slate-800 underline"
                          >
                            Unpin
                          </button>
                        )}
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

          {/* Compact Sprint Milestones Timeline Strip + Custom Checkpoint Builder */}
          {showMilestones && (
            <div className="mt-4 pt-4 border-t border-slate-200 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-slate-700">
                  <Flag className="w-3.5 h-3.5 text-slate-500" />
                  <span className="font-semibold text-slate-900">
                    Sprint Checkpoint Markers
                  </span>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {milestones.length} built-in
                    {customMilestones.length > 0
                      ? ` · ${customMilestones.length} custom`
                      : ''}
                  </span>
                  {pinnedMilestone && (
                    <span className="text-[11px] text-blue-700 font-medium">
                      · Pinned: {pinnedMilestone.label} (Day {pinnedMilestone.day})
                    </span>
                  )}
                </div>

                {!screenshotMode && (
                  <button
                    type="button"
                    onClick={() => setCustomFormOpen((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors"
                  >
                    {customFormOpen ? (
                      <>
                        <X className="w-3 h-3" />
                        Close
                      </>
                    ) : (
                      <>
                        <Plus className="w-3 h-3" />
                        Add Checkpoint
                      </>
                    )}
                  </button>
                )}
              </div>

              {customFormOpen && !screenshotMode && (
                <form
                  onSubmit={handleAddCustomMilestone}
                  className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 mr-1">
                      Quick presets:
                    </span>
                    {QUICK_CHECKPOINT_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setNewMsLabel(preset.label);
                          setNewMsShortLabel(preset.shortLabel);
                          setNewMsDesc(preset.description);
                          setNewMsColor(preset.color);
                        }}
                        className="px-2 py-0.5 text-[11px] bg-white border border-slate-200 rounded text-slate-700 hover:border-slate-300 hover:bg-slate-100 transition-colors"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <label className="sm:col-span-2 block">
                      <span className="block text-[11px] text-slate-600 mb-1">
                        Day
                      </span>
                      <select
                        value={newMsDay}
                        onChange={(e) => setNewMsDay(Number(e.target.value))}
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono text-slate-900"
                      >
                        {Array.from(
                          { length: Math.max(2, project.sprint.durationDays) },
                          (_, i) => i + 1
                        ).map((day) => (
                          <option key={day} value={day}>
                            Day {day} ({dateForSprintDay(day).slice(5)})
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="sm:col-span-3 block">
                      <span className="block text-[11px] text-slate-600 mb-1">
                        Checkpoint Name
                      </span>
                      <input
                        type="text"
                        required
                        maxLength={48}
                        value={newMsLabel}
                        onChange={(e) => setNewMsLabel(e.target.value)}
                        placeholder="e.g. Design Review"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                      />
                    </label>

                    <label className="sm:col-span-2 block">
                      <span className="block text-[11px] text-slate-600 mb-1">
                        Marker Tag
                      </span>
                      <input
                        type="text"
                        maxLength={14}
                        value={newMsShortLabel}
                        onChange={(e) => setNewMsShortLabel(e.target.value)}
                        placeholder="Auto"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono text-slate-900"
                      />
                    </label>

                    <label className="sm:col-span-3 block">
                      <span className="block text-[11px] text-slate-600 mb-1">
                        Note
                      </span>
                      <input
                        type="text"
                        maxLength={120}
                        value={newMsDesc}
                        onChange={(e) => setNewMsDesc(e.target.value)}
                        placeholder="What must be ready on this day"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                      />
                    </label>

                    <div className="sm:col-span-2 flex flex-col justify-between">
                      <span className="block text-[11px] text-slate-600 mb-1">
                        Line Color
                      </span>
                      <div className="flex items-center gap-1.5 h-[30px]">
                        {(Object.keys(ACCENT_STYLES) as MilestoneAccent[]).map(
                          (colorKey) => (
                            <button
                              key={colorKey}
                              type="button"
                              aria-label={`${ACCENT_STYLES[colorKey].label} marker`}
                              onClick={() => setNewMsColor(colorKey)}
                              className={`w-5 h-5 rounded-full ${ACCENT_STYLES[colorKey].dotClass} transition-transform ${
                                newMsColor === colorKey
                                  ? 'ring-2 ring-offset-1 ring-slate-900 scale-110'
                                  : 'opacity-70 hover:opacity-100'
                              }`}
                            />
                          )
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setCustomFormOpen(false)}
                      className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Marker
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                {allMilestones.map((ms) => {
                  const colors = getMilestoneColors(ms);
                  const isPinned = pinnedMilestoneId === ms.id;
                  const isHighlighted = hoveredDay === ms.day || isPinned;
                  return (
                    <div
                      key={ms.id}
                      onMouseEnter={() => setHoveredDay(ms.day)}
                      onMouseLeave={() => setHoveredDay(null)}
                      onClick={() =>
                        setPinnedMilestoneId((prev) =>
                          prev === ms.id ? null : ms.id
                        )
                      }
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setPinnedMilestoneId((prev) =>
                            prev === ms.id ? null : ms.id
                          );
                        }
                      }}
                      className={`group p-2.5 rounded-md border transition-colors cursor-pointer space-y-0.5 ${
                        isPinned
                          ? 'bg-slate-50 border-slate-400'
                          : isHighlighted
                            ? 'bg-slate-50/80 border-slate-300'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 min-w-0">
                          <svg
                            width="9"
                            height="9"
                            viewBox="0 0 10 10"
                            aria-hidden="true"
                            className="shrink-0"
                          >
                            <polygon
                              points="5,0 10,5 5,10 0,5"
                              fill={colors.line}
                            />
                          </svg>
                          <span className="truncate">{ms.label}</span>
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                            Day {ms.day}
                          </span>
                          {ms.isCustom && !screenshotMode && (
                            <button
                              type="button"
                              aria-label={`Remove ${ms.label} milestone`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteCustomMilestone(ms.id);
                              }}
                              className="p-0.5 text-slate-400 hover:text-rose-600 rounded transition-colors"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] tabular-nums">
                        <span className="font-mono text-slate-700">
                          Target {ms.targetRemaining} pts
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className={`font-medium ${colors.badgeClass}`}>
                          {ms.status === 'reached'
                            ? 'Passed'
                            : ms.status === 'current'
                              ? 'Today'
                              : ms.isCustom
                                ? 'Custom'
                                : 'Upcoming'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        {ms.description}
                      </p>
                    </div>
                  );
                })}
              </div>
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
                  Key Milestones ({allMilestones.length})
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
                  {allMilestones.map((ms) => {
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
                    const colors = getMilestoneColors(ms);
                    const isHighlighted =
                      hoveredDay === ms.day || pinnedMilestoneId === ms.id;

                    return (
                      <tr
                        key={ms.id}
                        onMouseEnter={() => setHoveredDay(ms.day)}
                        onMouseLeave={() => setHoveredDay(null)}
                        onClick={() =>
                          setPinnedMilestoneId((prev) =>
                            prev === ms.id ? null : ms.id
                          )
                        }
                        className={`transition-colors cursor-pointer ${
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
                                fill={colors.line}
                              />
                            </svg>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                                <span>{ms.label}</span>
                                {ms.isCustom && (
                                  <span
                                    className={`text-[10px] font-medium px-1.5 py-0.5 rounded border border-current/20 ${colors.badgeClass}`}
                                  >
                                    Custom
                                  </span>
                                )}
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
                        <td className="py-3 px-6 text-right font-medium whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                            <span
                              className={
                                ms.status === 'reached'
                                  ? 'text-emerald-700'
                                  : ms.status === 'current'
                                    ? 'text-blue-700'
                                    : 'text-slate-500'
                              }
                            >
                              {ms.status === 'reached'
                                ? 'Passed'
                                : ms.status === 'current'
                                  ? 'Today'
                                  : 'Upcoming'}
                            </span>
                            {ms.isCustom && !screenshotMode && (
                              <button
                                type="button"
                                aria-label={`Delete ${ms.label}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteCustomMilestone(ms.id);
                                }}
                                className="p-0.5 text-slate-400 hover:text-rose-600 rounded transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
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

          {/* Unified Dedicated Sprint Velocity Chart */}
          <div className="p-4 sm:p-5">
            <SprintVelocityChart
              project={project}
              historicalSprints={pastSprints}
              defaultIncludeActive={true}
              activeSprint={{
                title: project.sprint.title,
                committedPoints: totalPoints,
                completedPoints,
                projectedPoints:
                  velocity.bars.find((b) => b.isCurrent)?.projectedPoints ?? null,
                durationDays: project.sprint.durationDays,
                currentDay: project.sprint.currentDay,
              }}
              title="Team Velocity: Committed vs Completed"
            />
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
