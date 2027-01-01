import React, { useMemo, useState } from 'react';
import {
  Bell,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  Flag,
  Layers,
  Lock,
  Play,
  Plus,
  Puzzle,
  Search,
  Settings,
  Shield,
  Trash2,
  UserPlus,
  Users,
  Webhook,
  Workflow,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_EPICS,
  DEFAULT_RELEASE_VERSIONS,
  KANBAN_COLUMNS,
} from '../data/defaultProject';
import {
  ColumnId,
  IssueType,
  ProjectState,
  RoadmapIdea,
  RoadmapIdeaGoal,
  StoryLabel,
  StoryPriority,
  UserStory,
} from '../types/agile';
import {
  EPIC_COLOR_STYLES,
  ISSUE_TYPE_LABELS,
  IssueTypeIcon,
  PRIORITY_LABELS,
  PriorityIcon,
  getIssueKey,
} from './IssueMetaIcons';
import { JiraWebhookSimulator } from './JiraWebhookSimulator';
import { safeJsonParse } from '../utils/security';

/* ----------------------------- 1. LIST VIEW ----------------------------- */
export const JiraListView: React.FC<{
  project: ProjectState;
  onSelectStory: (story: UserStory) => void;
  onMoveStory: (storyId: string, targetColumn: ColumnId) => void;
  onCreateStory: (defaultColumn?: ColumnId) => void;
  onUpdateStoryInline?: (storyId: string, updates: Partial<UserStory>) => void;
  onBulkUpdateStories?: (
    storyIds: string[],
    updates: Partial<UserStory>
  ) => void;
  onBulkDeleteStories?: (storyIds: string[]) => void;
}> = ({
  project,
  onSelectStory,
  onMoveStory,
  onCreateStory,
  onUpdateStoryInline,
  onBulkUpdateStories,
  onBulkDeleteStories,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ColumnId | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<IssueType | 'all'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const epics = project.epics ?? DEFAULT_EPICS;

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return project.stories.filter((s) => {
      if (statusFilter !== 'all' && s.column !== statusFilter) return false;
      if (typeFilter !== 'all' && (s.issueType ?? 'story') !== typeFilter)
        return false;
      if (!q) return true;
      const key = getIssueKey(project.repoName, s.number).toLowerCase();
      return (
        s.title.toLowerCase().includes(q) ||
        key.includes(q) ||
        (s.assignee ?? '').toLowerCase().includes(q) ||
        s.labels.some((l) => l.toLowerCase().includes(q))
      );
    });
  }, [project.stories, project.repoName, query, statusFilter, typeFilter]);

  const allVisibleSelected =
    rows.length > 0 && rows.every((r) => selectedIds.includes(r.id));

  const toggleAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(rows.map((r) => r.id));
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const clearSelection = () => setSelectedIds([]);

  return (
    <div className="h-full flex flex-col bg-white overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <h1 className="text-base font-semibold tracking-tight text-slate-900">
            List
          </h1>
          <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-[11px] text-slate-600 tabular-nums">
            {rows.length} of {project.stories.length} items
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search list..."
              className="pl-8 pr-2.5 py-1 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-[#0052CC] w-44"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ColumnId | 'all')}
            aria-label="Filter list by status"
            className="px-2 py-1 text-xs border border-slate-200 rounded-md bg-white text-slate-700"
          >
            <option value="all">All statuses</option>
            {KANBAN_COLUMNS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as IssueType | 'all')}
            aria-label="Filter list by type"
            className="px-2 py-1 text-xs border border-slate-200 rounded-md bg-white text-slate-700"
          >
            <option value="all">All types</option>
            {(Object.keys(ISSUE_TYPE_LABELS) as IssueType[]).map((t) => (
              <option key={t} value={t}>
                {ISSUE_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onCreateStory('product-backlog')}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-[#0052CC] hover:bg-[#0747A6] rounded-md"
          >
            <Plus className="w-3.5 h-3.5" />
            Create
          </button>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="px-4 py-2 border-b border-blue-200 bg-blue-50 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center gap-2 font-semibold text-blue-900">
            <span>{selectedIds.length} selected</span>
            <button
              type="button"
              onClick={clearSelection}
              className="text-[11px] font-medium text-blue-700 hover:underline"
            >
              Clear
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {onBulkUpdateStories && (
              <>
                <select
                  defaultValue=""
                  aria-label="Bulk move status"
                  onChange={(e) => {
                    if (!e.target.value) return;
                    onBulkUpdateStories(selectedIds, {
                      column: e.target.value as ColumnId,
                    });
                    e.target.value = '';
                  }}
                  className="px-2 py-1 text-[11px] font-medium border border-blue-200 rounded bg-white text-slate-700"
                >
                  <option value="">Move to status…</option>
                  {KANBAN_COLUMNS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <select
                  defaultValue=""
                  aria-label="Bulk set priority"
                  onChange={(e) => {
                    if (!e.target.value) return;
                    onBulkUpdateStories(selectedIds, {
                      priority: e.target.value as StoryPriority,
                    });
                    e.target.value = '';
                  }}
                  className="px-2 py-1 text-[11px] font-medium border border-blue-200 rounded bg-white text-slate-700"
                >
                  <option value="">Set priority…</option>
                  {(Object.keys(PRIORITY_LABELS) as StoryPriority[]).map((p) => (
                    <option key={p} value={p}>
                      {PRIORITY_LABELS[p]}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    onBulkUpdateStories(selectedIds, {
                      assignee: project.githubUsername,
                    })
                  }
                  className="px-2 py-1 text-[11px] font-medium rounded border border-blue-200 bg-white text-slate-700 hover:bg-slate-50"
                >
                  Assign to me
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onBulkUpdateStories(selectedIds, { flagged: true })
                  }
                  className="px-2 py-1 text-[11px] font-medium rounded border border-blue-200 bg-white text-slate-700 hover:bg-slate-50"
                >
                  Flag
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onBulkUpdateStories(selectedIds, { flagged: false })
                  }
                  className="px-2 py-1 text-[11px] font-medium rounded border border-blue-200 bg-white text-slate-700 hover:bg-slate-50"
                >
                  Unflag
                </button>
              </>
            )}
            {onBulkDeleteStories && (
              <button
                type="button"
                onClick={() => {
                  onBulkDeleteStories(selectedIds);
                  clearSelection();
                }}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded bg-rose-600 text-white hover:bg-rose-700"
              >
                <Trash2 className="w-3 h-3" />
                Delete
              </button>
            )}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-auto">
        <table className="w-full text-left border-collapse text-xs min-w-[960px]">
          <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 z-10">
            <tr>
              <th className="px-3 py-2 w-9">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={toggleAll}
                  aria-label="Select all visible rows"
                  className="rounded border-slate-300"
                />
              </th>
              <th className="px-2 py-2 font-semibold w-10">Type</th>
              <th className="px-3 py-2 font-semibold w-28">Key</th>
              <th className="px-3 py-2 font-semibold">Summary</th>
              <th className="px-3 py-2 font-semibold w-40">Status</th>
              <th className="px-3 py-2 font-semibold w-32">Priority</th>
              <th className="px-3 py-2 font-semibold w-24">Epic</th>
              <th className="px-3 py-2 font-semibold w-36">Assignee</th>
              <th className="px-3 py-2 font-semibold w-20 text-right">Points</th>
              <th className="px-3 py-2 font-semibold w-14 text-center">Flag</th>
              <th className="px-3 py-2 font-semibold w-24">Version</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((story) => {
              const epic = epics.find((e) => e.id === story.epicId);
              const epicStyle = epic ? EPIC_COLOR_STYLES[epic.color] : null;
              const isSelected = selectedIds.includes(story.id);
              return (
                <tr
                  key={story.id}
                  className={`transition-colors ${
                    isSelected ? 'bg-blue-50/70' : 'hover:bg-blue-50/40'
                  }`}
                >
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleRow(story.id)}
                      aria-label={`Select ${story.title}`}
                      className="rounded border-slate-300"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <IssueTypeIcon type={story.issueType} />
                  </td>
                  <td className="px-3 py-2 font-mono text-slate-500">
                    {getIssueKey(project.repoName, story.number)}
                  </td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => onSelectStory(story)}
                      className="font-medium text-slate-900 hover:text-[#0052CC] text-left flex items-center gap-1.5"
                    >
                      {story.flagged && (
                        <Flag className="w-3 h-3 text-rose-500 fill-rose-500 shrink-0" />
                      )}
                      <span className="truncate max-w-[320px]">
                        {story.title}
                      </span>
                    </button>
                  </td>
                  <td className="px-3 py-2">
                    <select
                      value={story.column}
                      onChange={(e) =>
                        onMoveStory(story.id, e.target.value as ColumnId)
                      }
                      aria-label={`Status for ${story.title}`}
                      className="px-2 py-0.5 text-[11px] font-semibold rounded border border-slate-200 bg-white text-slate-800"
                    >
                      {KANBAN_COLUMNS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    {onUpdateStoryInline ? (
                      <div className="inline-flex items-center gap-1">
                        <PriorityIcon priority={story.priority} />
                        <select
                          value={story.priority ?? 'medium'}
                          onChange={(e) =>
                            onUpdateStoryInline(story.id, {
                              priority: e.target.value as StoryPriority,
                            })
                          }
                          aria-label={`Priority for ${story.title}`}
                          className="px-1 py-0.5 text-[11px] rounded border border-transparent hover:border-slate-200 bg-transparent text-slate-700"
                        >
                          {(Object.keys(PRIORITY_LABELS) as StoryPriority[]).map(
                            (p) => (
                              <option key={p} value={p}>
                                {PRIORITY_LABELS[p]}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-700">
                        <PriorityIcon priority={story.priority} />
                        <span>
                          {PRIORITY_LABELS[story.priority ?? 'medium']}
                        </span>
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {epic && epicStyle ? (
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-bold uppercase rounded border ${epicStyle.bg} ${epicStyle.text} ${epicStyle.border}`}
                      >
                        {epic.key}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                    {story.assignee ? `@${story.assignee}` : 'Unassigned'}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {onUpdateStoryInline ? (
                      <select
                        value={story.estimate ?? ''}
                        onChange={(e) =>
                          onUpdateStoryInline(story.id, {
                            estimate: e.target.value
                              ? Number(e.target.value)
                              : null,
                          })
                        }
                        aria-label={`Points for ${story.title}`}
                        className="px-1 py-0.5 text-[11px] font-mono font-semibold tabular-nums rounded border border-transparent hover:border-slate-200 bg-transparent text-slate-800 text-right"
                      >
                        <option value="">–</option>
                        {[1, 2, 3, 5, 8, 13].map((pt) => (
                          <option key={pt} value={pt}>
                            {pt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="font-mono font-semibold tabular-nums text-slate-800">
                        {story.estimate ?? '–'}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateStoryInline?.(story.id, {
                          flagged: !story.flagged,
                        })
                      }
                      aria-label={`Toggle flag for ${story.title}`}
                      className={`p-1 rounded hover:bg-slate-100 ${
                        story.flagged ? 'text-rose-500' : 'text-slate-300'
                      }`}
                    >
                      <Flag
                        className={`w-3.5 h-3.5 ${
                          story.flagged ? 'fill-rose-500' : ''
                        }`}
                      />
                    </button>
                  </td>
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-500">
                    {story.version ?? '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ----------------------------- 2. CALENDAR VIEW ----------------------------- */
export const JiraCalendarView: React.FC<{
  project: ProjectState;
  onSelectStory: (story: UserStory) => void;
}> = ({ project, onSelectStory }) => {
  const initialDate = useMemo(() => {
    const parsed = new Date(`${project.sprint.startDate}T00:00:00`);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }, [project.sprint.startDate]);

  const [monthOffset, setMonthOffset] = useState(0);
  const epics = project.epics ?? DEFAULT_EPICS;
  const releases = project.releaseVersions ?? DEFAULT_RELEASE_VERSIONS;

  const viewDate = useMemo(
    () =>
      new Date(initialDate.getFullYear(), initialDate.getMonth() + monthOffset, 1),
    [initialDate, monthOffset]
  );

  const monthLabel = viewDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const days = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { iso: string; dayNum: number; inMonth: boolean }[] = [];

    const prevMonthDays = new Date(year, month, 0).getDate();
    for (let i = firstWeekday - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const dt = new Date(year, month - 1, d);
      cells.push({
        iso: dt.toISOString().slice(0, 10),
        dayNum: d,
        inMonth: false,
      });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month, d);
      cells.push({
        iso: dt.toISOString().slice(0, 10),
        dayNum: d,
        inMonth: true,
      });
    }
    while (cells.length % 7 !== 0) {
      const nextDay = cells.length - (firstWeekday + daysInMonth) + 1;
      const dt = new Date(year, month + 1, nextDay);
      cells.push({
        iso: dt.toISOString().slice(0, 10),
        dayNum: nextDay,
        inMonth: false,
      });
    }
    return cells;
  }, [viewDate]);

  return (
    <div className="h-full flex flex-col bg-white overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <CalendarIcon className="w-4 h-4 text-[#0052CC]" />
          <h1 className="text-base font-semibold tracking-tight text-slate-900">
            Calendar
          </h1>
          <span className="text-xs font-mono text-slate-500">
            {project.sprint.title} ({project.sprint.startDate} →{' '}
            {project.sprint.endDate})
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMonthOffset((v) => v - 1)}
            className="p-1 rounded border border-slate-200 hover:bg-slate-50"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setMonthOffset(0)}
            className="px-2.5 py-1 text-xs font-semibold text-slate-700 border border-slate-200 rounded hover:bg-slate-50 min-w-[130px]"
          >
            {monthLabel}
          </button>
          <button
            type="button"
            onClick={() => setMonthOffset((v) => v + 1)}
            className="p-1 rounded border border-slate-200 hover:bg-slate-50"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 shrink-0">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div key={d} className="px-2 py-1.5 text-center border-r border-slate-200 last:border-r-0">
            {d}
          </div>
        ))}
      </div>

      <div className="flex-1 overflow-auto grid grid-cols-7 auto-rows-fr">
        {days.map((cell) => {
          const inSprint =
            cell.iso >= project.sprint.startDate &&
            cell.iso <= project.sprint.endDate;
          const isStart = cell.iso === project.sprint.startDate;
          const isEnd = cell.iso === project.sprint.endDate;
          const dayReleases = releases.filter((r) => r.releaseDate === cell.iso);
          const dayEpics = epics.filter((e) => e.endDate === cell.iso);
          const dayStories = project.stories.filter(
            (s) =>
              s.completedDay &&
              new Date(
                new Date(`${project.sprint.startDate}T00:00:00`).getTime() +
                  (s.completedDay - 1) * 86400000
              )
                .toISOString()
                .slice(0, 10) === cell.iso
          );
          return (
            <div
              key={cell.iso}
              className={`min-h-[88px] p-1.5 border-r border-b border-slate-200 flex flex-col gap-1 ${
                cell.inMonth ? 'bg-white' : 'bg-slate-50/70'
              } ${inSprint ? 'ring-1 ring-inset ring-blue-100 bg-blue-50/20' : ''}`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-[11px] font-mono ${
                    cell.inMonth ? 'text-slate-700 font-medium' : 'text-slate-400'
                  }`}
                >
                  {cell.dayNum}
                </span>
                {isStart && (
                  <span className="px-1 py-0.5 rounded bg-[#0052CC] text-white text-[9px] font-semibold">
                    Sprint start
                  </span>
                )}
                {isEnd && (
                  <span className="px-1 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-semibold">
                    Sprint end
                  </span>
                )}
              </div>

              {dayReleases.map((r) => (
                <div
                  key={r.id}
                  className="px-1.5 py-0.5 rounded bg-violet-100 text-violet-900 text-[10px] font-semibold truncate"
                >
                  🚀 {r.name}
                </div>
              ))}
              {dayEpics.map((e) => (
                <div
                  key={e.id}
                  className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-semibold truncate"
                >
                  Epic due: {e.key}
                </div>
              ))}
              {dayStories.slice(0, 2).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectStory(s)}
                  className="text-left px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-900 text-[10px] truncate hover:bg-emerald-100"
                >
                  ✓ {getIssueKey(project.repoName, s.number)}
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ----------------------------- 3. FORMS VIEW ----------------------------- */
export const JiraFormsView: React.FC<{
  project: ProjectState;
  onAddIdea: (idea: Omit<RoadmapIdea, 'id'>) => void;
  onQuickCreateStory: (payload: {
    title: string;
    issueType: IssueType;
    priority: StoryPriority;
    label: StoryLabel;
    description: string;
  }) => void;
  onNotify: (msg: string) => void;
}> = ({ project, onAddIdea, onQuickCreateStory, onNotify }) => {
  const [targetType, setTargetType] = useState<'issue' | 'idea'>('issue');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [issueType, setIssueType] = useState<IssueType>('story');
  const [priority, setPriority] = useState<StoryPriority>('medium');
  const [label, setLabel] = useState<StoryLabel>('enhancement');
  const [goal, setGoal] = useState<RoadmapIdeaGoal>('increase-csat');
  const [submittedCount, setSubmittedCount] = useState(0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (targetType === 'idea') {
      onAddIdea({
        title: title.trim(),
        notes: description.trim() || undefined,
        horizon: 'later',
        priorityScore: 50,
        goal,
        triaged: false,
      });
    } else {
      onQuickCreateStory({
        title: title.trim(),
        issueType,
        priority,
        label,
        description: description.trim(),
      });
    }
    setTitle('');
    setDescription('');
    setSubmittedCount((c) => c + 1);
  };

  return (
    <div className="p-4 max-w-4xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-slate-900">
            Forms
          </h1>
          <p className="text-xs text-slate-500">
            Collect stakeholder requests directly into your {project.repoName}{' '}
            Product Backlog or Discovery Idea Intake.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard
              ?.writeText(
                `Jira Intake Form (${project.repoName}): submit bugs, stories, or product ideas.`
              )
              .catch(() => {});
            onNotify('Copied intake form link summary');
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-md hover:bg-slate-50"
        >
          <ClipboardCopy className="w-3.5 h-3.5" />
          Share form
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[1fr_240px] gap-4 items-start">
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs"
        >
          <div className="h-2 bg-[#0052CC]" />
          <div className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTargetType('issue')}
                className={`px-3 py-1 rounded-md text-xs font-semibold border ${
                  targetType === 'issue'
                    ? 'bg-blue-50 text-[#0052CC] border-blue-300'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Work item request
              </button>
              <button
                type="button"
                onClick={() => setTargetType('idea')}
                className={`px-3 py-1 rounded-md text-xs font-semibold border ${
                  targetType === 'idea'
                    ? 'bg-violet-50 text-violet-800 border-violet-300'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Product Discovery idea
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                Summary *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  targetType === 'idea'
                    ? 'Describe the opportunity or customer problem...'
                    : 'Short summary of the bug, task, or story...'
                }
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-[#0052CC]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                Details / Context
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add acceptance criteria, customer quotes, or reproduction steps..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-[#0052CC]"
              />
            </div>

            {targetType === 'issue' ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Issue type
                  </label>
                  <select
                    value={issueType}
                    onChange={(e) => setIssueType(e.target.value as IssueType)}
                    className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="story">Story</option>
                    <option value="task">Task</option>
                    <option value="bug">Bug</option>
                    <option value="spike">Spike</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as StoryPriority)
                    }
                    className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="highest">Highest</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Label
                  </label>
                  <select
                    value={label}
                    onChange={(e) => setLabel(e.target.value as StoryLabel)}
                    className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="enhancement">enhancement</option>
                    <option value="new feature">new feature</option>
                    <option value="bug">bug</option>
                    <option value="technical debt">technical debt</option>
                    <option value="documentation">documentation</option>
                  </select>
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Strategic goal
                </label>
                <select
                  value={goal}
                  onChange={(e) => setGoal(e.target.value as RoadmapIdeaGoal)}
                  className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="increase-csat">📈 Increase CSAT</option>
                  <option value="differentiate">🤩 Differentiate</option>
                  <option value="improve-conversion">
                    💰 Improve conversion
                  </option>
                </select>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="submit"
                className="px-4 py-1.5 rounded-md bg-[#0052CC] hover:bg-[#0747A6] text-white text-xs font-semibold"
              >
                {targetType === 'idea'
                  ? 'Submit to Idea intake'
                  : 'Create backlog issue'}
              </button>
            </div>
          </div>
        </form>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs">
          <div className="font-semibold text-slate-900">Form routing</div>
          <p className="text-slate-600 leading-relaxed">
            Work item submissions go directly into <strong>Product Backlog</strong>.
            Product Discovery ideas land in <strong>Idea intake</strong> ready
            for triage and scoring.
          </p>
          <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
            <span className="text-slate-500">Submitted this session</span>
            <span className="font-mono font-bold text-[#0052CC]">
              {submittedCount}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ----------------------------- 4. AUTOMATION VIEW ----------------------------- */
export interface AutomationRule {
  id: string;
  name: string;
  trigger: string;
  condition: string;
  action: string;
  enabled: boolean;
  runs: number;
}

const DEFAULT_AUTOMATION_RULES: AutomationRule[] = [
  {
    id: 'rule-1',
    name: 'Auto-assign PR reviewer when moved to Review/QA',
    trigger: 'Issue transitioned to Review/QA',
    condition: 'Issue type is Story or Bug',
    action: 'Assign reviewer & post Slack notification',
    enabled: true,
    runs: 14,
  },
  {
    id: 'rule-2',
    name: 'Flag stale In Progress items after 3 days',
    trigger: 'Scheduled daily check (9:00 AM)',
    condition: 'Status = In Progress > 3 days',
    action: 'Add Flagged badge and notify owner',
    enabled: true,
    runs: 6,
  },
  {
    id: 'rule-3',
    name: 'Close parent Epic when all child stories are Done',
    trigger: 'Story transitioned to Done',
    condition: 'All linked Epic issues are Done',
    action: 'Mark Epic completed & update release notes',
    enabled: false,
    runs: 3,
  },
];

export const JiraAutomationView: React.FC<{
  project?: ProjectState;
  onExecuteRule?: (rule: AutomationRule) => number;
  onNotify: (msg: string) => void;
}> = ({ project, onExecuteRule, onNotify }) => {
  const [rules, setRules] = useState<AutomationRule[]>(() => {
    try {
      const raw = localStorage.getItem('jira-automation-rules-v1');
      const parsed = safeJsonParse<unknown>(raw, DEFAULT_AUTOMATION_RULES);
      return Array.isArray(parsed)
        ? (parsed as AutomationRule[])
        : DEFAULT_AUTOMATION_RULES;
    } catch {
      return DEFAULT_AUTOMATION_RULES;
    }
  });
  const [creating, setCreating] = useState(false);
  const [autoTab, setAutoTab] = useState<'rules' | 'webhooks'>('rules');
  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState('Issue created');
  const [action, setAction] = useState('Assign to project lead');
  const [lastRunSummary, setLastRunSummary] = useState<string | null>(null);

  const saveRules = (next: AutomationRule[]) => {
    setRules(next);
    try {
      localStorage.setItem('jira-automation-rules-v1', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    saveRules([
      {
        id: `rule-${Date.now()}`,
        name: name.trim(),
        trigger,
        condition: 'All matching issues',
        action,
        enabled: true,
        runs: 0,
      },
      ...rules,
    ]);
    setName('');
    setCreating(false);
    onNotify('Created Jira automation rule');
  };

  return (
    <div className="p-4 max-w-5xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-500" />
          <div>
            <h1 className="text-base font-semibold tracking-tight text-slate-900">
              Automation
            </h1>
            <p className="text-xs text-slate-500">
              No-code WHEN / IF / THEN workflow rules and simulated webhook triggers.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setAutoTab('rules')}
              className={`px-2.5 py-1 rounded font-semibold transition-colors ${
                autoTab === 'rules'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rules ({rules.length})
            </button>
            <button
              type="button"
              onClick={() => setAutoTab('webhooks')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-semibold transition-colors ${
                autoTab === 'webhooks'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Webhook className="w-3.5 h-3.5" />
              Webhooks &amp; Notify
            </button>
          </div>
          {autoTab === 'rules' && (
            <button
              type="button"
              onClick={() => setCreating((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#0052CC] hover:bg-[#0747A6] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              Create rule
            </button>
          )}
        </div>
      </div>

      {autoTab === 'webhooks' && project && (
        <JiraWebhookSimulator project={project} onNotify={onNotify} />
      )}

      {autoTab === 'rules' && creating && (
        <form
          onSubmit={handleAdd}
          className="rounded-lg border border-blue-200 bg-blue-50/40 p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Rule name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Auto-label API issues"
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              WHEN (Trigger)
            </label>
            <select
              value={trigger}
              onChange={(e) => setTrigger(e.target.value)}
              className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded bg-white"
            >
              <option>Issue created</option>
              <option>Issue transitioned to Done</option>
              <option>Sprint started</option>
              <option>Deployment succeeded</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              THEN (Action)
            </label>
            <select
              value={action}
              onChange={(e) => setAction(e.target.value)}
              className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded bg-white"
            >
              <option>Assign to project lead</option>
              <option>Send Slack notification</option>
              <option>Add technical debt label</option>
              <option>Update release changelog</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-2.5 py-1.5 text-xs text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 rounded bg-[#0052CC] text-white text-xs font-semibold"
            >
              Save rule
            </button>
          </div>
        </form>
      )}

      {autoTab === 'rules' && (
      <div className="space-y-2.5">
        {rules.map((rule) => (
          <div
            key={rule.id}
            className="rounded-lg border border-slate-200 bg-white p-3.5 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  {rule.name}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                    rule.enabled
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {rule.enabled ? 'Enabled' : 'Disabled'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 font-medium">
                  WHEN: {rule.trigger}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                  IF: {rule.condition}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 font-medium">
                  THEN: {rule.action}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {rule.runs} runs
              </span>
              <button
                type="button"
                onClick={() => {
                  const updatedCount = onExecuteRule ? onExecuteRule(rule) : 0;
                  saveRules(
                    rules.map((r) =>
                      r.id === rule.id ? { ...r, runs: r.runs + 1 } : r
                    )
                  );
                  const summary = project
                    ? `"${rule.name}" updated ${updatedCount} issue(s).`
                    : `Test ran "${rule.name}"`;
                  setLastRunSummary(summary);
                  onNotify(summary);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium border border-blue-200 bg-blue-50 text-blue-800 rounded hover:bg-blue-100"
              >
                <Play className="w-3 h-3" />
                Run Now
              </button>
              <button
                type="button"
                onClick={() =>
                  saveRules(
                    rules.map((r) =>
                      r.id === rule.id ? { ...r, enabled: !r.enabled } : r
                    )
                  )
                }
                className="px-2 py-1 text-[11px] font-medium border border-slate-200 rounded hover:bg-slate-50"
              >
                {rule.enabled ? 'Pause' : 'Enable'}
              </button>
              <button
                type="button"
                onClick={() => saveRules(rules.filter((r) => r.id !== rule.id))}
                className="p-1 text-slate-400 hover:text-rose-600"
                aria-label={`Delete ${rule.name}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
      )}

      {autoTab === 'rules' && lastRunSummary && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{lastRunSummary}</span>
        </div>
      )}
    </div>
  );
};

/* ----------------------------- 5. PEOPLE DIRECTORY ----------------------------- */
interface TeamMember {
  id: string;
  name: string;
  handle: string;
  role: string;
  department: string;
  access: 'Administrator' | 'Member' | 'Viewer';
}

export const JiraPeopleView: React.FC<{
  project: ProjectState;
  onNotify: (msg: string) => void;
}> = ({ project, onNotify }) => {
  const defaultMembers: TeamMember[] = [
    {
      id: 'm-1',
      name: project.displayName,
      handle: project.githubUsername,
      role: 'Product Owner / Lead Developer',
      department: 'Engineering',
      access: 'Administrator',
    },
    {
      id: 'm-2',
      name: 'Priya Nair',
      handle: 'priya-nair',
      role: 'Product Manager',
      department: 'Product',
      access: 'Administrator',
    },
    {
      id: 'm-3',
      name: 'David Chen',
      handle: 'david-chen',
      role: 'Senior Backend Engineer',
      department: 'Engineering',
      access: 'Member',
    },
    {
      id: 'm-4',
      name: 'Maya Rao',
      handle: 'maya-rao',
      role: 'Product Designer',
      department: 'Design',
      access: 'Member',
    },
  ];

  const [members, setMembers] = useState<TeamMember[]>(() => {
    try {
      const raw = localStorage.getItem('jira-team-members-v1');
      const parsed = safeJsonParse<unknown>(raw, defaultMembers);
      return Array.isArray(parsed) ? (parsed as TeamMember[]) : defaultMembers;
    } catch {
      return defaultMembers;
    }
  });
  const [inviting, setInviting] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('QA Engineer');

  const saveMembers = (next: TeamMember[]) => {
    setMembers(next);
    try {
      localStorage.setItem('jira-team-members-v1', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const handle = newName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    saveMembers([
      ...members,
      {
        id: `m-${Date.now()}`,
        name: newName.trim(),
        handle,
        role: newRole.trim() || 'Contributor',
        department: 'Product Delivery',
        access: 'Member',
      },
    ]);
    setNewName('');
    setInviting(false);
    onNotify(`Invited ${newName.trim()} to ${project.repoName}`);
  };

  return (
    <div className="p-4 max-w-5xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-[#0052CC]" />
          <div>
            <h1 className="text-base font-semibold tracking-tight text-slate-900">
              People &amp; Teams
            </h1>
            <p className="text-xs text-slate-500">
              Manage team members, roles, and project access for {project.repoName}.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setInviting((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0052CC] hover:bg-[#0747A6] text-white text-xs font-semibold"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Add people
        </button>
      </div>

      {inviting && (
        <form
          onSubmit={handleInvite}
          className="rounded-lg border border-blue-200 bg-blue-50/40 p-3.5 flex flex-wrap items-end gap-3"
        >
          <div className="flex-1 min-w-[180px]">
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Full name
            </label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Jordan Lee"
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
            />
          </div>
          <div className="w-48">
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Role
            </label>
            <input
              type="text"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 rounded bg-[#0052CC] text-white text-xs font-semibold"
          >
            Invite
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {members.map((m) => {
          const assignedCount = project.stories.filter(
            (s) => (s.assignee ?? '').toLowerCase() === m.handle.toLowerCase()
          ).length;
          const assignedPts = project.stories
            .filter(
              (s) => (s.assignee ?? '').toLowerCase() === m.handle.toLowerCase()
            )
            .reduce((sum, s) => sum + (s.estimate ?? 0), 0);
          return (
            <div
              key={m.id}
              className="rounded-lg border border-slate-200 bg-white p-3.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-full bg-slate-800 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {m.name
                    .split(' ')
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {m.name}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {m.role} · <span className="font-mono">@{m.handle}</span>
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0 space-y-1">
                <div className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-bold uppercase text-slate-700 inline-block">
                  {m.access}
                </div>
                <div className="text-[11px] font-mono text-slate-500">
                  {assignedCount} issues · {assignedPts} pts
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ----------------------------- 6. APPS & INTEGRATIONS ----------------------------- */
interface AppIntegration {
  id: string;
  name: string;
  category: string;
  description: string;
  connected: boolean;
}

const DEFAULT_APPS: AppIntegration[] = [
  {
    id: 'app-github',
    name: 'GitHub for Jira',
    category: 'Source control',
    description: 'Link branches, commits, pull requests, and smart commits to issue keys.',
    connected: true,
  },
  {
    id: 'app-slack',
    name: 'Slack',
    category: 'Communication',
    description: 'Receive sprint transitions, blocker flags, and incident alerts in channels.',
    connected: true,
  },
  {
    id: 'app-ci',
    name: 'GitHub Actions CI/CD',
    category: 'DevOps',
    description: 'Automatically record build and deployment status across environments.',
    connected: true,
  },
  {
    id: 'app-figma',
    name: 'Figma for Jira',
    category: 'Design',
    description: 'Embed interactive prototypes and design specs directly inside stories.',
    connected: false,
  },
  {
    id: 'app-sentry',
    name: 'Sentry',
    category: 'Observability',
    description: 'Auto-create Jira bug tickets from production error spikes.',
    connected: false,
  },
  {
    id: 'app-pagerduty',
    name: 'PagerDuty',
    category: 'On-call',
    description: 'Sync severity-1 incidents and escalation schedules with Operations.',
    connected: false,
  },
];

export const JiraAppsView: React.FC<{
  onNotify: (msg: string) => void;
}> = ({ onNotify }) => {
  const [apps, setApps] = useState<AppIntegration[]>(() => {
    try {
      const raw = localStorage.getItem('jira-connected-apps-v1');
      const parsed = safeJsonParse<unknown>(raw, DEFAULT_APPS);
      return Array.isArray(parsed) ? (parsed as AppIntegration[]) : DEFAULT_APPS;
    } catch {
      return DEFAULT_APPS;
    }
  });

  const toggle = (id: string) => {
    const next = apps.map((a) =>
      a.id === id ? { ...a, connected: !a.connected } : a
    );
    setApps(next);
    try {
      localStorage.setItem('jira-connected-apps-v1', JSON.stringify(next));
    } catch {
      // ignore
    }
    const target = next.find((a) => a.id === id);
    if (target) {
      onNotify(`${target.connected ? 'Connected' : 'Disconnected'} ${target.name}`);
    }
  };

  return (
    <div className="p-4 max-w-5xl mx-auto space-y-4">
      <div className="flex items-center gap-2 pb-2.5 border-b border-slate-200">
        <Puzzle className="w-4 h-4 text-[#0052CC]" />
        <div>
          <h1 className="text-base font-semibold tracking-tight text-slate-900">
            Apps &amp; Integrations
          </h1>
          <p className="text-xs text-slate-500">
            Connect development, design, CI/CD, and alerting tools to Jira Software.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {apps.map((app) => (
          <div
            key={app.id}
            className="rounded-lg border border-slate-200 bg-white p-4 flex flex-col justify-between gap-3"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  {app.name}
                </span>
                <span className="text-[10px] font-semibold uppercase text-slate-500">
                  {app.category}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {app.description}
              </p>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                  app.connected ? 'text-emerald-700' : 'text-slate-400'
                }`}
              >
                {app.connected && <CheckCircle2 className="w-3.5 h-3.5" />}
                {app.connected ? 'Connected' : 'Not connected'}
              </span>
              <button
                type="button"
                onClick={() => toggle(app.id)}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold border transition-colors ${
                  app.connected
                    ? 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    : 'bg-[#0052CC] border-[#0052CC] text-white hover:bg-[#0747A6]'
                }`}
              >
                {app.connected ? 'Disconnect' : 'Connect'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ----------------------------- 7. PROJECT SETTINGS ----------------------------- */
export const JiraProjectSettingsView: React.FC<{
  project: ProjectState;
  onOpenSprintModal: () => void;
}> = ({ project, onOpenSprintModal }) => {
  const [tab, setTab] = useState<
    'details' | 'issue-types' | 'workflow' | 'access' | 'notifications'
  >('details');

  return (
    <div className="p-4 max-w-5xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <Settings className="w-4 h-4 text-[#0052CC]" />
          <div>
            <h1 className="text-base font-semibold tracking-tight text-slate-900">
              Project settings
            </h1>
            <p className="text-xs text-slate-500">
              Configure {project.repoName} metadata, issue types, workflow, and
              notifications.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenSprintModal}
          className="px-3 py-1.5 rounded-md bg-[#0052CC] hover:bg-[#0747A6] text-white text-xs font-semibold"
        >
          Edit sprint &amp; profile
        </button>
      </div>

      <div className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto">
        {(
          [
            { id: 'details', label: 'Details', icon: Settings },
            { id: 'issue-types', label: 'Issue types', icon: Layers },
            { id: 'workflow', label: 'Workflow', icon: Workflow },
            { id: 'access', label: 'Access', icon: Lock },
            { id: 'notifications', label: 'Notifications', icon: Bell },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 whitespace-nowrap ${
                tab === t.id
                  ? 'border-[#0052CC] text-[#0052CC]'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'details' && (
        <div className="rounded-lg border border-slate-200 bg-white p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <div className="text-slate-500 font-medium">Project name</div>
            <div className="mt-1 font-mono font-semibold text-slate-900">
              {project.repoName}
            </div>
          </div>
          <div>
            <div className="text-slate-500 font-medium">Project key</div>
            <div className="mt-1 font-mono font-semibold text-slate-900">
              {project.repoName.slice(0, 3).toUpperCase()}
            </div>
          </div>
          <div>
            <div className="text-slate-500 font-medium">Project lead</div>
            <div className="mt-1 font-semibold text-slate-900">
              {project.displayName} (@{project.githubUsername})
            </div>
          </div>
          <div>
            <div className="text-slate-500 font-medium">Template</div>
            <div className="mt-1 text-slate-900">
              Scrum + Kanban + Product Discovery (Company-managed)
            </div>
          </div>
        </div>
      )}

      {tab === 'issue-types' && (
        <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 text-xs">
          {(['story', 'task', 'bug', 'spike'] as IssueType[]).map((type) => (
            <div
              key={type}
              className="px-4 py-3 flex items-center justify-between"
            >
              <span className="inline-flex items-center gap-2 font-semibold text-slate-900">
                <IssueTypeIcon type={type} />
                {ISSUE_TYPE_LABELS[type]}
              </span>
              <span className="font-mono text-slate-500">
                {
                  project.stories.filter((s) => (s.issueType ?? 'story') === type)
                    .length
                }{' '}
                issues
              </span>
            </div>
          ))}
        </div>
      )}

      {tab === 'workflow' && (
        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
          <div className="text-xs font-semibold text-slate-800">
            Active 5-Stage Delivery Workflow
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {KANBAN_COLUMNS.map((col, idx) => (
              <React.Fragment key={col.id}>
                <span className="px-3 py-1.5 rounded-md border border-slate-200 bg-slate-50 font-semibold text-slate-800">
                  {col.title}
                </span>
                {idx < KANBAN_COLUMNS.length - 1 && (
                  <span className="text-slate-400">→</span>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      )}

      {tab === 'access' && (
        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-2 text-xs">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <Shield className="w-4 h-4 text-emerald-600" />
            Open team access
          </div>
          <p className="text-slate-600">
            Authenticated members can view, create, estimate, and transition
            issues. Project administrators ({project.displayName}) manage sprint
            settings and automation rules.
          </p>
        </div>
      )}

      {tab === 'notifications' && (
        <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 text-xs">
          {[
            'Issue created or assigned to you',
            'Story transitioned to Review/QA or Done',
            'Sprint started or completed',
            'Deployment succeeded / rolled back',
          ].map((item) => (
            <div
              key={item}
              className="px-4 py-3 flex items-center justify-between"
            >
              <span className="text-slate-800">{item}</span>
              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                <Check className="w-3.5 h-3.5" /> Enabled
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
