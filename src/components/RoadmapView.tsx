import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Columns3,
  GanttChartSquare,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { DEFAULT_EPICS, DEFAULT_ROADMAP_IDEAS } from '../data/defaultProject';
import {
  Epic,
  EpicColor,
  ProjectState,
  RoadmapHorizon,
  RoadmapIdea,
  RoadmapIdeaGoal,
  UserStory,
} from '../types/agile';
import {
  EPIC_COLOR_STYLES,
  IssueTypeIcon,
  getIssueKey,
} from './IssueMetaIcons';

interface RoadmapViewProps {
  project: ProjectState;
  onSelectStory: (story: UserStory) => void;
  onCreateEpic: (epic: Omit<Epic, 'id'>) => void;
  onAddIdea: (idea: Omit<RoadmapIdea, 'id'>) => void;
  onUpdateIdea: (
    ideaId: string,
    updates: Partial<Omit<RoadmapIdea, 'id'>>
  ) => void;
  onDeleteIdea: (ideaId: string) => void;
}

const EPIC_COLORS: EpicColor[] = ['blue', 'emerald', 'violet', 'amber', 'slate'];

const HORIZON_CONFIG: {
  id: RoadmapHorizon;
  label: string;
  emoji?: string;
  pillBg: string;
  pillText: string;
}[] = [
  {
    id: 'now',
    label: 'Now',
    emoji: '🚀',
    pillBg: 'bg-[#DFD8FD]',
    pillText: 'text-[#352C63]',
  },
  {
    id: 'next',
    label: 'Next',
    emoji: '🕒',
    pillBg: 'bg-[#D6DCE5]',
    pillText: 'text-[#253858]',
  },
  {
    id: 'later',
    label: 'Later',
    emoji: '⏳',
    pillBg: 'bg-[#C0B6F2]',
    pillText: 'text-[#2B2057]',
  },
  {
    id: 'no-value',
    label: 'No value',
    pillBg: 'bg-[#DFE1E6]',
    pillText: 'text-[#42526E]',
  },
];

const GOAL_META: Record<
  RoadmapIdeaGoal,
  { label: string; emoji: string; badgeClass: string }
> = {
  'increase-csat': {
    label: 'Increase CSAT',
    emoji: '📈',
    badgeClass: 'bg-[#85B8FF]/70 text-[#09326C]',
  },
  differentiate: {
    label: 'Differentiate',
    emoji: '🤩',
    badgeClass: 'bg-[#9DD9EE]/75 text-[#164555]',
  },
  'improve-conversion': {
    label: 'Improve conversion',
    emoji: '💰',
    badgeClass: 'bg-[#7EE2B8]/75 text-[#164B35]',
  },
};

function getPriorityEmoji(score: number): string | null {
  if (score >= 75) return '🚀';
  if (score >= 45) return '🔥';
  return null;
}

function getPriorityBg(score: number): string {
  if (score >= 75) return 'bg-[#D7F7EC] text-[#164B35]';
  if (score >= 45) return 'bg-[#FFF3C4] text-[#533F04]';
  return 'bg-[#EBECF0] text-[#172B4D]';
}

function parseUtcDay(dateStr: string): number {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return Date.UTC(2026, 11, 1) / 86400000;
  }
  return Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000;
}

export const RoadmapView: React.FC<RoadmapViewProps> = ({
  project,
  onSelectStory,
  onCreateEpic,
  onAddIdea,
  onUpdateIdea,
  onDeleteIdea,
}) => {
  // Mode switch: Product Discovery Idea Board vs Epics Gantt Timeline
  const [mode, setMode] = useState<'ideas' | 'timeline'>('ideas');

  // Idea Board filters & display
  const [ideaSearch, setIdeaSearch] = useState('');
  const [groupBy, setGroupBy] = useState<'none' | 'goal'>('none');
  const [goalFilter, setGoalFilter] = useState<RoadmapIdeaGoal | 'all'>('all');
  const [sortBy, setSortBy] = useState<'priority' | 'title' | 'delivery'>('priority');
  const [showPriority, setShowPriority] = useState(true);
  const [showGoal, setShowGoal] = useState(true);
  const [showDelivery, setShowDelivery] = useState(true);
  const [fieldsOpen, setFieldsOpen] = useState(false);

  // Drag & drop idea state
  const [draggedIdeaId, setDraggedIdeaId] = useState<string | null>(null);
  const [dropHorizon, setDropHorizon] = useState<RoadmapHorizon | null>(null);

  // Add/Edit idea inline or modal
  const [addingHorizon, setAddingHorizon] = useState<RoadmapHorizon | null>(null);
  const [newIdeaTitle, setNewIdeaTitle] = useState('');
  const [newIdeaGoal, setNewIdeaGoal] = useState<RoadmapIdeaGoal>('increase-csat');
  const [newIdeaScore, setNewIdeaScore] = useState('50');
  const [editingIdea, setEditingIdea] = useState<RoadmapIdea | null>(null);

  // Timeline state
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [key, setKey] = useState('');
  const [startDate, setStartDate] = useState(project.sprint.startDate);
  const [endDate, setEndDate] = useState('2026-12-20');
  const [color, setColor] = useState<EpicColor>('blue');

  const epics = project.epics ?? DEFAULT_EPICS;
  const ideas = project.roadmapIdeas ?? DEFAULT_ROADMAP_IDEAS;

  const filteredIdeas = useMemo(() => {
    const q = ideaSearch.trim().toLowerCase();
    return ideas
      .filter((idea) => {
        if (goalFilter !== 'all' && idea.goal !== goalFilter) return false;
        if (q && !idea.title.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'title') return a.title.localeCompare(b.title);
        if (sortBy === 'delivery') return (b.deliveryPct ?? -1) - (a.deliveryPct ?? -1);
        return b.priorityScore - a.priorityScore;
      });
  }, [ideas, ideaSearch, goalFilter, sortBy]);

  const timeline = useMemo(() => {
    const startDays = [
      parseUtcDay(project.sprint.startDate) - 7,
      ...epics.map((e) => parseUtcDay(e.startDate)),
    ];
    const endDays = [
      parseUtcDay(project.sprint.endDate) + 14,
      ...epics.map((e) => parseUtcDay(e.endDate)),
    ];
    const minDay = Math.min(...startDays);
    const maxDay = Math.max(...endDays);
    const span = Math.max(14, maxDay - minDay);

    const weeks: { label: string; pct: number }[] = [];
    for (let d = minDay; d <= maxDay; d += 7) {
      const dt = new Date(d * 86400000);
      weeks.push({
        label: dt.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          timeZone: 'UTC',
        }),
        pct: ((d - minDay) / span) * 100,
      });
    }

    const currentDayNum =
      parseUtcDay(project.sprint.startDate) + (project.sprint.currentDay - 1);
    const todayPct = Math.min(100, Math.max(0, ((currentDayNum - minDay) / span) * 100));

    return { minDay, maxDay, span, weeks, todayPct };
  }, [epics, project.sprint.startDate, project.sprint.endDate, project.sprint.currentDay]);

  const handleSubmitEpic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onCreateEpic({
      key:
        key.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) ||
        title.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) ||
        'EPIC',
      title: title.trim(),
      description: 'Planned roadmap epic.',
      color,
      startDate,
      endDate: endDate >= startDate ? endDate : startDate,
    });
    setTitle('');
    setKey('');
    setShowAddForm(false);
  };

  const handleCreateIdea = (horizon: RoadmapHorizon) => {
    const trimmed = newIdeaTitle.trim();
    if (!trimmed) return;
    const score = Math.max(0, Math.min(100, Math.round(Number(newIdeaScore) || 50)));
    onAddIdea({
      title: trimmed,
      horizon,
      priorityScore: score,
      goal: newIdeaGoal,
      deliveryPct: horizon === 'now' ? 0 : undefined,
    });
    setNewIdeaTitle('');
    setNewIdeaScore('50');
    setAddingHorizon(null);
  };

  const visibleFieldCount =
    (showPriority ? 1 : 0) + (showGoal ? 1 : 0) + (showDelivery ? 1 : 0) + 1;

  return (
    <div className="h-full overflow-y-auto bg-white">
      <div className="max-w-[1440px] mx-auto px-6 py-5 space-y-5">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500">
              Projects / <span className="font-mono">{project.repoName}</span>
            </div>
            <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900">
              Roadmap
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {/* Switch between Now/Next/Later Idea Board & Timeline Gantt */}
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMode('ideas')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-medium transition-colors ${
                  mode === 'ideas'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                Idea Board
              </button>
              <button
                type="button"
                onClick={() => setMode('timeline')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded font-medium transition-colors ${
                  mode === 'timeline'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <GanttChartSquare className="w-3.5 h-3.5" />
                Timeline
              </button>
            </div>

            {mode === 'timeline' && (
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Epic
              </button>
            )}
          </div>
        </div>

        {/* Mode 1: Jira Product Discovery Now / Next / Later Roadmap Board */}
        {mode === 'ideas' && (
          <div className="space-y-4">
            {/* Toolbar matching screenshot */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 text-xs font-semibold">
                  Column · Roadmap
                </span>

                <select
                  value={groupBy}
                  onChange={(e) =>
                    setGroupBy(e.target.value as 'none' | 'goal')
                  }
                  aria-label="Group roadmap ideas"
                  className="px-2.5 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200/70 rounded-md text-slate-700 border border-transparent focus:outline-none focus:border-blue-600"
                >
                  <option value="none">Group by: None</option>
                  <option value="goal">Group by: Goal</option>
                </select>

                <select
                  value={goalFilter}
                  onChange={(e) =>
                    setGoalFilter(e.target.value as RoadmapIdeaGoal | 'all')
                  }
                  aria-label="Filter ideas by goal"
                  className="px-2.5 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200/70 rounded-md text-slate-700 border border-transparent focus:outline-none focus:border-blue-600"
                >
                  <option value="all">Filter: All goals</option>
                  <option value="increase-csat">📈 Increase CSAT</option>
                  <option value="differentiate">🤩 Differentiate</option>
                  <option value="improve-conversion">💰 Improve conversion</option>
                </select>

                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as 'priority' | 'title' | 'delivery')
                  }
                  aria-label="Sort roadmap ideas"
                  className="px-2.5 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200/70 rounded-md text-slate-700 border border-transparent focus:outline-none focus:border-blue-600"
                >
                  <option value="priority">Sort: Priority score</option>
                  <option value="delivery">Sort: Delivery %</option>
                  <option value="title">Sort: Title</option>
                </select>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setFieldsOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 text-xs font-semibold hover:bg-blue-100"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    Fields
                    <span className="px-1.5 py-0.2 rounded bg-blue-200/80 text-[10px] font-mono">
                      {visibleFieldCount}
                    </span>
                  </button>
                  {fieldsOpen && (
                    <div className="absolute left-0 mt-1.5 w-48 z-30 rounded-lg border border-slate-200 bg-white shadow-lg p-3 space-y-2 text-xs text-slate-700">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>Priority score</span>
                        <input
                          type="checkbox"
                          checked={showPriority}
                          onChange={(e) => setShowPriority(e.target.checked)}
                          className="accent-blue-700"
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>Goal badge</span>
                        <input
                          type="checkbox"
                          checked={showGoal}
                          onChange={(e) => setShowGoal(e.target.checked)}
                          className="accent-blue-700"
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span>Delivery bar</span>
                        <input
                          type="checkbox"
                          checked={showDelivery}
                          onChange={(e) => setShowDelivery(e.target.checked)}
                          className="accent-blue-700"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={ideaSearch}
                  onChange={(e) => setIdeaSearch(e.target.value)}
                  placeholder="Find an idea in this view"
                  className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                />
                {ideaSearch && (
                  <button
                    type="button"
                    onClick={() => setIdeaSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* 4 Lavender-Tinted Horizon Columns (Now, Next, Later, No value) */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 items-start">
              {HORIZON_CONFIG.map((col) => {
                const colIdeas = filteredIdeas.filter(
                  (i) => i.horizon === col.id
                );
                const isDropTarget = dropHorizon === col.id;
                return (
                  <section
                    key={col.id}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dropHorizon !== col.id) setDropHorizon(col.id);
                    }}
                    onDragLeave={() => {
                      if (dropHorizon === col.id) setDropHorizon(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDropHorizon(null);
                      const id =
                        draggedIdeaId || e.dataTransfer.getData('text/plain');
                      if (id) {
                        const existing = ideas.find((i) => i.id === id);
                        onUpdateIdea(id, {
                          horizon: col.id,
                          deliveryPct:
                            col.id === 'now'
                              ? existing?.deliveryPct ?? 10
                              : existing?.deliveryPct,
                        });
                      }
                      setDraggedIdeaId(null);
                    }}
                    className={`rounded-xl bg-[#F3F0FA]/80 p-3 flex flex-col min-h-[420px] transition-all ${
                      isDropTarget
                        ? 'ring-2 ring-blue-500 bg-blue-50/60'
                        : 'border border-slate-200/70'
                    }`}
                  >
                    {/* Column Header */}
                    <div className="flex items-center justify-between mb-3 px-0.5">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-semibold ${col.pillBg} ${col.pillText}`}
                      >
                        {col.emoji && <span>{col.emoji}</span>}
                        {col.label}
                      </span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {colIdeas.length}
                      </span>
                    </div>

                    {/* Idea Cards */}
                    <div className="space-y-2.5 flex-1">
                      {(groupBy === 'goal'
                        ? (Object.keys(GOAL_META) as RoadmapIdeaGoal[])
                            .map((g) => ({
                              key: g,
                              label: `${GOAL_META[g].emoji} ${GOAL_META[g].label}`,
                              items: colIdeas.filter((i) => i.goal === g),
                            }))
                            .filter((grp) => grp.items.length > 0)
                        : [{ key: 'all', label: '', items: colIdeas }]
                      ).map((grp) => (
                        <div key={grp.key} className="space-y-2.5">
                          {groupBy === 'goal' && (
                            <div className="text-[10.5px] font-semibold text-slate-500 uppercase tracking-wide pt-1 px-0.5">
                              {grp.label} ({grp.items.length})
                            </div>
                          )}
                          {grp.items.map((idea) => {
                            const goalInfo = GOAL_META[idea.goal];
                            const scoreEmoji = getPriorityEmoji(idea.priorityScore);
                            const delivery = Math.max(
                              0,
                              Math.min(100, idea.deliveryPct ?? 0)
                            );
                            return (
                              <article
                                key={idea.id}
                                draggable
                                onDragStart={(e) => {
                                  setDraggedIdeaId(idea.id);
                                  e.dataTransfer.setData('text/plain', idea.id);
                                  e.dataTransfer.effectAllowed = 'move';
                                }}
                                onDragEnd={() => {
                                  setDraggedIdeaId(null);
                                  setDropHorizon(null);
                                }}
                                onClick={() => setEditingIdea(idea)}
                                className={`rounded-lg bg-white border border-slate-200/90 p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-blue-300 hover:shadow-sm transition-all cursor-pointer space-y-2.5 ${
                                  draggedIdeaId === idea.id ? 'opacity-40' : ''
                                }`}
                              >
                                <h3 className="text-[13px] font-semibold text-slate-900 leading-snug">
                                  {idea.title}
                                </h3>

                                {showPriority && (
                                  <div className="flex items-center gap-2 text-[11px]">
                                    <span className="text-slate-500 w-20 shrink-0">
                                      Priority score
                                    </span>
                                    <span
                                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono font-bold tabular-nums ${getPriorityBg(
                                        idea.priorityScore
                                      )}`}
                                    >
                                      {scoreEmoji && <span>{scoreEmoji}</span>}
                                      {idea.priorityScore}
                                    </span>
                                  </div>
                                )}

                                {showGoal && (
                                  <div className="flex items-center gap-2 text-[11px]">
                                    <span className="text-slate-500 w-20 shrink-0">
                                      Goal
                                    </span>
                                    <span
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold ${goalInfo.badgeClass}`}
                                    >
                                      <span>{goalInfo.emoji}</span>
                                      {goalInfo.label}
                                    </span>
                                  </div>
                                )}

                                {showDelivery &&
                                  (col.id === 'now' || idea.deliveryPct !== undefined) && (
                                    <div className="flex items-center gap-2 text-[11px] pt-0.5">
                                      <span className="text-slate-500 w-20 shrink-0">
                                        Delivery
                                      </span>
                                      <div className="flex-1 flex items-center gap-2 min-w-0">
                                        <div className="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden flex">
                                          <div
                                            className="h-full bg-emerald-500"
                                            style={{
                                              width: `${Math.min(100, Math.round(delivery * 0.65))}%`,
                                            }}
                                          />
                                          <div
                                            className="h-full bg-blue-600"
                                            style={{
                                              width: `${Math.max(0, delivery - Math.round(delivery * 0.65))}%`,
                                            }}
                                          />
                                        </div>
                                        <span className="font-mono text-[10px] text-slate-600 tabular-nums shrink-0">
                                          {delivery}% Done
                                        </span>
                                      </div>
                                    </div>
                                  )}
                              </article>
                            );
                          })}
                        </div>
                      ))}

                      {/* Inline Add Idea form */}
                      {addingHorizon === col.id && (
                        <div className="rounded-lg bg-white border border-blue-400 p-3 space-y-2 shadow-sm">
                          <input
                            type="text"
                            autoFocus
                            value={newIdeaTitle}
                            onChange={(e) => setNewIdeaTitle(e.target.value)}
                            placeholder="Describe the roadmap idea..."
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleCreateIdea(col.id);
                              if (e.key === 'Escape') setAddingHorizon(null);
                            }}
                            className="w-full px-2 py-1 text-xs border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                          />
                          <div className="flex items-center gap-2">
                            <select
                              value={newIdeaGoal}
                              onChange={(e) =>
                                setNewIdeaGoal(e.target.value as RoadmapIdeaGoal)
                              }
                              className="flex-1 px-1.5 py-1 text-[11px] border border-slate-300 rounded"
                            >
                              <option value="increase-csat">Increase CSAT</option>
                              <option value="differentiate">Differentiate</option>
                              <option value="improve-conversion">
                                Improve conversion
                              </option>
                            </select>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={newIdeaScore}
                              onChange={(e) => setNewIdeaScore(e.target.value)}
                              className="w-16 px-1.5 py-1 text-[11px] font-mono border border-slate-300 rounded text-right"
                              title="Priority score (0-100)"
                            />
                          </div>
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setAddingHorizon(null)}
                              className="px-2 py-1 text-[11px] text-slate-600 hover:text-slate-900"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCreateIdea(col.id)}
                              className="px-2.5 py-1 text-[11px] font-medium bg-blue-700 text-white rounded hover:bg-blue-800"
                            >
                              Add
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* + Add idea column footer */}
                    {addingHorizon !== col.id && (
                      <button
                        type="button"
                        onClick={() => {
                          setAddingHorizon(col.id);
                          setNewIdeaTitle('');
                        }}
                        className="mt-3 px-2 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-white/70 inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add idea
                      </button>
                    )}
                  </section>
                );
              })}
            </div>
          </div>
        )}

        {/* Mode 2: Existing Epics Horizontal Gantt Timeline */}
        {mode === 'timeline' && (
          <div className="space-y-4">
            {showAddForm && (
              <form
                onSubmit={handleSubmitEpic}
                className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-6 gap-3 items-end"
              >
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Epic Title
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Observability & Alerts"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Key
                  </label>
                  <input
                    type="text"
                    value={key}
                    onChange={(e) => setKey(e.target.value)}
                    placeholder="OBS"
                    maxLength={6}
                    className="w-full px-2.5 py-1.5 text-xs font-mono uppercase border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-2 py-1.5 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-2 py-1.5 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {EPIC_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColor(c)}
                        aria-label={`Epic color ${c}`}
                        className={`w-4 h-4 rounded-full border-2 ${
                          color === c ? 'border-slate-900' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: EPIC_COLOR_STYLES[c].dot }}
                      />
                    ))}
                  </div>
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md"
                  >
                    Add
                  </button>
                </div>
              </form>
            )}

            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <div className="min-w-[820px]">
                  <div className="grid grid-cols-[260px_1fr] border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-600">
                    <div className="px-4 py-3 border-r border-slate-200">
                      Epics &amp; Linked Stories
                    </div>
                    <div className="relative h-10">
                      {timeline.weeks.map((w) => (
                        <div
                          key={w.label}
                          className="absolute top-0 bottom-0 border-l border-slate-200/80 pl-2 flex items-center font-mono text-[10.5px] text-slate-500"
                          style={{ left: `${w.pct}%` }}
                        >
                          {w.label}
                        </div>
                      ))}
                      <div
                        className="absolute top-0 bottom-0 w-px bg-blue-600 z-10"
                        style={{ left: `${timeline.todayPct}%` }}
                      >
                        <span className="absolute -translate-x-1/2 top-1 px-1 py-0.2 bg-blue-700 text-white font-mono text-[9px] rounded-xs">
                          Day {project.sprint.currentDay}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {epics.map((epic) => {
                      const epicStories = project.stories.filter(
                        (s) => s.epicId === epic.id
                      );
                      const totalPts = epicStories.reduce(
                        (sum, s) => sum + (s.estimate ?? 0),
                        0
                      );
                      const doneCount = epicStories.filter(
                        (s) => s.column === 'done'
                      ).length;
                      const donePct =
                        epicStories.length > 0
                          ? Math.round((doneCount / epicStories.length) * 100)
                          : 0;
                      const leftPct = Math.max(
                        0,
                        ((parseUtcDay(epic.startDate) - timeline.minDay) /
                          timeline.span) *
                          100
                      );
                      const rightPct = Math.min(
                        100,
                        ((parseUtcDay(epic.endDate) - timeline.minDay) /
                          timeline.span) *
                          100
                      );
                      const widthPct = Math.max(8, rightPct - leftPct);
                      const style = EPIC_COLOR_STYLES[epic.color];
                      const isOpen = Boolean(expandedIds[epic.id]);

                      return (
                        <div key={epic.id}>
                          <div className="grid grid-cols-[260px_1fr] hover:bg-slate-50/60 transition-colors">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedIds((prev) => ({
                                  ...prev,
                                  [epic.id]: !prev[epic.id],
                                }))
                              }
                              className="px-4 py-3 border-r border-slate-200 flex items-center gap-2 text-left min-w-0"
                            >
                              {isOpen ? (
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              )}
                              <span
                                className="w-2.5 h-2.5 rounded-xs shrink-0"
                                style={{ backgroundColor: style.dot }}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-semibold text-slate-900 truncate">
                                  {epic.title}
                                </div>
                                <div className="text-[10.5px] font-mono text-slate-500 tabular-nums">
                                  {epicStories.length} issues · {totalPts} pts ·{' '}
                                  {donePct}% done
                                </div>
                              </div>
                            </button>

                            <div className="relative h-14 flex items-center">
                              {timeline.weeks.map((w) => (
                                <div
                                  key={w.label}
                                  className="absolute top-0 bottom-0 border-l border-slate-100 pointer-events-none"
                                  style={{ left: `${w.pct}%` }}
                                />
                              ))}
                              <div
                                className="absolute top-0 bottom-0 w-px bg-blue-600/40 pointer-events-none"
                                style={{ left: `${timeline.todayPct}%` }}
                              />
                              <div
                                title={`${epic.title}: ${epic.startDate} → ${epic.endDate} (${donePct}% done)`}
                                className={`absolute h-7 rounded-md border overflow-hidden flex items-center ${style.barSoft} ${style.border}`}
                                style={{
                                  left: `${leftPct}%`,
                                  width: `${widthPct}%`,
                                }}
                              >
                                <div
                                  className={`h-full transition-all ${style.bar}`}
                                  style={{ width: `${donePct}%`, opacity: 0.85 }}
                                />
                                <span
                                  className={`absolute left-2 right-2 text-[11px] font-semibold truncate ${
                                    donePct > 55 ? 'text-white' : style.text
                                  }`}
                                >
                                  {epic.key} · {donePct}%
                                </span>
                              </div>
                            </div>
                          </div>

                          {isOpen &&
                            epicStories.map((story) => (
                              <div
                                key={story.id}
                                onClick={() => onSelectStory(story)}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    onSelectStory(story);
                                  }
                                }}
                                className="grid grid-cols-[260px_1fr] bg-slate-50/40 hover:bg-blue-50/40 border-t border-slate-100 cursor-pointer"
                              >
                                <div className="pl-10 pr-4 py-2 border-r border-slate-200 flex items-center gap-2 min-w-0">
                                  <IssueTypeIcon type={story.issueType} />
                                  <span className="font-mono text-[10.5px] text-slate-500 shrink-0">
                                    {getIssueKey(project.repoName, story.number)}
                                  </span>
                                  <span className="text-[11px] text-slate-800 truncate">
                                    {story.title}
                                  </span>
                                </div>
                                <div className="px-4 py-2 flex items-center gap-3 text-[11px] text-slate-500 tabular-nums">
                                  <span className="font-mono font-semibold text-slate-700">
                                    {story.estimate ?? 0} pts
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="capitalize">
                                    {story.column.replace('-', ' ')}
                                  </span>
                                  {story.version && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-mono">
                                        {story.version}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            ))}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Edit Idea Modal */}
      {editingIdea && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setEditingIdea(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Edit Roadmap Idea</h3>
              <button
                type="button"
                onClick={() => setEditingIdea(null)}
                className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  value={editingIdea.title}
                  onChange={(e) =>
                    setEditingIdea({ ...editingIdea, title: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">
                    Horizon
                  </label>
                  <select
                    value={editingIdea.horizon}
                    onChange={(e) =>
                      setEditingIdea({
                        ...editingIdea,
                        horizon: e.target.value as RoadmapHorizon,
                      })
                    }
                    className="w-full px-2 py-1.5 border border-slate-300 rounded-md"
                  >
                    <option value="now">🚀 Now</option>
                    <option value="next">🕒 Next</option>
                    <option value="later">⏳ Later</option>
                    <option value="no-value">No value</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">
                    Goal
                  </label>
                  <select
                    value={editingIdea.goal}
                    onChange={(e) =>
                      setEditingIdea({
                        ...editingIdea,
                        goal: e.target.value as RoadmapIdeaGoal,
                      })
                    }
                    className="w-full px-2 py-1.5 border border-slate-300 rounded-md"
                  >
                    <option value="increase-csat">📈 Increase CSAT</option>
                    <option value="differentiate">🤩 Differentiate</option>
                    <option value="improve-conversion">
                      💰 Improve conversion
                    </option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">
                    Priority score (0–100)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={editingIdea.priorityScore}
                    onChange={(e) =>
                      setEditingIdea({
                        ...editingIdea,
                        priorityScore: Math.max(
                          0,
                          Math.min(100, Number(e.target.value) || 0)
                        ),
                      })
                    }
                    className="w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">
                    Delivery % (optional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={editingIdea.deliveryPct ?? ''}
                    placeholder="None"
                    onChange={(e) =>
                      setEditingIdea({
                        ...editingIdea,
                        deliveryPct:
                          e.target.value === ''
                            ? undefined
                            : Math.max(
                                0,
                                Math.min(100, Number(e.target.value) || 0)
                              ),
                      })
                    }
                    className="w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded-md"
                  />
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  onDeleteIdea(editingIdea.id);
                  setEditingIdea(null);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete idea
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingIdea(null)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateIdea(editingIdea.id, {
                      title: editingIdea.title.trim() || 'Untitled idea',
                      horizon: editingIdea.horizon,
                      goal: editingIdea.goal,
                      priorityScore: editingIdea.priorityScore,
                      deliveryPct: editingIdea.deliveryPct,
                    });
                    setEditingIdea(null);
                  }}
                  className="px-3.5 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800"
                >
                  Save changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
