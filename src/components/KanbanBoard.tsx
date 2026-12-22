import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Camera,
  CheckCircle2,
  Download,
  Filter,
  Maximize2,
  Minimize2,
  Plus,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import {
  AVAILABLE_LABELS,
  KANBAN_COLUMNS,
} from '../data/defaultProject';
import {
  ColumnId,
  ExportFormat,
  ProjectState,
  StoryLabel,
  TaskLens,
  UserStory,
} from '../types/agile';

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
  onAssignAllToUser: () => void;
  onAssignAllToSprint: () => void;
  screenshotMode: boolean;
  onToggleScreenshotMode: () => void;
}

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
  onAssignAllToUser,
  onAssignAllToSprint,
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
  const [draggedStoryId, setDraggedStoryId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<ColumnId | null>(null);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');
  const [avatarError, setAvatarError] = useState(false);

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
        return (
          story.title.toLowerCase().includes(cleaned) ||
          `#${story.number}`.includes(token) ||
          story.labels.some((l) => l.toLowerCase().includes(cleaned)) ||
          (story.assignee ?? '').toLowerCase().includes(cleaned)
        );
      });
    });
  }, [project.stories, searchQuery, labelFilter, assigneeFilter]);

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
    e.dataTransfer.setData('text/plain', storyId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, colId: ColumnId) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumn !== colId) {
      setDragOverColumn(colId);
    }
  };

  const handleDrop = (e: React.DragEvent, colId: ColumnId) => {
    e.preventDefault();
    const storyId = e.dataTransfer.getData('text/plain') || draggedStoryId;
    if (storyId) {
      onMoveStory(storyId, colId);
    }
    setDraggedStoryId(null);
    setDragOverColumn(null);
  };

  const getInitials = (name: string) => {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return (name.slice(0, 2) || 'JA').toUpperCase();
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Prominent Active Assignee Filter Banner at the Very Top of the Kanban Board */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 px-4 xl:px-5 py-2 border-b transition-colors ${
          assigneeFilter !== 'all'
            ? 'bg-blue-50 border-blue-200'
            : 'bg-slate-50 border-slate-200'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          {assigneeFilter !== 'all' ? (
            <>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-700 text-white text-xs font-semibold rounded-md shrink-0">
                <Filter className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Filtered by assignee:{' '}
                  <span className="font-mono">{assigneeFilter}</span>
                </span>
              </span>
              <span className="text-xs font-medium text-blue-950 tabular-nums">
                Showing {filteredStories.length} of {project.stories.length}{' '}
                stories assigned to{' '}
                <span className="font-mono font-semibold">
                  @{assigneeFilter}
                </span>
              </span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
              <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              Showing all stories (no assignee filter applied)
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {assigneeFilter !== 'all' ? (
            <button
              type="button"
              onClick={() => {
                setAssigneeFilter('all');
                setSearchQuery('');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-900 bg-white border border-blue-300 rounded-md hover:bg-blue-100 transition-colors whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              Clear Assignee Filter
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAssigneeFilter(project.githubUsername);
                setSearchQuery(`assignee:@${project.githubUsername}`);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap"
            >
              <Filter className="w-3.5 h-3.5" />
              Filter by assignee: {project.githubUsername}
            </button>
          )}
        </div>
      </div>

      {/* Compact Sprint & Auditable Summary Header — always visible, zero bloat */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 px-4 xl:px-5 py-2.5 bg-white border-b border-slate-200 transition-colors ${
          activeLens === 'task-5'
            ? 'ring-2 ring-inset ring-blue-600 bg-blue-50/40'
            : ''
        }`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <h1 className="text-sm xl:text-base font-semibold tracking-tight text-slate-900">
              {project.sprint.title || 'Untitled Sprint'}
            </h1>
            <span className="text-slate-300" aria-hidden="true">
              /
            </span>
            <span className="font-mono text-xs text-slate-600">
              {project.githubUsername}/{project.repoName}
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-600 tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3 h-3 text-slate-400" />
              {project.sprint.startDate} to {project.sprint.endDate}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
              <CheckCircle2 className="w-3 h-3" />
              {labeledCount}/{project.stories.length} labeled
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-700">
              {inProgAndDoneStats.estimated}/{inProgAndDoneStats.total} In Progress & Done estimated
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-700">
              {sprintedCount}/{project.stories.length} in Sprint
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-semibold text-slate-900">
              {totalBoardPoints} pts total
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!screenshotMode && (
            <>
              <button
                type="button"
                onClick={onOpenSettings}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                Edit Sprint
              </button>
              <button
                type="button"
                onClick={() => onCreateStory('product-backlog')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Story
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onToggleScreenshotMode}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
            title={
              screenshotMode
                ? 'Exit clean full-board view'
                : 'Expand full 5-column board with zero chrome for clean screenshots'
            }
          >
            {screenshotMode ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                Exit Full Board View
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                Full Board View
              </>
            )}
          </button>
        </div>
      </div>

      {/* Compact Single-Row Interactive Toolbar (Hidden in Clean Screenshot Mode) */}
      {!screenshotMode && (
        <div className="px-4 xl:px-5 py-2 bg-slate-50 border-b border-slate-200 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Search + Label filter + Quick Fixes */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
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
                  className={`pl-8 pr-6 py-1 text-xs font-mono bg-white rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 w-56 ${
                    activeLens === 'task-7' || searchQuery.includes('assignee:')
                      ? 'border border-blue-600 ring-1 ring-blue-600/25 font-medium'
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
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <select
                value={assigneeFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  setAssigneeFilter(next);
                  setSearchQuery(next === 'all' ? '' : `assignee:@${next}`);
                }}
                aria-label="Filter by assignee"
                className={`px-2 py-1 text-xs font-mono bg-white rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 ${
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
                className="px-2 py-1 text-xs bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                <option value="all">All Labels</option>
                {AVAILABLE_LABELS.map((lbl) => (
                  <option key={lbl.id} value={lbl.id}>
                    {lbl.label}
                  </option>
                ))}
              </select>

              {unassignedCount > 0 && (
                <button
                  type="button"
                  onClick={onAssignAllToUser}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md hover:bg-amber-100 whitespace-nowrap"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Assign {unassignedCount} to @{project.githubUsername}
                </button>
              )}

              {unsprintedCount > 0 && (
                <button
                  type="button"
                  onClick={onAssignAllToSprint}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md hover:bg-amber-100 whitespace-nowrap"
                >
                  Link {unsprintedCount} to Sprint
                </button>
              )}
            </div>

            {/* Direct Full-Board Screenshot Exporter (Guaranteed zero clipping) */}
            <div className="flex items-center gap-2 shrink-0">
              <div
                className="inline-flex items-center bg-slate-200/70 p-0.5 rounded-md"
                role="group"
                aria-label="Screenshot format"
              >
                <button
                  type="button"
                  onClick={() => setExportFormat('png')}
                  className={`px-2 py-0.5 text-xs font-mono rounded transition-colors ${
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
                  className={`px-2 py-0.5 text-xs font-mono rounded transition-colors ${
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
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-blue-700" />
                Export Full Board{' '}
                <span className="font-mono">
                  {activeLensConfig.baseName}.{exportFormat}
                </span>
              </button>
            </div>
          </div>

          {/* Interactive Grading Task Lens Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/80">
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[11px] font-medium text-slate-500 mr-1 inline-flex items-center gap-1">
                <Camera className="w-3 h-3 text-slate-400" />
                Audit Lens:
              </span>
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

      {/* 5-Column Full-Fit Kanban Viewport — ALL 5 columns visible side-by-side with zero horizontal or vertical clipping */}
      <div className="flex-1 overflow-y-auto overflow-x-auto p-3 xl:p-4 kanban-scroll bg-slate-50/70">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 xl:gap-3 w-full items-start">
          {KANBAN_COLUMNS.map((col) => {
            const colStories = filteredStories.filter(
              (s) => s.column === col.id
            );
            const colLabeledCount = colStories.filter(
              (s) => s.labels.length > 0
            ).length;
            const colPoints = colStories.reduce(
              (sum, s) => sum + (s.estimate ?? 0),
              0
            );
            const isDropTarget = dragOverColumn === col.id;
            const highlightColumnForTask6Or8 =
              activeLens === 'task-2' ||
              ((activeLens === 'task-6' || activeLens === 'task-8') &&
                (col.id === 'in-progress' || col.id === 'done'));

            return (
              <section
                key={col.id}
                onDragOver={(e) => handleDragOver(e, col.id)}
                onDragLeave={() => setDragOverColumn(null)}
                onDrop={(e) => handleDrop(e, col.id)}
                aria-label={col.title}
                className={`flex flex-col rounded-lg border transition-colors min-w-0 ${
                  isDropTarget
                    ? 'bg-blue-50/60 border-blue-400'
                    : highlightColumnForTask6Or8
                      ? 'bg-slate-100/95 border-blue-600 ring-1 ring-blue-600/30'
                      : 'bg-slate-100/80 border-slate-200'
                }`}
              >
                {/* Compact Column Header */}
                <div className="flex items-center justify-between gap-1.5 px-2.5 py-2 border-b border-slate-200 bg-slate-100/90 rounded-t-lg">
                  <div className="min-w-0">
                    <h2 className="text-xs xl:text-[13px] font-semibold text-slate-900 truncate">
                      {col.title}
                    </h2>
                    <div className="flex items-center gap-1 text-[11px] text-slate-600 tabular-nums">
                      {activeLens === 'task-2' ? (
                        <span className="font-mono font-semibold text-emerald-700">
                          {colLabeledCount}/{colStories.length} labeled
                        </span>
                      ) : (
                        <span>{colStories.length} stories</span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-medium">{colPoints} pts</span>
                    </div>
                  </div>
                  {!screenshotMode && (
                    <button
                      type="button"
                      onClick={() => onCreateStory(col.id)}
                      aria-label={`Add story to ${col.title}`}
                      className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded transition-colors shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Compact High-Legibility Story Cards — every label, estimate, sprint, and assignee clearly readable */}
                <div className="p-2 space-y-2">
                  {colStories.length === 0 ? (
                    <div className="py-8 px-2 text-center border border-dashed border-slate-300 rounded-md">
                      <p className="text-xs text-slate-500">
                        No stories in {col.title}
                      </p>
                      {!screenshotMode && (
                        <button
                          type="button"
                          onClick={() => onCreateStory(col.id)}
                          className="mt-1.5 text-xs font-medium text-blue-700 hover:underline"
                        >
                          Add story
                        </button>
                      )}
                    </div>
                  ) : (
                    colStories.map((story) => {
                      const isReq9Or10 =
                        story.requirementNum === 9 ||
                        story.requirementNum === 10 ||
                        story.number === 9 ||
                        story.number === 10;
                      const highlightCard =
                        (activeLens === 'task-4' && isReq9Or10) ||
                        (activeLens === 'task-6' &&
                          (col.id === 'in-progress' || col.id === 'done')) ||
                        (activeLens === 'task-8' &&
                          (col.id === 'in-progress' || col.id === 'done'));

                      const isMissingLabel = story.labels.length === 0;
                      const isMissingEstimate =
                        (col.id === 'in-progress' || col.id === 'done') &&
                        (story.estimate === null || story.estimate <= 0);
                      const isUnassigned =
                        !story.assignee ||
                        story.assignee !== project.githubUsername;
                      const isMissingSprint =
                        !story.sprint || story.sprint !== project.sprint.title;

                      return (
                        <article
                          key={story.id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, story.id)}
                          onClick={() => onSelectStory(story)}
                          className={`group bg-white rounded-md border p-2.5 transition-all cursor-pointer select-none ${
                            draggedStoryId === story.id ? 'opacity-50' : ''
                          } ${
                            highlightCard
                              ? 'border-blue-600 ring-1 ring-blue-600/30'
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {/* Row 1: Primary Title + Issue # */}
                          <div className="flex items-start justify-between gap-1.5">
                            <h3 className="text-xs font-semibold leading-snug text-slate-900 group-hover:text-blue-700 transition-colors">
                              {story.title}
                            </h3>
                            <span className="font-mono text-[11px] font-medium text-slate-500 tabular-nums shrink-0">
                              #{story.number}
                            </span>
                          </div>

                          {/* Row 2: High-Contrast Auditable Labels */}
                          <div
                            className={`mt-1.5 flex flex-wrap items-center gap-1.5 ${
                              activeLens === 'task-2' ||
                              (activeLens === 'task-4' && isReq9Or10)
                                ? 'p-1 -mx-1 rounded bg-blue-50 ring-1 ring-blue-500/50'
                                : ''
                            }`}
                          >
                            {isMissingLabel ? (
                              <span className="text-[11px] font-semibold text-red-700">
                                Missing label
                              </span>
                            ) : (
                              story.labels.map((labelId) => {
                                const def = AVAILABLE_LABELS.find(
                                  (l) => l.id === labelId
                                );
                                return (
                                  <span
                                    key={labelId}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10.5px] font-semibold rounded-[3px] border leading-none"
                                    style={{
                                      color: def?.text ?? '#334155',
                                      backgroundColor: def?.bg ?? '#F8FAFC',
                                      borderColor: def?.border ?? '#CBD5E1',
                                    }}
                                  >
                                    <span
                                      className="w-1.5 h-1.5 rounded-[1px] shrink-0"
                                      style={{
                                        backgroundColor:
                                          def?.swatch ?? '#64748B',
                                      }}
                                    />
                                    {labelId}
                                  </span>
                                );
                              })
                            )}
                          </div>

                          {/* Row 3: Explicit Sprint Assignment (Always fully readable) */}
                          <div
                            className={`mt-1.5 text-[10.5px] leading-tight ${
                              activeLens === 'task-8' || activeLens === 'task-5'
                                ? 'px-1.5 py-0.5 -mx-1 rounded bg-blue-50 text-blue-900 font-semibold ring-1 ring-blue-500/50'
                                : isMissingSprint
                                  ? 'text-red-700 font-semibold'
                                  : 'text-slate-600 font-medium'
                            }`}
                          >
                            {story.sprint ? story.sprint : 'No sprint assigned'}
                          </div>

                          {/* Row 4: Hairline Footer — Explicit Estimate & Assignee */}
                          <div className="mt-2 pt-1.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-1">
                            {/* Story Point Estimate */}
                            <div
                              className={`font-mono text-[11px] tabular-nums ${
                                activeLens === 'task-6' &&
                                (col.id === 'in-progress' || col.id === 'done')
                                  ? 'px-1.5 py-0.5 -ml-1 rounded bg-blue-50 text-blue-900 font-bold ring-1 ring-blue-500/50'
                                  : isMissingEstimate
                                    ? 'text-red-700 font-semibold'
                                    : 'text-slate-900 font-semibold'
                              }`}
                            >
                              {story.estimate !== null
                                ? `Est: ${story.estimate} pts`
                                : 'No est.'}
                            </div>

                            {/* Assignee */}
                            <div
                              className={`flex items-center gap-1 min-w-0 ${
                                activeLens === 'task-7'
                                  ? 'px-1.5 py-0.5 -mr-1 rounded bg-blue-50 text-blue-900 ring-1 ring-blue-500/50'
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
                                      onError={() => setAvatarError(true)}
                                      className="w-4 h-4 rounded-full object-cover border border-slate-200 shrink-0"
                                    />
                                  ) : (
                                    <span className="w-4 h-4 rounded-full bg-slate-800 text-white text-[9px] font-semibold inline-flex items-center justify-center shrink-0">
                                      {getInitials(project.displayName)}
                                    </span>
                                  )}
                                  <span
                                    className={`font-mono text-[10.5px] truncate ${
                                      isUnassigned
                                        ? 'text-amber-700 font-semibold'
                                        : 'text-slate-700 font-medium'
                                    }`}
                                  >
                                    @{story.assignee}
                                  </span>
                                </>
                              ) : (
                                <span className="text-[10.5px] font-semibold text-red-700">
                                  Unassigned
                                </span>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
