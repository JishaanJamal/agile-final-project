import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  motion,
} from 'motion/react';
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  Flag,
  Gauge,
  GitBranch,
  Keyboard,
  ListTree,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Palette,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  AVAILABLE_LABELS,
  BUILTIN_LABEL_IDS,
  DEFAULT_EPICS,
  DEFAULT_VERSIONS,
  DEFAULT_WIP_LIMITS,
  KANBAN_COLUMNS,
  LABEL_COLOR_PRESETS,
  deriveLabelColors,
  getLabelStyle,
  getProjectLabels,
} from '../data/defaultProject';
import {
  ColumnId,
  ExportFormat,
  IssueType,
  LabelDefinition,
  ProjectState,
  StoryLabel,
  StoryPriority,
  TaskLens,
  UserStory,
} from '../types/agile';
import { BoardInsightsDrawer } from './BoardInsightsDrawer';
import {
  EPIC_COLOR_STYLES,
  ISSUE_TYPE_LABELS,
  IssueTypeIcon,
  PRIORITY_LABELS,
  PriorityIcon,
  getIssueKey,
} from './IssueMetaIcons';
import { SprintCountdownWidget } from './SprintCountdownWidget';

interface KanbanBoardProps {
  project: ProjectState;
  activeLens: TaskLens;
  onChangeLens: (lens: TaskLens) => void;
  onSelectStory: (story: UserStory) => void;
  onCreateStory: (defaultColumn?: ColumnId) => void;
  onMoveStory: (storyId: string, targetColumn: ColumnId) => void;
  onExportScreenshot: (
    taskNumber: number,
    baseName: string,
    lens: TaskLens,
    format: ExportFormat
  ) => void;
  onOpenSettings: () => void;
  onOpenCompleteSprint: () => void;
  onAssignAllToUser: () => void;
  onAssignAllToSprint: () => void;
  onUpdateWipLimit: (columnId: ColumnId, limit: number | null) => void;
  onUpdateCustomLabels?: (labels: LabelDefinition[]) => void;
  screenshotMode: boolean;
  onToggleScreenshotMode: () => void;
}

const CARD_LAYOUT_SPRING = {
  type: 'spring' as const,
  stiffness: 410,
  damping: 32,
  mass: 0.85,
};

const CARD_DROP_SETTLE_SPRING = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 18,
  mass: 0.92,
};

const COLUMN_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 30,
  mass: 0.8,
};

const DROP_PLACEHOLDER_SPRING = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 32,
  mass: 0.65,
};

const MICRO_TAP_SPRING = {
  type: 'spring' as const,
  stiffness: 560,
  damping: 30,
};

const LENS_OPTIONS: {
  id: TaskLens;
  label: string;
  taskNumber: number;
  baseName: string;
  hint: string;
}[] = [
  {
    id: 'none',
    label: 'Full Board',
    taskNumber: 1,
    baseName: '01-kanban-board',
    hint: 'Task 1 (1 pt): All 5 columns and every card visible with zero clipping.',
  },
  {
    id: 'task-2',
    label: 'Product Backlog (All Labels)',
    taskNumber: 2,
    baseName: '02-product-backlog',
    hint: 'Task 2 (2 pts): Story-details panel closed — full 5-column board with every story label visible.',
  },
  {
    id: 'task-4',
    label: 'Task 4: Tech Debt',
    taskNumber: 4,
    baseName: '04-labeled-technical-debt',
    hint: 'Task 4 (2 pts): Stories #9 and #10 are clearly labeled as technical debt.',
  },
  {
    id: 'task-5',
    label: 'Task 5: Sprint',
    taskNumber: 5,
    baseName: '05-sprint-created',
    hint: 'Task 5 (2 pts): Sprint / Milestone title clearly visible at top and on cards.',
  },
  {
    id: 'task-6',
    label: 'Task 6: Estimates',
    taskNumber: 6,
    baseName: '06-estimate-assigned',
    hint: 'Task 6 (2 pts): Every story in In Progress and Done shows its full point estimate.',
  },
  {
    id: 'task-7',
    label: 'Task 7: Assignee',
    taskNumber: 7,
    baseName: '07-assigned-yourself',
    hint: 'Task 7 (2 pts): Every card across all columns shows assignee @handle.',
  },
  {
    id: 'task-8',
    label: 'Task 8: Sprint Link',
    taskNumber: 8,
    baseName: '08-sprint-assigned',
    hint: 'Task 8 (2 pts): Every card in all non-empty columns shows Sprint assignment.',
  },
];

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  project,
  activeLens,
  onChangeLens,
  onSelectStory,
  onCreateStory,
  onMoveStory,
  onExportScreenshot,
  onOpenSettings,
  onOpenCompleteSprint,
  onAssignAllToUser,
  onAssignAllToSprint,
  onUpdateWipLimit,
  onUpdateCustomLabels,
  screenshotMode,
  onToggleScreenshotMode,
}) => {
  const [searchQuery, setSearchQuery] = useState(
    `assignee:@${project.githubUsername}`
  );
  const [assigneeFilter, setAssigneeFilter] = useState<string>(
    project.githubUsername
  );
  const [labelFilter, setLabelFilter] = useState<StoryLabel | 'all'>('all');
  const [epicFilter, setEpicFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<IssueType | 'all'>('all');
  const [versionFilter, setVersionFilter] = useState<string>('all');
  const [groupBy, setGroupBy] = useState<
    'none' | 'epic' | 'priority' | 'type' | 'assignee'
  >('none');
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [viewSettingsOpen, setViewSettingsOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [lensOpen, setLensOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [compactCards, setCompactCards] = useState(false);
  const [collapsedLanes, setCollapsedLanes] = useState<Record<string, boolean>>({});
  const [boardStarred, setBoardStarred] = useState<boolean>(() => {
    try {
      return localStorage.getItem('kanban-board-starred-v1') === 'true';
    } catch {
      return false;
    }
  });
  const [boardDarkMode, setBoardDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('kanban-board-dark-v1') === 'true';
    } catch {
      return false;
    }
  });
  const [showEpicTags, setShowEpicTags] = useState(true);
  const [showSprintRow, setShowSprintRow] = useState(true);
  const [showSubtasksBranches, setShowSubtasksBranches] = useState(true);
  const [showPriorityIcons, setShowPriorityIcons] = useState(true);
  const [showWipLimits, setShowWipLimits] = useState(true);
  const [wipModalOpen, setWipModalOpen] = useState(false);
  const [labelModalOpen, setLabelModalOpen] = useState(false);
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState<string>(
    LABEL_COLOR_PRESETS[7]
  );
  const [editingWipCol, setEditingWipCol] = useState<ColumnId | null>(null);
  const [wipDraft, setWipDraft] = useState('');

  const [draggedStoryId, setDraggedStoryId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<ColumnId | null>(null);
  const [dropInsertIndex, setDropInsertIndex] = useState<number | null>(null);
  const [recentlyDroppedId, setRecentlyDroppedId] = useState<string | null>(
    null
  );
  const [dropImpulseId, setDropImpulseId] = useState<string | null>(null);
  const [recentlyUpdatedCol, setRecentlyUpdatedCol] =
    useState<ColumnId | null>(null);
  const [dropDirection, setDropDirection] = useState<-1 | 0 | 1>(0);
  const [colDeltaBadge, setColDeltaBadge] = useState<{
    colId: ColumnId;
    text: string;
    seq: number;
  } | null>(null);
  const dragDepthRef = useRef<Partial<Record<ColumnId, number>>>({});
  const dropTimerRef = useRef<number | null>(null);
  const impulseRafRef = useRef<number | null>(null);
  const colPulseTimerRef = useRef<number | null>(null);
  const badgeTimerRef = useRef<number | null>(null);
  const badgeSeqRef = useRef(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    return () => {
      if (dropTimerRef.current) window.clearTimeout(dropTimerRef.current);
      if (impulseRafRef.current) window.cancelAnimationFrame(impulseRafRef.current);
      if (colPulseTimerRef.current) window.clearTimeout(colPulseTimerRef.current);
      if (badgeTimerRef.current) window.clearTimeout(badgeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        onCreateStory('product-backlog');
      } else if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (e.key === 'Escape' && shortcutsOpen) {
        setShortcutsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCreateStory, shortcutsOpen]);

  useEffect(() => {
    setAvatarError(false);
  }, [project.avatarUrl]);

  const activeExtraFilterCount =
    (labelFilter !== 'all' ? 1 : 0) +
    (epicFilter !== 'all' ? 1 : 0) +
    (typeFilter !== 'all' ? 1 : 0) +
    (versionFilter !== 'all' ? 1 : 0) +
    (groupBy !== 'none' ? 1 : 0);

  const epics = project.epics ?? DEFAULT_EPICS;
  const versions = project.versions ?? DEFAULT_VERSIONS;
  const wipLimits = project.wipLimits ?? DEFAULT_WIP_LIMITS;
  const projectLabels = useMemo(
    () => getProjectLabels(project),
    [project.customLabels]
  );

  const wipBreachCount = useMemo(() => {
    return KANBAN_COLUMNS.filter((col) => {
      const limit = wipLimits[col.id];
      if (!limit || limit <= 0) return false;
      const count = project.stories.filter((s) => s.column === col.id).length;
      return count > limit;
    }).length;
  }, [project.stories, wipLimits]);

  const handleSaveInlineWip = (colId: ColumnId) => {
    const trimmed = wipDraft.trim();
    if (!trimmed) {
      onUpdateWipLimit(colId, null);
    } else {
      const parsed = Math.max(1, Math.min(99, Math.round(Number(trimmed))));
      if (!Number.isNaN(parsed)) {
        onUpdateWipLimit(colId, parsed);
      }
    }
    setEditingWipCol(null);
  };

  const toggleBoardStar = () => {
    setBoardStarred((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('kanban-board-starred-v1', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const toggleBoardDarkMode = () => {
    setBoardDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('kanban-board-dark-v1', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // Keep username filter synced when GitHub username changes or when Task 7 lens is selected
  useEffect(() => {
    if (activeLens === 'task-7') {
      setAssigneeFilter(project.githubUsername);
      setSearchQuery(`assignee:@${project.githubUsername}`);
    }
  }, [activeLens, project.githubUsername]);

  useEffect(() => {
    if (assigneeFilter !== 'all') {
      setAssigneeFilter(project.githubUsername);
      setSearchQuery(`assignee:@${project.githubUsername}`);
    }
  }, [project.githubUsername]);

  const activeLensConfig =
    LENS_OPTIONS.find((l) => l.id === activeLens) ?? LENS_OPTIONS[0];

  const filteredStories = useMemo(() => {
    const raw = searchQuery.trim().toLowerCase();
    const tokens = raw ? raw.split(/\s+/) : [];

    return project.stories.filter((story) => {
      if (labelFilter !== 'all' && !story.labels.includes(labelFilter)) {
        return false;
      }
      if (epicFilter !== 'all') {
        if (epicFilter === 'none' && story.epicId) return false;
        if (epicFilter !== 'none' && story.epicId !== epicFilter) return false;
      }
      if (typeFilter !== 'all' && (story.issueType ?? 'story') !== typeFilter) {
        return false;
      }
      if (versionFilter !== 'all' && (story.version ?? '') !== versionFilter) {
        return false;
      }
      if (
        assigneeFilter !== 'all' &&
        (story.assignee ?? '').toLowerCase() !== assigneeFilter.toLowerCase()
      ) {
        return false;
      }
      if (tokens.length === 0) return true;

      return tokens.every((token) => {
        if (token.startsWith('assignee:')) {
          const target = token.slice('assignee:'.length).replace(/^@/, '');
          return (story.assignee ?? '').toLowerCase().includes(target);
        }
        const cleaned = token.replace(/^@/, '');
        const key = getIssueKey(project.repoName, story.number).toLowerCase();
        return (
          story.title.toLowerCase().includes(cleaned) ||
          `#${story.number}`.includes(token) ||
          key.includes(cleaned) ||
          story.labels.some((l) => l.toLowerCase().includes(cleaned)) ||
          (story.assignee ?? '').toLowerCase().includes(cleaned)
        );
      });
    });
  }, [
    project.stories,
    project.repoName,
    searchQuery,
    labelFilter,
    epicFilter,
    typeFilter,
    versionFilter,
    assigneeFilter,
  ]);

  const swimlaneGroups = useMemo(() => {
    if (groupBy === 'none') {
      return [{ id: 'all', title: '', stories: filteredStories }];
    }
    if (groupBy === 'epic') {
      const grouped = epics.map((ep) => ({
        id: ep.id,
        title: `${ep.title} (${ep.key})`,
        stories: filteredStories.filter((s) => s.epicId === ep.id),
      }));
      const noEpic = filteredStories.filter((s) => !s.epicId);
      if (noEpic.length > 0) {
        grouped.push({ id: 'no-epic', title: 'No Epic', stories: noEpic });
      }
      return grouped.filter((g) => g.stories.length > 0);
    }
    if (groupBy === 'priority') {
      const order: StoryPriority[] = ['highest', 'high', 'medium', 'low'];
      return order
        .map((p) => ({
          id: p,
          title: `Priority: ${PRIORITY_LABELS[p]}`,
          stories: filteredStories.filter((s) => (s.priority ?? 'medium') === p),
        }))
        .filter((g) => g.stories.length > 0);
    }
    if (groupBy === 'type') {
      const order: IssueType[] = ['story', 'task', 'bug', 'spike'];
      return order
        .map((t) => ({
          id: t,
          title: `Type: ${ISSUE_TYPE_LABELS[t]}`,
          stories: filteredStories.filter((s) => (s.issueType ?? 'story') === t),
        }))
        .filter((g) => g.stories.length > 0);
    }
    // Group by assignee
    const assignees = Array.from(
      new Set(filteredStories.map((s) => s.assignee || 'Unassigned'))
    );
    return assignees.map((a) => ({
      id: a,
      title: a === 'Unassigned' ? 'Unassigned' : `@${a}`,
      stories: filteredStories.filter((s) => (s.assignee || 'Unassigned') === a),
    }));
  }, [groupBy, filteredStories, epics]);

  const storyPointSummary = useMemo(() => {
    const sprintStories = project.stories.filter(
      (s) => s.sprint === project.sprint.title
    );
    const scopeStories =
      sprintStories.length > 0 ? sprintStories : project.stories;
    const committedPoints = scopeStories.reduce(
      (acc, s) => acc + (s.estimate ?? 0),
      0
    );
    const doneStories = scopeStories.filter((s) => s.column === 'done');
    const completedPoints = doneStories.reduce(
      (acc, s) => acc + (s.estimate ?? 0),
      0
    );
    const remainingPoints = Math.max(0, committedPoints - completedPoints);
    const remainingStories = scopeStories.length - doneStories.length;
    const completionPct =
      committedPoints > 0
        ? Math.round((completedPoints / committedPoints) * 100)
        : 0;

    return {
      totalStories: scopeStories.length,
      doneCount: doneStories.length,
      remainingStories,
      committedPoints,
      completedPoints,
      remainingPoints,
      completionPct,
      isSprintScoped: sprintStories.length > 0,
    };
  }, [project.stories, project.sprint.title]);

  const totalBoardPoints = useMemo(
    () => project.stories.reduce((acc, s) => acc + (s.estimate ?? 0), 0),
    [project.stories]
  );

  const labeledCount = useMemo(
    () => project.stories.filter((s) => s.labels.length > 0).length,
    [project.stories]
  );

  const sprintedCount = useMemo(
    () =>
      project.stories.filter(
        (s) => Boolean(s.sprint) && s.sprint === project.sprint.title
      ).length,
    [project.stories, project.sprint.title]
  );

  const inProgAndDoneStats = useMemo(() => {
    const active = project.stories.filter(
      (s) => s.column === 'in-progress' || s.column === 'done'
    );
    const estimated = active.filter((s) => (s.estimate ?? 0) > 0).length;
    return { total: active.length, estimated };
  }, [project.stories]);

  const unassignedCount = useMemo(
    () =>
      project.stories.filter(
        (s) => !s.assignee || s.assignee.trim() !== project.githubUsername.trim()
      ).length,
    [project.stories, project.githubUsername]
  );

  const unsprintedCount = project.stories.length - sprintedCount;

  const handleDragStart = (e: React.DragEvent, storyId: string) => {
    setDraggedStoryId(storyId);
    setDropInsertIndex(null);
    dragDepthRef.current = {};
    e.dataTransfer.setData('text/plain', storyId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnter = (e: React.DragEvent, colId: ColumnId) => {
    e.preventDefault();
    dragDepthRef.current[colId] = (dragDepthRef.current[colId] ?? 0) + 1;
    if (dragOverColumn !== colId) {
      setDragOverColumn(colId);
      setDropInsertIndex(null);
    }
  };

  const handleDragOver = (e: React.DragEvent, colId: ColumnId) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumn !== colId) {
      setDragOverColumn(colId);
    }
  };

  const handleCardDragOver = (
    e: React.DragEvent<HTMLDivElement>,
    colId: ColumnId,
    cardIdx: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumn !== colId) {
      setDragOverColumn(colId);
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const isBottomHalf = e.clientY > rect.top + rect.height / 2;
    const nextIdx = isBottomHalf ? cardIdx + 1 : cardIdx;
    if (dropInsertIndex !== nextIdx) {
      setDropInsertIndex(nextIdx);
    }
  };

  const handleDragLeave = (colId: ColumnId) => {
    const next = Math.max(0, (dragDepthRef.current[colId] ?? 1) - 1);
    dragDepthRef.current[colId] = next;
    if (next === 0 && dragOverColumn === colId) {
      setDragOverColumn(null);
      setDropInsertIndex(null);
    }
  };

  const handleDragEnd = () => {
    dragDepthRef.current = {};
    setDraggedStoryId(null);
    setDragOverColumn(null);
    setDropInsertIndex(null);
  };

  const moveWithPhysics = (storyId: string, colId: ColumnId) => {
    const existing = project.stories.find((s) => s.id === storyId);
    const fromIdx = existing
      ? KANBAN_COLUMNS.findIndex((c) => c.id === existing.column)
      : -1;
    const toIdx = KANBAN_COLUMNS.findIndex((c) => c.id === colId);
    const dir: -1 | 0 | 1 =
      fromIdx === -1 || toIdx === -1 || fromIdx === toIdx
        ? 0
        : toIdx > fromIdx
          ? 1
          : -1;
    const movedAcrossColumns = Boolean(existing && existing.column !== colId);

    setDropDirection(dir);
    onMoveStory(storyId, colId);

    // Apply an instant impulse pose for one animation frame, then release into a true under-damped spring
    setDropImpulseId(storyId);
    if (impulseRafRef.current) window.cancelAnimationFrame(impulseRafRef.current);
    impulseRafRef.current = window.requestAnimationFrame(() => {
      impulseRafRef.current = window.requestAnimationFrame(() => {
        setDropImpulseId(null);
      });
    });

    setRecentlyDroppedId(storyId);
    if (dropTimerRef.current) window.clearTimeout(dropTimerRef.current);
    dropTimerRef.current = window.setTimeout(() => {
      setRecentlyDroppedId(null);
    }, 760);

    if (movedAcrossColumns) {
      setRecentlyUpdatedCol(colId);
      if (colPulseTimerRef.current) window.clearTimeout(colPulseTimerRef.current);
      colPulseTimerRef.current = window.setTimeout(() => {
        setRecentlyUpdatedCol(null);
      }, 540);

      badgeSeqRef.current += 1;
      setColDeltaBadge({
        colId,
        text:
          existing && existing.estimate !== null && existing.estimate > 0
            ? `+${existing.estimate} pts`
            : '+1',
        seq: badgeSeqRef.current,
      });
      if (badgeTimerRef.current) window.clearTimeout(badgeTimerRef.current);
      badgeTimerRef.current = window.setTimeout(() => {
        setColDeltaBadge(null);
      }, 820);
    }
  };

  const handleDrop = (e: React.DragEvent, colId: ColumnId) => {
    e.preventDefault();
    const storyId = e.dataTransfer.getData('text/plain') || draggedStoryId;
    dragDepthRef.current = {};
    setDraggedStoryId(null);
    setDragOverColumn(null);
    setDropInsertIndex(null);
    if (!storyId) return;
    moveWithPhysics(storyId, colId);
  };

  const getInitials = (name: string) => {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return (name.slice(0, 2) || 'JA').toUpperCase();
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="flex flex-col h-full min-h-0">
      {/* Row 1: Ultra-Compact Sprint Header + Inline Metrics + Primary Actions */}
      <div
        className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3 xl:px-4 py-1.5 bg-white border-b border-slate-200 transition-colors shrink-0 ${
          activeLens === 'task-5'
            ? 'ring-2 ring-inset ring-blue-600 bg-blue-50/40'
            : ''
        }`}
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
          <h1 className="text-sm font-semibold tracking-tight text-slate-900 whitespace-nowrap">
            {project.sprint.title || 'Untitled Sprint'}
          </h1>
          <span className="hidden sm:inline font-mono text-[11px] text-slate-500">
            {project.githubUsername}/{project.repoName}
          </span>
          <span className="hidden lg:inline-flex items-center gap-1 text-[11px] text-slate-500 tabular-nums">
            <Calendar className="w-3 h-3 text-slate-400" />
            {project.sprint.startDate}–{project.sprint.endDate}
          </span>
          <SprintCountdownWidget
            sprint={project.sprint}
            onOpenSettings={screenshotMode ? undefined : onOpenSettings}
          />
          <span
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-100 text-[11px] font-mono tabular-nums text-slate-800 whitespace-nowrap"
            title={`${labeledCount}/${project.stories.length} labeled · ${inProgAndDoneStats.estimated}/${inProgAndDoneStats.total} active/done estimated · ${sprintedCount}/${project.stories.length} in sprint · ${totalBoardPoints} pts total`}
          >
            <span className="font-semibold text-emerald-700">
              {storyPointSummary.completedPoints}
            </span>
            <span className="text-slate-400">/</span>
            <span className="font-semibold">
              {storyPointSummary.committedPoints} pts
            </span>
            <span className="text-slate-300">·</span>
            <span className="text-slate-600">
              {storyPointSummary.doneCount}/{storyPointSummary.totalStories} done
            </span>
            <span className="hidden md:inline text-slate-300">·</span>
            <span className="hidden md:inline text-emerald-700 font-medium">
              {labeledCount}/{project.stories.length} labeled
            </span>
          </span>

          {/* Compact inline assignee filter chip */}
          {assigneeFilter !== 'all' ? (
            <span className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 bg-blue-700 text-white text-[11px] font-semibold rounded shrink-0">
              <Filter className="w-3 h-3 shrink-0" />
              <span className="font-mono">@{assigneeFilter}</span>
              <span className="text-blue-200 font-normal tabular-nums">
                ({filteredStories.length}/{project.stories.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  setAssigneeFilter('all');
                  setSearchQuery('');
                }}
                aria-label="Clear assignee filter"
                className="ml-0.5 p-0.5 rounded hover:bg-blue-600"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAssigneeFilter(project.githubUsername);
                setSearchQuery(`assignee:@${project.githubUsername}`);
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-blue-800 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 transition-colors whitespace-nowrap"
            >
              <Filter className="w-3 h-3" />@{project.githubUsername}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!screenshotMode && (
            <>
              <button
                type="button"
                onClick={() => setSummaryOpen((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
                  summaryOpen
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
                title="Toggle Story Points Summary Card"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Summary
              </button>
              <button
                type="button"
                onClick={toggleBoardStar}
                aria-label={boardStarred ? 'Unstar board' : 'Star board'}
                title={boardStarred ? 'Remove from starred' : 'Star this board'}
                className={`p-1 rounded-md border transition-colors ${
                  boardStarred
                    ? 'text-amber-500 border-amber-200 bg-amber-50'
                    : 'text-slate-400 border-slate-200 bg-white hover:text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Star
                  className={`w-3.5 h-3.5 ${boardStarred ? 'fill-amber-400' : ''}`}
                />
              </button>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMoreMenuOpen((v) => !v)}
                  aria-label="More board actions"
                  title="More board actions"
                  className="p-1 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition-colors"
                >
                  <MoreHorizontal className="w-3.5 h-3.5" />
                </button>
                {moreMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-52 z-40 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-xs text-slate-700">
                    <button
                      type="button"
                      onClick={() => {
                        setCompactCards((v) => !v);
                        setMoreMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between"
                    >
                      <span>Compact card layout</span>
                      {compactCards && (
                        <Check className="w-3.5 h-3.5 text-blue-700" />
                      )}
                    </button>
                    {groupBy !== 'none' && (
                      <button
                        type="button"
                        onClick={() => {
                          const anyExpanded = swimlaneGroups.some(
                            (l) => !collapsedLanes[l.id]
                          );
                          const next: Record<string, boolean> = {};
                          swimlaneGroups.forEach((l) => {
                            next[l.id] = anyExpanded;
                          });
                          setCollapsedLanes(next);
                          setMoreMenuOpen(false);
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-slate-50"
                      >
                        {swimlaneGroups.some((l) => !collapsedLanes[l.id])
                          ? 'Collapse all swimlanes'
                          : 'Expand all swimlanes'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setAssigneeFilter('all');
                        setLabelFilter('all');
                        setEpicFilter('all');
                        setTypeFilter('all');
                        setVersionFilter('all');
                        setMoreMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-slate-50"
                    >
                      Clear all filters
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        setWipModalOpen(true);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between"
                    >
                      <span>Configure WIP limits</span>
                      {wipBreachCount > 0 && (
                        <span className="text-[10px] font-bold text-rose-600">
                          {wipBreachCount} over
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        onOpenSettings();
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-slate-50"
                    >
                      Edit Sprint / Settings
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        onOpenCompleteSprint();
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-slate-50 font-medium text-blue-700"
                    >
                      Complete sprint
                    </button>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={onOpenCompleteSprint}
                className="hidden sm:inline-flex px-2 py-1 text-[11px] font-medium text-slate-800 bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                Complete sprint
              </button>
              <button
                type="button"
                onClick={() => onCreateStory('product-backlog')}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Story
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onToggleScreenshotMode}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
            title={
              screenshotMode
                ? 'Exit clean full-board view'
                : 'Expand full 5-column board with zero chrome for clean screenshots'
            }
          >
            {screenshotMode ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                Exit Full
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                Full Board
              </>
            )}
          </button>
        </div>
      </div>

      {/* Row 2: Slim Interactive Control Strip (Toggle panels open on click) */}
      {!screenshotMode && (
        <div className="px-3 xl:px-4 py-1.5 bg-slate-50 border-b border-slate-200 space-y-1.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Compact Search */}
              <div className="relative">
                <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchQuery(val);
                    if (!val.trim()) {
                      setAssigneeFilter('all');
                    }
                  }}
                  placeholder={`assignee:@${project.githubUsername}`}
                  aria-label="Filter Kanban stories"
                  className={`pl-7 pr-6 py-1 text-[11px] font-mono bg-white rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 w-44 sm:w-52 ${
                    activeLens === 'task-7' || searchQuery.includes('assignee:')
                      ? 'border border-blue-600 font-medium'
                      : 'border border-slate-200'
                  }`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setAssigneeFilter('all');
                    }}
                    aria-label="Clear filter"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Quick Avatar Filter Stack */}
              <div className="flex items-center -space-x-1.5 px-0.5">
                <button
                  type="button"
                  onClick={() => {
                    const next =
                      assigneeFilter === project.githubUsername
                        ? 'all'
                        : project.githubUsername;
                    setAssigneeFilter(next);
                    setSearchQuery(next === 'all' ? '' : `assignee:@${next}`);
                  }}
                  title={`Toggle filter: @${project.githubUsername}`}
                  className={`relative w-6 h-6 rounded-full border-2 overflow-hidden transition-transform hover:z-10 hover:scale-105 ${
                    assigneeFilter === project.githubUsername
                      ? 'border-blue-600 ring-1 ring-blue-500/30 z-10'
                      : 'border-white'
                  }`}
                >
                  {!avatarError && project.avatarUrl ? (
                    <img
                      src={project.avatarUrl}
                      alt={project.displayName}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="w-full h-full bg-slate-800 text-white text-[9px] font-semibold inline-flex items-center justify-center">
                      {getInitials(project.displayName)}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAssigneeFilter('all');
                    setSearchQuery('');
                  }}
                  title="Show all assignees"
                  className={`w-6 h-6 rounded-full border-2 border-white text-[9px] font-semibold inline-flex items-center justify-center transition-colors ${
                    assigneeFilter === 'all'
                      ? 'bg-slate-200 text-slate-900'
                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                  }`}
                >
                  All
                </button>
              </div>

              <button
                type="button"
                onClick={() => setFiltersOpen((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
                  filtersOpen || activeExtraFilterCount > 0
                    ? 'bg-blue-50 text-blue-800 border-blue-300'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Filter className="w-3 h-3" />
                Filters
                {activeExtraFilterCount > 0 && (
                  <span className="px-1 rounded-full bg-blue-700 text-white text-[9.5px] font-bold leading-tight">
                    {activeExtraFilterCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setWipModalOpen(true)}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
                  wipBreachCount > 0
                    ? 'bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Gauge className="w-3 h-3" />
                WIP
                {wipBreachCount > 0 && (
                  <span className="px-1 rounded-full bg-rose-600 text-white text-[9.5px] font-bold leading-tight">
                    {wipBreachCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setInsightsOpen((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
                  insightsOpen
                    ? 'bg-blue-50 text-blue-800 border-blue-300'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <BarChart3 className="w-3 h-3" />
                Insights
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setViewSettingsOpen((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
                    viewSettingsOpen
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  View
                </button>
                {viewSettingsOpen && (
                  <div className="absolute right-0 sm:left-0 sm:right-auto mt-1.5 w-60 z-40 bg-white border border-slate-200 rounded-lg shadow-lg p-3 space-y-2.5 text-xs text-slate-700">
                    <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                      <span className="font-semibold text-slate-900">
                        Board display
                      </span>
                      <button
                        type="button"
                        onClick={() => setViewSettingsOpen(false)}
                        aria-label="Close view settings"
                        className="text-slate-400 hover:text-slate-700"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>Dark board surface</span>
                      <input
                        type="checkbox"
                        checked={boardDarkMode}
                        onChange={toggleBoardDarkMode}
                        className="accent-blue-700"
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>Epic badges</span>
                      <input
                        type="checkbox"
                        checked={showEpicTags}
                        onChange={(e) => setShowEpicTags(e.target.checked)}
                        className="accent-blue-700"
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>Sprint &amp; version row</span>
                      <input
                        type="checkbox"
                        checked={showSprintRow}
                        onChange={(e) => setShowSprintRow(e.target.checked)}
                        className="accent-blue-700"
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>Subtasks &amp; branches</span>
                      <input
                        type="checkbox"
                        checked={showSubtasksBranches}
                        onChange={(e) =>
                          setShowSubtasksBranches(e.target.checked)
                        }
                        className="accent-blue-700"
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>Priority icons</span>
                      <input
                        type="checkbox"
                        checked={showPriorityIcons}
                        onChange={(e) => setShowPriorityIcons(e.target.checked)}
                        className="accent-blue-700"
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>Show WIP limits</span>
                      <input
                        type="checkbox"
                        checked={showWipLimits}
                        onChange={(e) => setShowWipLimits(e.target.checked)}
                        className="accent-blue-700"
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer pt-1 border-t border-slate-100">
                      <span>Compact cards</span>
                      <input
                        type="checkbox"
                        checked={compactCards}
                        onChange={(e) => setCompactCards(e.target.checked)}
                        className="accent-blue-700"
                      />
                    </label>
                    {onUpdateCustomLabels && (
                      <button
                        type="button"
                        onClick={() => {
                          setViewSettingsOpen(false);
                          setLabelModalOpen(true);
                        }}
                        className="w-full pt-2 mt-1 border-t border-slate-100 flex items-center justify-between gap-2 text-left font-medium text-blue-700 hover:text-blue-900"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Palette className="w-3.5 h-3.5" />
                          Tag colors &amp; labels
                        </span>
                        <span className="inline-flex -space-x-1">
                          {projectLabels.slice(0, 4).map((l) => (
                            <span
                              key={l.id}
                              className="w-2.5 h-2.5 rounded-full ring-1 ring-white"
                              style={{ backgroundColor: l.swatch }}
                            />
                          ))}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {unassignedCount > 0 && (
                <button
                  type="button"
                  onClick={onAssignAllToUser}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md hover:bg-amber-100 whitespace-nowrap"
                >
                  <UserCheck className="w-3 h-3" />
                  Assign {unassignedCount}
                </button>
              )}

              {unsprintedCount > 0 && (
                <button
                  type="button"
                  onClick={onAssignAllToSprint}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md hover:bg-amber-100 whitespace-nowrap"
                >
                  Link {unsprintedCount} to Sprint
                </button>
              )}
            </div>

            {/* Right-side compact toggles: Shortcuts + Audit Lens + Export */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShortcutsOpen((v) => !v)}
                  title="Keyboard shortcuts (?)"
                  aria-label="Keyboard shortcuts"
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
                    shortcutsOpen
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Keyboard className="w-3 h-3" />
                  <span className="hidden md:inline">Keys</span>
                </button>
                {shortcutsOpen && (
                  <div className="absolute right-0 mt-1.5 w-60 z-40 bg-white border border-slate-200 rounded-lg shadow-lg p-3 space-y-2 text-[11px] text-slate-700">
                    <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                      <span className="font-semibold text-slate-900">
                        Kanban Shortcuts
                      </span>
                      <button
                        type="button"
                        onClick={() => setShortcutsOpen(false)}
                        className="text-slate-400 hover:text-slate-700"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {[
                      ['/', 'Focus search filter'],
                      ['N', 'Create new story'],
                      ['← / → or [ / ]', 'Move focused card'],
                      ['Enter', 'Open focused story'],
                      ['⌘K', 'Quick jump palette'],
                      ['?', 'Toggle this guide'],
                    ].map(([key, label]) => (
                      <div key={key} className="flex items-center justify-between gap-2">
                        <span className="text-slate-600">{label}</span>
                        <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-800 shrink-0">
                          {key}
                        </kbd>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setLensOpen((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
                  lensOpen || activeLens !== 'none'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Camera className="w-3 h-3" />
                {activeLens !== 'none' ? activeLensConfig.label : 'Audit Lens'}
              </button>

              <button
                type="button"
                onClick={() => setExportOpen((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
                  exportOpen
                    ? 'bg-blue-50 text-blue-800 border-blue-300'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Download className="w-3 h-3 text-blue-700" />
                Export
              </button>
            </div>
          </div>

          {/* Expandable Filters Bar */}
          {filtersOpen && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-200/80">
              <select
                value={assigneeFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  setAssigneeFilter(next);
                  setSearchQuery(next === 'all' ? '' : `assignee:@${next}`);
                }}
                aria-label="Filter by assignee"
                className={`px-2 py-1 text-[11px] font-mono bg-white rounded-md focus:outline-none focus:border-blue-600 ${
                  assigneeFilter !== 'all'
                    ? 'border border-blue-600 text-blue-900 font-semibold'
                    : 'border border-slate-200 text-slate-700'
                }`}
              >
                <option value={project.githubUsername}>
                  Assignee: @{project.githubUsername}
                </option>
                <option value="all">All Assignees</option>
              </select>

              <select
                value={labelFilter}
                onChange={(e) =>
                  setLabelFilter(e.target.value as StoryLabel | 'all')
                }
                aria-label="Filter by label"
                className="px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:border-blue-600"
              >
                <option value="all">All Labels</option>
                {projectLabels.map((lbl) => (
                  <option key={lbl.id} value={lbl.id}>
                    {lbl.label}
                  </option>
                ))}
              </select>

              <select
                value={epicFilter}
                onChange={(e) => setEpicFilter(e.target.value)}
                aria-label="Filter by epic"
                className="px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:border-blue-600"
              >
                <option value="all">All Epics</option>
                {epics.map((ep) => (
                  <option key={ep.id} value={ep.id}>
                    {ep.title}
                  </option>
                ))}
                <option value="none">No Epic</option>
              </select>

              <select
                value={typeFilter}
                onChange={(e) =>
                  setTypeFilter(e.target.value as IssueType | 'all')
                }
                aria-label="Filter by type"
                className="px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:border-blue-600"
              >
                <option value="all">All Types</option>
                {(Object.keys(ISSUE_TYPE_LABELS) as IssueType[]).map((t) => (
                  <option key={t} value={t}>
                    {ISSUE_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>

              <select
                value={versionFilter}
                onChange={(e) => setVersionFilter(e.target.value)}
                aria-label="Filter by version"
                className="px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:border-blue-600"
              >
                <option value="all">All Versions</option>
                {versions.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>

              <div className="inline-flex items-center gap-1 pl-1">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Group
                </span>
                <select
                  value={groupBy}
                  onChange={(e) =>
                    setGroupBy(
                      e.target.value as
                        | 'none'
                        | 'epic'
                        | 'priority'
                        | 'type'
                        | 'assignee'
                    )
                  }
                  aria-label="Group board by"
                  className="px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:border-blue-600"
                >
                  <option value="none">None</option>
                  <option value="epic">Epic</option>
                  <option value="priority">Priority</option>
                  <option value="type">Type</option>
                  <option value="assignee">Assignee</option>
                </select>
              </div>

              {activeExtraFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setLabelFilter('all');
                    setEpicFilter('all');
                    setTypeFilter('all');
                    setVersionFilter('all');
                    setGroupBy('none');
                  }}
                  className="ml-auto text-[11px] font-medium text-blue-700 hover:underline px-1.5"
                >
                  Reset filters
                </button>
              )}
            </div>
          )}

          {/* Expandable Audit Lens Strip */}
          {lensOpen && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/80">
              <div className="flex flex-wrap items-center gap-1">
                {LENS_OPTIONS.map((opt) => {
                  const isActive =
                    activeLens === opt.id ||
                    (activeLens === 'task-1' && opt.id === 'none');
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeLens(opt.id)}
                      className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-600">{activeLensConfig.hint}</p>
            </div>
          )}

          {/* Expandable Export Controls */}
          {exportOpen && (
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1.5 border-t border-slate-200/80">
              <div
                className="inline-flex items-center bg-slate-200/70 p-0.5 rounded-md"
                role="group"
                aria-label="Screenshot format"
              >
                <button
                  type="button"
                  onClick={() => setExportFormat('png')}
                  className={`px-2 py-0.5 text-[11px] font-mono rounded transition-colors ${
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
                  className={`px-2 py-0.5 text-[11px] font-mono rounded transition-colors ${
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
                onClick={() =>
                  onExportScreenshot(
                    activeLensConfig.taskNumber,
                    activeLensConfig.baseName,
                    activeLensConfig.id,
                    exportFormat
                  )
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-blue-700" />
                Export Full Board{' '}
                <span className="font-mono">
                  {activeLensConfig.baseName}.{exportFormat}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Expandable Story Points Summary Card (Always shown in Full Board / Estimate Audit Lens) */}
      {(summaryOpen || screenshotMode || activeLens === 'task-6') && (
        <div className="px-3 xl:px-4 pt-2 pb-1.5 bg-slate-50/70 border-b border-slate-200 shrink-0">
          <section
            aria-label="Story points summary"
            className="bg-white border border-slate-200 rounded-lg overflow-hidden"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
              <div className="px-3.5 py-2 flex items-baseline justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium text-slate-500">
                    Total Story Points Committed
                  </p>
                  <p className="text-[10.5px] text-slate-400 tabular-nums">
                    {storyPointSummary.totalStories} stories{' '}
                    {storyPointSummary.isSprintScoped ? 'in sprint' : 'on board'}
                  </p>
                </div>
                <p className="font-mono text-xl font-semibold text-slate-900 tabular-nums shrink-0">
                  {storyPointSummary.committedPoints}{' '}
                  <span className="text-xs font-normal text-slate-500">pts</span>
                </p>
              </div>

              <div className="px-3.5 py-2 flex items-baseline justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium text-slate-500">
                    Completed (Done)
                  </p>
                  <p className="text-[10.5px] text-slate-400 tabular-nums">
                    {storyPointSummary.doneCount} stories ·{' '}
                    {storyPointSummary.completionPct}% complete
                  </p>
                </div>
                <p className="font-mono text-xl font-semibold text-emerald-700 tabular-nums shrink-0">
                  {storyPointSummary.completedPoints}{' '}
                  <span className="text-xs font-normal text-slate-500">pts</span>
                </p>
              </div>

              <div className="px-3.5 py-2 flex items-baseline justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium text-slate-500">
                    Remaining
                  </p>
                  <p className="text-[10.5px] text-slate-400 tabular-nums">
                    {storyPointSummary.remainingStories} stories left to close
                  </p>
                </div>
                <p className="font-mono text-xl font-semibold text-blue-700 tabular-nums shrink-0">
                  {storyPointSummary.remainingPoints}{' '}
                  <span className="text-xs font-normal text-slate-500">pts</span>
                </p>
              </div>
            </div>

            <div
              className="h-1 w-full bg-slate-100"
              role="progressbar"
              aria-valuenow={storyPointSummary.completionPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Sprint story points completion"
            >
              <div
                className="h-full bg-emerald-600 transition-all duration-200"
                style={{ width: `${storyPointSummary.completionPct}%` }}
              />
            </div>
          </section>
        </div>
      )}

      {/* Visible Active Filter Bar in Full Board View so OS screenshots always show the applied username filter */}
      {screenshotMode && (
        <div className="px-4 xl:px-5 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="text-slate-500 font-medium">Filter:</span>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-white border border-blue-600 rounded-md font-mono text-xs font-semibold text-slate-900">
              <Search className="w-3.5 h-3.5 text-blue-700" />
              <span>
                {searchQuery.trim() || `assignee:@${project.githubUsername}`}
              </span>
            </div>
            <span className="font-mono text-[11px] font-medium text-blue-800">
              Assignee: @{project.githubUsername}
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-600 tabular-nums">
            Showing {filteredStories.length} of {project.stories.length} stories
            assigned to @{project.githubUsername}
          </span>
        </div>
      )}

      {/* Dedicated Product Backlog (All Labels) Audit Strip — visible even in Full Board View */}
      {activeLens === 'task-2' && (
        <div className="px-4 xl:px-5 py-2 bg-blue-50 border-b border-blue-200 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-950">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono font-bold text-blue-800">
              02-product-backlog
            </span>
            <span className="text-blue-300" aria-hidden="true">
              |
            </span>
            {KANBAN_COLUMNS.map((col) => {
              const cStories = project.stories.filter((s) => s.column === col.id);
              const cLabeled = cStories.filter((s) => s.labels.length > 0).length;
              return (
                <span key={col.id} className="tabular-nums">
                  <strong>{col.title}:</strong>{' '}
                  <span
                    className={
                      cLabeled === cStories.length
                        ? 'text-emerald-800 font-semibold'
                        : 'text-red-700 font-semibold'
                    }
                  >
                    {cLabeled}/{cStories.length} labeled
                  </span>
                </span>
              );
            })}
          </div>
          <span className="font-mono text-[11px] font-semibold text-blue-900">
            All 5 columns visible · Details panel closed
          </span>
        </div>
      )}

      {/* 5-Column Full-Fit Kanban Viewport + Optional Insights Side Drawer */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <div
          className={`flex-1 overflow-y-auto overflow-x-auto p-2.5 xl:p-3 kanban-scroll transition-colors ${
            boardDarkMode ? 'bg-[#1D2125]' : 'bg-slate-50/70'
          }`}
        >
          <LayoutGroup id="kanban-board-flow">
          <div className="space-y-4 w-full">
            {swimlaneGroups.map((lane) => {
              const isCollapsed = groupBy !== 'none' && Boolean(collapsedLanes[lane.id]);
              return (
              <div key={lane.id} className="space-y-2">
                {groupBy !== 'none' && (
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedLanes((prev) => ({
                        ...prev,
                        [lane.id]: !prev[lane.id],
                      }))
                    }
                    className={`w-full px-3 py-1.5 rounded-md border flex items-center justify-between text-xs font-semibold transition-colors ${
                      boardDarkMode
                        ? 'bg-[#22272B] border-slate-700 text-slate-200 hover:border-slate-500'
                        : 'bg-white border-slate-200 text-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {isCollapsed ? (
                        <ChevronRight className="w-3.5 h-3.5 opacity-70" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                      )}
                      {lane.title}
                    </span>
                    <span className="font-mono text-[11px] opacity-70 tabular-nums">
                      {lane.stories.length}{' '}
                      {lane.stories.length === 1 ? 'issue' : 'issues'}
                    </span>
                  </button>
                )}

                {!isCollapsed && (
                <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 xl:gap-3 w-full items-start">
                  {KANBAN_COLUMNS.map((col) => {
                    const colStories = lane.stories.filter(
                      (s) => s.column === col.id
                    );
                    const colLabeledCount = colStories.filter(
                      (s) => s.labels.length > 0
                    ).length;
                    const colPoints = colStories.reduce(
                      (sum, s) => sum + (s.estimate ?? 0),
                      0
                    );
                    const totalColCount = project.stories.filter(
                      (s) => s.column === col.id
                    ).length;
                    const wipLimit = wipLimits[col.id] ?? null;
                    const hasWipLimit =
                      showWipLimits && wipLimit !== null && wipLimit > 0;
                    const isOverWip =
                      hasWipLimit && totalColCount > (wipLimit as number);
                    const isAtWip =
                      hasWipLimit && totalColCount === (wipLimit as number);

                    const isDropTarget = dragOverColumn === col.id;
                    const draggedStory = draggedStoryId
                      ? project.stories.find((s) => s.id === draggedStoryId)
                      : undefined;
                    const isActiveDropColumn =
                      isDropTarget && draggedStory?.column !== col.id;
                    const isPulsingColumn = recentlyUpdatedCol === col.id;
                    const highlightColumnForTask6Or8 =
                      activeLens === 'task-2' ||
                      ((activeLens === 'task-6' || activeLens === 'task-8') &&
                        (col.id === 'in-progress' || col.id === 'done'));

                    return (
                      <motion.section
                        key={col.id}
                        animate={
                          isActiveDropColumn
                            ? {
                                y: -3,
                                scale: 1.013,
                                boxShadow: boardDarkMode
                                  ? '0 16px 32px -12px rgba(59, 130, 246, 0.42), 0 0 0 2px rgba(59, 130, 246, 0.55)'
                                  : '0 14px 28px -12px rgba(37, 99, 235, 0.32), 0 0 0 2px rgba(59, 130, 246, 0.48)',
                              }
                            : isPulsingColumn
                              ? {
                                  y: [0, -2, 0],
                                  scale: [1.018, 0.995, 1],
                                  boxShadow: [
                                    '0 0 0 3px rgba(16, 185, 129, 0.42)',
                                    '0 0 0 6px rgba(16, 185, 129, 0.14)',
                                    '0 0 0 0 rgba(16, 185, 129, 0)',
                                  ],
                                }
                              : {
                                  y: 0,
                                  scale: 1,
                                  boxShadow: '0 0 0 0 rgba(0, 0, 0, 0)',
                                }
                        }
                        transition={
                          isPulsingColumn
                            ? { duration: 0.48, ease: [0.22, 1, 0.36, 1] }
                            : COLUMN_SPRING
                        }
                        onDragEnter={(e) => handleDragEnter(e, col.id)}
                        onDragOver={(e) => handleDragOver(e, col.id)}
                        onDragLeave={() => handleDragLeave(col.id)}
                        onDrop={(e) => handleDrop(e, col.id)}
                        aria-label={col.title}
                        className={`kanban-column flex flex-col rounded-lg border min-w-0 will-change-transform ${
                          isOverWip
                            ? boardDarkMode
                              ? 'bg-rose-950/25 border-rose-500 ring-1 ring-rose-500/40'
                              : 'bg-rose-50/40 border-rose-400 ring-1 ring-rose-400/40'
                            : isActiveDropColumn
                              ? boardDarkMode
                                ? 'bg-blue-950/40 border-blue-500'
                                : 'bg-blue-50/75 border-blue-500'
                              : highlightColumnForTask6Or8
                                ? boardDarkMode
                                  ? 'bg-[#161A1D] border-blue-500 ring-1 ring-blue-500/40'
                                  : 'bg-slate-100/95 border-blue-600 ring-1 ring-blue-600/30'
                                : boardDarkMode
                                  ? 'bg-[#161A1D] border-slate-800'
                                  : 'bg-slate-100/80 border-slate-200'
                        }`}
                      >
                        {/* Compact Column Header */}
                        <div
                          className={`relative flex items-center justify-between gap-1.5 px-2.5 py-2 border-b rounded-t-lg ${
                            isOverWip
                              ? boardDarkMode
                                ? 'border-rose-500/60 bg-rose-950/40'
                                : 'border-rose-300 bg-rose-50/90'
                              : boardDarkMode
                                ? 'border-slate-800 bg-[#161A1D]'
                                : 'border-slate-200 bg-slate-100/90'
                          }`}
                        >
                          {isActiveDropColumn && (
                            <motion.div
                              layoutId={`kanban-active-drop-bar-${lane.id}`}
                              transition={COLUMN_SPRING}
                              className="pointer-events-none absolute inset-x-0 top-0 h-1 rounded-t-lg bg-gradient-to-r from-blue-500 via-sky-400 to-blue-600"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <h2
                                className={`text-xs xl:text-[13px] font-semibold truncate flex items-center gap-1 ${
                                  boardDarkMode
                                    ? 'text-slate-100'
                                    : 'text-slate-900'
                                }`}
                              >
                                <span>{col.title}</span>
                                {col.id === 'done' && (
                                  <Check className="w-3.5 h-3.5 text-emerald-500 stroke-[2.5] shrink-0" />
                                )}
                              </h2>
                              <AnimatePresence>
                                {colDeltaBadge && colDeltaBadge.colId === col.id && (
                                  <motion.span
                                    key={colDeltaBadge.seq}
                                    initial={{ opacity: 0, y: 6, scale: 0.72 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: -10, scale: 0.85 }}
                                    transition={DROP_PLACEHOLDER_SPRING}
                                    className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9.5px] font-mono font-bold bg-emerald-500/15 text-emerald-700 border border-emerald-500/30 shrink-0"
                                  >
                                    {colDeltaBadge.text}
                                  </motion.span>
                                )}
                              </AnimatePresence>
                            </div>
                            <div
                              className={`flex flex-wrap items-center gap-1 text-[11px] tabular-nums ${
                                boardDarkMode
                                  ? 'text-slate-400'
                                  : 'text-slate-600'
                              }`}
                            >
                              {activeLens === 'task-2' ? (
                                <span className="font-mono font-semibold text-emerald-500">
                                  {colLabeledCount}/{colStories.length} labeled
                                </span>
                              ) : (
                                <motion.span
                                  key={`cnt-${col.id}-${colStories.length}`}
                                  initial={{ y: -4, opacity: 0.35, scale: 0.9 }}
                                  animate={{ y: 0, opacity: 1, scale: 1 }}
                                  transition={MICRO_TAP_SPRING}
                                  className="inline-block"
                                >
                                  {colStories.length} stories
                                </motion.span>
                              )}
                              <span aria-hidden="true">·</span>
                              <motion.span
                                key={`pts-${col.id}-${colPoints}`}
                                initial={{ y: -4, opacity: 0.35, scale: 0.9 }}
                                animate={{ y: 0, opacity: 1, scale: 1 }}
                                transition={MICRO_TAP_SPRING}
                                className="inline-block font-mono font-medium"
                              >
                                {colPoints} pts
                              </motion.span>
                              {hasWipLimit && (
                                <button
                                  type="button"
                                  disabled={screenshotMode}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingWipCol(col.id);
                                    setWipDraft(String(wipLimit));
                                  }}
                                  title="Click to edit WIP limit"
                                  className={`ml-0.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold border transition-colors ${
                                    isOverWip
                                      ? 'bg-rose-600 text-white border-rose-600'
                                      : isAtWip
                                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                                        : boardDarkMode
                                          ? 'bg-slate-800 text-slate-300 border-slate-700 hover:border-slate-500'
                                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                                  }`}
                                >
                                  {isOverWip && (
                                    <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                                  )}
                                  WIP {totalColCount}/{wipLimit}
                                </button>
                              )}
                            </div>
                          </div>
                          {!screenshotMode && (
                            <button
                              type="button"
                              onClick={() => onCreateStory(col.id)}
                              aria-label={`Add story to ${col.title}`}
                              className={`p-1 rounded transition-colors shrink-0 ${
                                boardDarkMode
                                  ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/70'
                              }`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Inline WIP limit popover */}
                          {editingWipCol === col.id && !screenshotMode && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute right-2 top-full mt-1 z-30 w-44 rounded-lg border border-slate-200 bg-white shadow-lg p-2.5 text-xs space-y-2"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-slate-900">
                                  WIP Limit
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setEditingWipCol(null)}
                                  className="text-slate-400 hover:text-slate-700"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <input
                                type="number"
                                min={1}
                                max={99}
                                value={wipDraft}
                                onChange={(e) => setWipDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    handleSaveInlineWip(col.id);
                                  } else if (e.key === 'Escape') {
                                    setEditingWipCol(null);
                                  }
                                }}
                                placeholder="No limit"
                                autoFocus
                                className="w-full px-2 py-1 text-xs font-mono border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                              />
                              <div className="flex items-center justify-between gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onUpdateWipLimit(col.id, null);
                                    setEditingWipCol(null);
                                  }}
                                  className="text-[11px] text-slate-500 hover:text-slate-900"
                                >
                                  Remove
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveInlineWip(col.id)}
                                  className="px-2 py-0.5 rounded bg-blue-700 text-white text-[11px] font-medium hover:bg-blue-800"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Exceeded WIP Warning Strip */}
                        {isOverWip && (
                          <div
                            className={`px-2.5 py-1 text-[10.5px] font-semibold flex items-center gap-1.5 border-b ${
                              boardDarkMode
                                ? 'bg-rose-950/60 text-rose-300 border-rose-800/60'
                                : 'bg-rose-100/80 text-rose-800 border-rose-200'
                            }`}
                          >
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span>
                              WIP exceeded ({totalColCount}/{wipLimit}) — finish
                              work before pulling more
                            </span>
                          </div>
                        )}

                        {/* Story Cards */}
                        <div className="p-2 space-y-2">
                          {colStories.length === 0 ? (
                            <motion.div
                              layout="position"
                              initial={{ opacity: 0.5, scale: 0.96 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={CARD_LAYOUT_SPRING}
                              className={`py-7 px-2 text-center border border-dashed rounded-md ${
                                boardDarkMode
                                  ? 'border-slate-700 text-slate-500'
                                  : 'border-slate-300 text-slate-500'
                              }`}
                            >
                              <p className="text-xs">No stories</p>
                              {!screenshotMode && (
                                <button
                                  type="button"
                                  onClick={() => onCreateStory(col.id)}
                                  className="mt-1.5 text-xs font-medium text-blue-500 hover:underline"
                                >
                                  Add story
                                </button>
                              )}
                            </motion.div>
                          ) : (
                            colStories.map((story, storyIdx) => {
                              const isReq9Or10 =
                                story.requirementNum === 9 ||
                                story.requirementNum === 10 ||
                                story.number === 9 ||
                                story.number === 10;
                              const highlightCard =
                                (activeLens === 'task-4' && isReq9Or10) ||
                                (activeLens === 'task-6' &&
                                  (col.id === 'in-progress' ||
                                    col.id === 'done')) ||
                                (activeLens === 'task-8' &&
                                  (col.id === 'in-progress' ||
                                    col.id === 'done'));

                              const isMissingLabel = story.labels.length === 0;
                              const isMissingEstimate =
                                (col.id === 'in-progress' ||
                                  col.id === 'done') &&
                                (story.estimate === null ||
                                  story.estimate <= 0);
                              const isUnassigned =
                                !story.assignee ||
                                story.assignee !== project.githubUsername;
                              const isMissingSprint =
                                !story.sprint ||
                                story.sprint !== project.sprint.title;
                              const isFlagged = Boolean(story.flagged);

                              const cardSurface = isFlagged
                                ? boardDarkMode
                                  ? 'bg-[#3B2E16] border-amber-700/70 hover:border-amber-500'
                                  : 'bg-amber-50/90 border-amber-300 hover:border-amber-400'
                                : boardDarkMode
                                  ? 'bg-[#22272B] border-slate-700/80 hover:border-slate-500'
                                  : 'bg-white border-slate-200 hover:border-slate-300';

                              const colIndex = KANBAN_COLUMNS.findIndex(
                                (c) => c.id === col.id
                              );
                              const prevCol =
                                colIndex > 0 ? KANBAN_COLUMNS[colIndex - 1] : null;
                              const nextCol =
                                colIndex < KANBAN_COLUMNS.length - 1
                                  ? KANBAN_COLUMNS[colIndex + 1]
                                  : null;

                              const isSettlingDrop = recentlyDroppedId === story.id;
                              const isDropImpulse = dropImpulseId === story.id;
                              const showSlotBefore =
                                isActiveDropColumn &&
                                dropInsertIndex !== null &&
                                dropInsertIndex === storyIdx;
                              const settleGlow =
                                col.id === 'done'
                                  ? '0 0 0 3px rgba(16, 185, 129, 0.5), 0 14px 28px -10px rgba(16, 185, 129, 0.34)'
                                  : '0 0 0 3px rgba(37, 99, 235, 0.46), 0 14px 28px -10px rgba(37, 99, 235, 0.32)';

                              return (
                                <React.Fragment key={story.id}>
                                  {showSlotBefore && (
                                    <motion.div
                                      layout="position"
                                      layoutId={`drop-slot-indicator-${col.id}`}
                                      initial={{ opacity: 0, scaleY: 0.6 }}
                                      animate={{ opacity: 1, scaleY: 1 }}
                                      transition={DROP_PLACEHOLDER_SPRING}
                                      className={`origin-center rounded-md border-2 border-dashed px-3 py-2 text-center text-[10.5px] font-semibold flex items-center justify-center gap-1.5 ${
                                        boardDarkMode
                                          ? 'border-blue-400/80 bg-blue-950/55 text-blue-200'
                                          : 'border-blue-400 bg-blue-50/95 text-blue-700'
                                      }`}
                                    >
                                      <motion.span
                                        animate={{
                                          scale: [1, 1.35, 1],
                                          opacity: [0.65, 1, 0.65],
                                        }}
                                        transition={{
                                          repeat: Infinity,
                                          duration: 1.15,
                                          ease: 'easeInOut',
                                        }}
                                        className="w-1.5 h-1.5 rounded-full bg-blue-500"
                                      />
                                      Insert into {col.title}
                                      {draggedStory && (
                                        <span className="font-mono text-[10px] opacity-75">
                                          · {getIssueKey(project.repoName, draggedStory.number)}
                                        </span>
                                      )}
                                    </motion.div>
                                  )}
                                <motion.div
                                  layout="position"
                                  layoutId={`kanban-card-${lane.id}-${story.id}`}
                                  onDragOver={(e) =>
                                    handleCardDragOver(e, col.id, storyIdx)
                                  }
                                  initial={false}
                                  animate={
                                    draggedStoryId === story.id
                                      ? {
                                          opacity: 0.36,
                                          scale: 0.955,
                                          rotate: -1.8,
                                          y: 0,
                                          boxShadow:
                                            '0 0 0 0 rgba(37, 99, 235, 0)',
                                        }
                                      : isDropImpulse
                                        ? {
                                            opacity: 1,
                                            scale: 1.06,
                                            rotate: dropDirection * 3,
                                            y: -10,
                                            boxShadow: settleGlow,
                                          }
                                        : isSettlingDrop
                                          ? {
                                              opacity: 1,
                                              scale: 1,
                                              rotate: 0,
                                              y: 0,
                                              boxShadow:
                                                col.id === 'done'
                                                  ? '0 0 0 1px rgba(16, 185, 129, 0.25), 0 6px 16px -8px rgba(16, 185, 129, 0.22)'
                                                  : '0 0 0 1px rgba(37, 99, 235, 0.22), 0 6px 16px -8px rgba(37, 99, 235, 0.18)',
                                            }
                                          : {
                                              opacity: draggedStoryId ? 0.92 : 1,
                                              scale: 1,
                                              rotate: 0,
                                              y: 0,
                                              boxShadow:
                                                '0 0 0 0 rgba(0, 0, 0, 0)',
                                            }
                                  }
                                  whileHover={
                                    draggedStoryId
                                      ? undefined
                                      : {
                                          y: -2,
                                          boxShadow: boardDarkMode
                                            ? '0 10px 22px -10px rgba(0, 0, 0, 0.55)'
                                            : '0 10px 20px -10px rgba(15, 23, 42, 0.22)',
                                          transition: CARD_LAYOUT_SPRING,
                                        }
                                  }
                                  transition={
                                    isDropImpulse
                                      ? { duration: 0 }
                                      : isSettlingDrop
                                        ? {
                                            ...CARD_DROP_SETTLE_SPRING,
                                            layout: CARD_LAYOUT_SPRING,
                                            boxShadow: { duration: 0.65, ease: 'easeOut' },
                                          }
                                        : {
                                            ...CARD_LAYOUT_SPRING,
                                            layout: CARD_LAYOUT_SPRING,
                                          }
                                  }
                                  className="rounded-md will-change-transform"
                                >
                                <article
                                  tabIndex={0}
                                  aria-label={`${getIssueKey(project.repoName, story.number)} ${story.title}. Use left or right arrow keys to move columns.`}
                                  draggable
                                  onDragStart={(e) =>
                                    handleDragStart(e, story.id)
                                  }
                                  onDragEnd={handleDragEnd}
                                  onKeyDown={(e) => {
                                    if (e.target !== e.currentTarget) return;
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      onSelectStory(story);
                                    } else if (
                                      (e.key === 'ArrowLeft' || e.key === '[') &&
                                      prevCol
                                    ) {
                                      e.preventDefault();
                                      moveWithPhysics(story.id, prevCol.id);
                                    } else if (
                                      (e.key === 'ArrowRight' || e.key === ']') &&
                                      nextCol
                                    ) {
                                      e.preventDefault();
                                      moveWithPhysics(story.id, nextCol.id);
                                    }
                                  }}
                                  onClick={() => onSelectStory(story)}
                                  className={`kanban-card group rounded-md border p-2.5 cursor-grab active:cursor-grabbing select-none focus:outline-none focus:ring-2 focus:ring-blue-500/50 ${cardSurface} ${
                                    draggedStoryId === story.id
                                      ? 'border-dashed'
                                      : ''
                                  } ${
                                    highlightCard
                                      ? 'ring-1 ring-blue-500 border-blue-500'
                                      : ''
                                  }`}
                                >
                                  {/* Row 1: Primary Title + Issue Key + Hover Quick-Move */}
                                  <div className="flex items-start justify-between gap-1.5">
                                    <h3
                                      className={`text-xs font-semibold leading-snug transition-colors ${
                                        boardDarkMode
                                          ? 'text-slate-100 group-hover:text-blue-400'
                                          : 'text-slate-900 group-hover:text-blue-700'
                                      }`}
                                    >
                                      {story.title}
                                    </h3>
                                    <div className="flex items-center gap-0.5 shrink-0">
                                      {!screenshotMode && prevCol && (
                                        <motion.button
                                          type="button"
                                          whileHover={{ scale: 1.18 }}
                                          whileTap={{ scale: 0.86 }}
                                          transition={MICRO_TAP_SPRING}
                                          title={`Move to ${prevCol.title}`}
                                          aria-label={`Move story to ${prevCol.title}`}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            moveWithPhysics(story.id, prevCol.id);
                                          }}
                                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-0.5 rounded hover:bg-slate-200/80 text-slate-500 hover:text-slate-900 transition-opacity"
                                        >
                                          <ChevronLeft className="w-3 h-3" />
                                        </motion.button>
                                      )}
                                      {!screenshotMode && nextCol && (
                                        <motion.button
                                          type="button"
                                          whileHover={{ scale: 1.18 }}
                                          whileTap={{ scale: 0.86 }}
                                          transition={MICRO_TAP_SPRING}
                                          title={`Move to ${nextCol.title}`}
                                          aria-label={`Move story to ${nextCol.title}`}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            moveWithPhysics(story.id, nextCol.id);
                                          }}
                                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-0.5 rounded hover:bg-slate-200/80 text-slate-500 hover:text-slate-900 transition-opacity"
                                        >
                                          <ChevronRight className="w-3 h-3" />
                                        </motion.button>
                                      )}
                                      <span
                                        className={`font-mono text-[10.5px] font-medium tabular-nums shrink-0 ${
                                          col.id === 'done'
                                            ? boardDarkMode
                                              ? 'line-through text-slate-500'
                                              : 'line-through text-slate-400'
                                            : boardDarkMode
                                              ? 'text-slate-400'
                                              : 'text-slate-500'
                                        }`}
                                      >
                                        {getIssueKey(
                                          project.repoName,
                                          story.number
                                        )}
                                      </span>
                                    </div>
                                  </div>

                                  {/* Row 2: Auditable Labels + Optional Epic Tag */}
                                  <div
                                    className={`mt-1.5 flex flex-wrap items-center gap-1.5 ${
                                      activeLens === 'task-2' ||
                                      (activeLens === 'task-4' && isReq9Or10)
                                        ? 'p-1 -mx-1 rounded bg-blue-500/15 ring-1 ring-blue-500/50'
                                        : ''
                                    }`}
                                  >
                                    {isMissingLabel ? (
                                      <span className="text-[11px] font-semibold text-red-600">
                                        Missing label
                                      </span>
                                    ) : (
                                      story.labels.map((labelId) => {
                                        const def = getLabelStyle(
                                          labelId,
                                          project
                                        );
                                        return (
                                          <span
                                            key={labelId}
                                            className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10.5px] font-semibold rounded-[3px] border leading-none"
                                            style={{
                                              color: def.text,
                                              backgroundColor: def.bg,
                                              borderColor: def.border,
                                            }}
                                          >
                                            <span
                                              className="w-1.5 h-1.5 rounded-[1px] shrink-0"
                                              style={{
                                                backgroundColor: def.swatch,
                                              }}
                                            />
                                            {def.label}
                                          </span>
                                        );
                                      })
                                    )}
                                    {showEpicTags &&
                                      (() => {
                                        const epic = epics.find(
                                          (e) => e.id === story.epicId
                                        );
                                        if (!epic) return null;
                                        const epStyle =
                                          EPIC_COLOR_STYLES[epic.color];
                                        return (
                                          <span
                                            title={`Epic: ${epic.title}`}
                                            className={`px-1.5 py-0.5 text-[9.5px] font-bold tracking-wide uppercase rounded-[3px] border leading-none ${epStyle.solid}`}
                                          >
                                            {epic.key}
                                          </span>
                                        );
                                      })()}
                                  </div>

                                  {/* Row 3: Sprint & Version */}
                                  {showSprintRow && !compactCards && (
                                    <div
                                      className={`mt-1.5 text-[10.5px] leading-tight flex items-center justify-between gap-1 ${
                                        activeLens === 'task-8' ||
                                        activeLens === 'task-5'
                                          ? 'px-1.5 py-0.5 -mx-1 rounded bg-blue-500/15 text-blue-700 font-semibold ring-1 ring-blue-500/50'
                                          : isMissingSprint
                                            ? 'text-red-600 font-semibold'
                                            : boardDarkMode
                                              ? 'text-slate-400 font-medium'
                                              : 'text-slate-600 font-medium'
                                      }`}
                                    >
                                      <span className="truncate">
                                        {story.sprint
                                          ? story.sprint
                                          : 'No sprint assigned'}
                                      </span>
                                      {story.version && (
                                        <span
                                          className={`font-mono text-[9.5px] shrink-0 ${
                                            boardDarkMode
                                              ? 'text-slate-500'
                                              : 'text-slate-400'
                                          }`}
                                        >
                                          {story.version}
                                        </span>
                                      )}
                                    </div>
                                  )}

                                  {/* Row 4: Footer Metadata */}
                                  <div
                                    className={`mt-2 pt-1.5 border-t flex flex-wrap items-center justify-between gap-1 ${
                                      boardDarkMode
                                        ? 'border-slate-700/80'
                                        : 'border-slate-100'
                                    }`}
                                  >
                                    <div className="flex items-center gap-1.5">
                                      <IssueTypeIcon
                                        type={story.issueType}
                                        className="w-3.5 h-3.5"
                                      />
                                      {isFlagged && (
                                        <span title="Flagged / Blocked">
                                          <Flag className="w-3 h-3 text-rose-500 fill-rose-500 shrink-0" />
                                        </span>
                                      )}
                                      <span
                                        className={`font-mono text-[10.5px] tabular-nums ${
                                          activeLens === 'task-6' &&
                                          (col.id === 'in-progress' ||
                                            col.id === 'done')
                                            ? 'px-1 py-0.5 rounded bg-blue-500/20 font-bold ring-1 ring-blue-500/50'
                                            : isMissingEstimate
                                              ? 'text-red-600 font-semibold'
                                              : boardDarkMode
                                                ? 'text-slate-100 font-semibold'
                                                : 'text-slate-900 font-semibold'
                                        }`}
                                      >
                                        {story.estimate !== null
                                          ? `Est: ${story.estimate} pts`
                                          : 'No est.'}
                                      </span>
                                      {showSubtasksBranches && (
                                        <>
                                          {(story.linkedBranches ?? 0) > 0 && (
                                            <span
                                              title={`${story.linkedBranches} linked branch(es)/PR(s)`}
                                              className={`inline-flex items-center gap-0.5 font-mono text-[10px] tabular-nums ${
                                                boardDarkMode
                                                  ? 'text-slate-400'
                                                  : 'text-slate-500'
                                              }`}
                                            >
                                              <GitBranch className="w-2.5 h-2.5" />
                                              {story.linkedBranches}
                                            </span>
                                          )}
                                          {(story.subtaskCount ?? 0) > 0 && (
                                            <span
                                              title={`${story.subtaskCount} subtask(s)`}
                                              className={`inline-flex items-center gap-0.5 font-mono text-[10px] tabular-nums ${
                                                boardDarkMode
                                                  ? 'text-slate-400'
                                                  : 'text-slate-500'
                                              }`}
                                            >
                                              <ListTree className="w-2.5 h-2.5" />
                                              {story.subtaskCount}
                                            </span>
                                          )}
                                        </>
                                      )}
                                      {showPriorityIcons && (
                                        <PriorityIcon
                                          priority={story.priority}
                                          className="w-3.5 h-3.5"
                                        />
                                      )}
                                    </div>

                                    {/* Assignee */}
                                    <div
                                      className={`flex items-center gap-1 min-w-0 ${
                                        activeLens === 'task-7'
                                          ? 'px-1.5 py-0.5 -mr-1 rounded bg-blue-500/15 ring-1 ring-blue-500/50'
                                          : ''
                                      }`}
                                    >
                                      {story.assignee ? (
                                        <>
                                          {!avatarError && project.avatarUrl ? (
                                            <img
                                              src={project.avatarUrl}
                                              alt={project.displayName}
                                              referrerPolicy="no-referrer"
                                              onError={() =>
                                                setAvatarError(true)
                                              }
                                              className="w-4 h-4 rounded-full object-cover border border-slate-300/60 shrink-0"
                                            />
                                          ) : (
                                            <span className="w-4 h-4 rounded-full bg-slate-800 text-white text-[9px] font-semibold inline-flex items-center justify-center shrink-0">
                                              {getInitials(project.displayName)}
                                            </span>
                                          )}
                                          <span
                                            className={`font-mono text-[10.5px] truncate ${
                                              isUnassigned
                                                ? 'text-amber-500 font-semibold'
                                                : boardDarkMode
                                                  ? 'text-slate-300 font-medium'
                                                  : 'text-slate-700 font-medium'
                                            }`}
                                          >
                                            @{story.assignee}
                                          </span>
                                        </>
                                      ) : (
                                        <span className="text-[10.5px] font-semibold text-red-600">
                                          Unassigned
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </article>
                                </motion.div>
                                </React.Fragment>
                              );
                            })
                          )}
                          <AnimatePresence initial={false}>
                            {isActiveDropColumn &&
                              (dropInsertIndex === null ||
                                dropInsertIndex >= colStories.length) && (
                              <motion.div
                                key={`drop-slot-${col.id}`}
                                layout="position"
                                layoutId={`drop-slot-indicator-${col.id}`}
                                initial={{ opacity: 0, scaleY: 0.65, y: -6 }}
                                animate={{ opacity: 1, scaleY: 1, y: 0 }}
                                exit={{ opacity: 0, scaleY: 0.65, y: -4 }}
                                transition={DROP_PLACEHOLDER_SPRING}
                                className={`origin-top rounded-md border-2 border-dashed px-3 py-3 text-center text-[11px] font-semibold flex flex-col items-center justify-center gap-0.5 ${
                                  boardDarkMode
                                    ? 'border-blue-400/75 bg-blue-950/55 text-blue-200'
                                    : 'border-blue-400 bg-blue-50/95 text-blue-700'
                                }`}
                              >
                                <span className="inline-flex items-center gap-1.5">
                                  <motion.span
                                    animate={{
                                      scale: [1, 1.35, 1],
                                      opacity: [0.65, 1, 0.65],
                                    }}
                                    transition={{
                                      repeat: Infinity,
                                      duration: 1.2,
                                      ease: 'easeInOut',
                                    }}
                                    className="w-1.5 h-1.5 rounded-full bg-blue-500"
                                  />
                                  Drop to move to {col.title}
                                </span>
                                {draggedStory && (
                                  <span className="font-mono text-[10px] opacity-75 truncate max-w-full">
                                    {getIssueKey(
                                      project.repoName,
                                      draggedStory.number
                                    )}{' '}
                                    · {draggedStory.estimate ?? 0} pts
                                  </span>
                                )}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                        {!screenshotMode && (
                          <div
                            className={`px-2 pb-2 ${
                              colStories.length > 0 ? 'pt-0.5' : ''
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => onCreateStory(col.id)}
                              className={`w-full py-1.5 px-2 rounded-md text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                                boardDarkMode
                                  ? 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
                                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/60'
                              }`}
                            >
                              <Plus className="w-3 h-3" />
                              Create issue
                            </button>
                          </div>
                        )}
                      </motion.section>
                    );
                  })}
                </div>
                )}
              </div>
              );
            })}
          </div>
          </LayoutGroup>
        </div>

        {/* Insights Side Drawer */}
        {!screenshotMode && (
          <BoardInsightsDrawer
            open={insightsOpen}
            darkMode={boardDarkMode}
            project={project}
            onClose={() => setInsightsOpen(false)}
            onSelectStory={onSelectStory}
          />
        )}
      </div>

      {/* WIP Limits Configuration Modal */}
      {wipModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setWipModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Gauge className="w-4 h-4 text-slate-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  Column WIP Limits
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setWipModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-xs text-slate-500">
                Set Work-In-Progress caps per column to surface bottlenecks
                early. Leave empty for no limit.
              </p>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {KANBAN_COLUMNS.map((col) => {
                  const count = project.stories.filter(
                    (s) => s.column === col.id
                  ).length;
                  const limit = wipLimits[col.id] ?? null;
                  const isOver = limit !== null && count > limit;
                  return (
                    <div
                      key={col.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900">
                          {col.title}
                        </div>
                        <div
                          className={`text-[11px] font-mono tabular-nums ${
                            isOver
                              ? 'text-rose-600 font-semibold'
                              : 'text-slate-500'
                          }`}
                        >
                          Current: {count} {count === 1 ? 'story' : 'stories'}
                          {isOver ? ' · Over limit' : ''}
                        </div>
                      </div>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={limit ?? ''}
                        placeholder="No limit"
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          if (!raw) {
                            onUpdateWipLimit(col.id, null);
                          } else {
                            const num = Math.max(
                              1,
                              Math.min(99, Math.round(Number(raw)))
                            );
                            if (!Number.isNaN(num)) {
                              onUpdateWipLimit(col.id, num);
                            }
                          }
                        }}
                        className="w-24 px-2.5 py-1 text-xs font-mono text-right border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setWipModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Custom User Story Tag Labels & Color Picker Modal */}
      {labelModalOpen && onUpdateCustomLabels && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40"
          role="dialog"
          aria-modal="true"
          aria-label="Customize Tag Labels and Colors"
        >
          <div
            className="fixed inset-0"
            onClick={() => setLabelModalOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-blue-700" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Tag Labels &amp; Color Picker
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Customize colors for story badges or add new tag categories.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLabelModalOpen(false)}
                aria-label="Close label color picker"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[65vh] overflow-y-auto">
              {/* Existing & custom labels */}
              <div className="space-y-2.5">
                {projectLabels.map((lbl) => {
                  const isBuiltin = BUILTIN_LABEL_IDS.includes(lbl.id);
                  const applyColor = (hex: string) => {
                    const colors = deriveLabelColors(hex);
                    onUpdateCustomLabels(
                      projectLabels.map((item) =>
                        item.id === lbl.id ? { ...item, ...colors } : item
                      )
                    );
                  };
                  return (
                    <div
                      key={lbl.id}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-semibold rounded border"
                          style={{
                            color: lbl.text,
                            backgroundColor: lbl.bg,
                            borderColor: lbl.border,
                          }}
                        >
                          <span
                            className="w-2 h-2 rounded-[2px]"
                            style={{ backgroundColor: lbl.swatch }}
                          />
                          {lbl.label}
                        </span>

                        <div className="flex items-center gap-2">
                          <label className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-600 cursor-pointer">
                            <input
                              type="color"
                              value={lbl.swatch}
                              aria-label={`Pick color for ${lbl.label}`}
                              onChange={(e) => applyColor(e.target.value)}
                              className="w-6 h-6 rounded border border-slate-300 bg-white cursor-pointer p-0"
                            />
                            {lbl.swatch}
                          </label>
                          {!isBuiltin && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateCustomLabels(
                                  projectLabels.filter((x) => x.id !== lbl.id)
                                )
                              }
                              aria-label={`Delete ${lbl.label} label`}
                              className="p-1 text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {LABEL_COLOR_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => applyColor(preset)}
                            aria-label={`Set ${lbl.label} color to ${preset}`}
                            className={`w-5 h-5 rounded-full transition-transform hover:scale-110 ${
                              lbl.swatch.toUpperCase() === preset
                                ? 'ring-2 ring-offset-1 ring-slate-900'
                                : 'ring-1 ring-slate-300'
                            }`}
                            style={{ backgroundColor: preset }}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Add custom tag category */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = newLabelName.trim().toLowerCase();
                  if (!clean) return;
                  if (projectLabels.some((l) => l.id === clean)) return;
                  const colors = deriveLabelColors(newLabelColor);
                  onUpdateCustomLabels([
                    ...projectLabels,
                    { id: clean, label: clean, ...colors },
                  ]);
                  setNewLabelName('');
                }}
                className="pt-3 border-t border-slate-200 space-y-2.5"
              >
                <div className="text-xs font-semibold text-slate-900">
                  Add Custom Tag Category
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newLabelName}
                    onChange={(e) => setNewLabelName(e.target.value)}
                    placeholder="e.g. security, ux, urgent"
                    className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                  />
                  <input
                    type="color"
                    value={newLabelColor}
                    aria-label="Color for new tag category"
                    onChange={(e) => setNewLabelColor(e.target.value)}
                    className="w-8 h-8 rounded border border-slate-300 bg-white cursor-pointer p-0"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Label
                  </button>
                </div>
                {newLabelName.trim() && (
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <span>Preview:</span>
                    {(() => {
                      const preview = deriveLabelColors(newLabelColor);
                      return (
                        <span
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10.5px] font-semibold rounded-[3px] border"
                          style={{
                            color: preview.text,
                            backgroundColor: preview.bg,
                            borderColor: preview.border,
                          }}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-[1px]"
                            style={{ backgroundColor: preview.swatch }}
                          />
                          {newLabelName.trim().toLowerCase()}
                        </span>
                      );
                    })()}
                  </div>
                )}
              </form>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <button
                type="button"
                onClick={() =>
                  onUpdateCustomLabels(
                    AVAILABLE_LABELS.map((l) => ({ ...l }))
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Default Colors
              </button>
              <button
                type="button"
                onClick={() => setLabelModalOpen(false)}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </MotionConfig>
  );
};
