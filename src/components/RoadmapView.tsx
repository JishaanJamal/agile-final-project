import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ChevronDown,
  ChevronRight,
  Columns3,
  GanttChartSquare,
  Gauge,
  GitFork,
  Globe,
  Inbox,
  Info,
  Lightbulb,
  Megaphone,
  MessageSquare,
  Plus,
  ScatterChart,
  Search,
  Share2,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_DISCOVERY_BETS,
  DEFAULT_DISCOVERY_COMMENTS,
  DEFAULT_EPICS,
  DEFAULT_ROADMAP_IDEAS,
} from '../data/defaultProject';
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
import {
  AllIdeasTableView,
  ArchiveIdeasView,
  EffortImpactMatrixView,
  IdeaIntakeView,
  ImpactAssessmentView,
  OpportunitySolutionTreeView,
} from './ProductDiscoveryViews';
import { safeJsonParse } from '../utils/security';

export type DiscoveryMode =
  | 'intake'
  | 'all-ideas'
  | 'impact'
  | 'ideas'
  | 'tree'
  | 'matrix'
  | 'timeline'
  | 'archive';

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
  onTogglePublished?: () => void;
  onAddDiscoveryComment?: (text: string) => void;
  onDeleteDiscoveryComment?: (commentId: string) => void;
  onNotify?: (msg: string) => void;
  controlledMode?: DiscoveryMode;
  onModeChange?: (mode: DiscoveryMode) => void;
  hideInternalTabs?: boolean;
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
  onTogglePublished,
  onAddDiscoveryComment,
  onDeleteDiscoveryComment,
  onNotify,
  controlledMode,
  onModeChange,
  hideInternalTabs = false,
}) => {
  // Full Jira Product Discovery view suite
  const [internalMode, setInternalMode] = useState<DiscoveryMode>('ideas');
  const mode = controlledMode ?? internalMode;
  const setMode = (next: DiscoveryMode) => {
    setInternalMode(next);
    onModeChange?.(next);
  };
  const [aboutOpen, setAboutOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackItems, setFeedbackItems] = useState<
    { id: string; text: string; createdAt: string }[]
  >(() => {
    try {
      const raw = localStorage.getItem('jira-discovery-feedback-v1');
      const parsed = safeJsonParse<unknown>(raw, []);
      return Array.isArray(parsed)
        ? (parsed as { id: string; text: string; createdAt: string }[])
        : [];
    } catch {
      return [];
    }
  });
  const [createViewOpen, setCreateViewOpen] = useState(false);
  const [newViewName, setNewViewName] = useState('');
  const [newViewGoal, setNewViewGoal] = useState<RoadmapIdeaGoal | 'all'>('all');
  const [customViews, setCustomViews] = useState<
    { id: string; name: string; goal: RoadmapIdeaGoal | 'all' }[]
  >(() => {
    try {
      const raw = localStorage.getItem('jira-discovery-views-v1');
      const parsed = safeJsonParse<unknown>(raw, []);
      return Array.isArray(parsed)
        ? (parsed as { id: string; name: string; goal: RoadmapIdeaGoal | 'all' }[])
        : [];
    } catch {
      return [];
    }
  });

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
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [project.avatarUrl]);

  const epics = project.epics ?? DEFAULT_EPICS;
  const ideas = project.roadmapIdeas ?? DEFAULT_ROADMAP_IDEAS;
  const intakeCount = ideas.filter((i) => i.triaged === false && !i.archived).length;
  const triagedCount = ideas.filter((i) => i.triaged !== false && !i.archived).length;
  const archivedCount = ideas.filter((i) => i.archived).length;
  const discoveryComments =
    project.productDiscoveryComments ?? DEFAULT_DISCOVERY_COMMENTS;
  const isPublished = Boolean(project.productDiscoveryPublished);

  const filteredIdeas = useMemo(() => {
    const q = ideaSearch.trim().toLowerCase();
    return ideas
      .filter((idea) => {
        if (idea.archived) return false;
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
      <div className="max-w-[1440px] mx-auto px-4 py-2.5 space-y-2.5">
        {/* Top Header matching Jira Product Discovery */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="hidden sm:inline text-[11px] text-slate-400">
                <span className="font-mono">{project.repoName}</span> /
                Product Discovery /
              </span>
              <h1 className="text-base font-semibold tracking-tight text-slate-900">
                {mode === 'intake'
                  ? 'Idea intake'
                  : mode === 'all-ideas'
                    ? 'All ideas (triaged)'
                    : mode === 'ideas'
                      ? 'Now / Next / Later'
                      : mode === 'tree'
                        ? 'Opportunity / Solution tree'
                        : mode === 'matrix'
                          ? 'Effort vs Impact'
                          : 'Product timeline'}
              </h1>
              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-mono text-[11px] font-medium tabular-nums">
                {mode === 'intake'
                  ? `${intakeCount} waiting`
                  : mode === 'timeline'
                    ? `${epics.length} epics`
                    : `${triagedCount} ideas`}
              </span>
              {isPublished && (
                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                  Published
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAboutOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
            >
              <Info className="w-3.5 h-3.5 text-slate-500" />
              About
            </button>
            <button
              type="button"
              onClick={() => setCommentsOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
            >
              <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
              Comments
              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px]">
                {discoveryComments.length}
              </span>
            </button>
            {onTogglePublished && (
              <button
                type="button"
                onClick={onTogglePublished}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                  isPublished
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                {isPublished ? 'Published' : 'Publish'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const summary = `${project.repoName} Product Discovery: ${triagedCount} triaged ideas, ${intakeCount} in intake, ${epics.length} roadmap epics.`;
                navigator.clipboard?.writeText(summary).catch(() => {});
                onNotify?.('Copied Product Discovery summary to clipboard');
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
              aria-label="Share discovery summary"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share
            </button>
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

        {/* Optional About Strip */}
        {aboutOpen && (
          <div className="rounded-lg border border-blue-200 bg-blue-50/50 px-4 py-3 flex items-start justify-between gap-4 text-xs text-slate-700">
            <p className="leading-relaxed">
              <strong>Jira Product Discovery</strong> connects raw idea intake,
              impact/effort scoring, strategic bets, and Opportunity/Solution
              trees directly to your delivery timeline for{' '}
              <span className="font-mono">{project.repoName}</span>. Click any
              dot to adjust Impact or Effort and recalculate its formula{' '}
              <span className="font-mono italic">fx Impact Score</span> live.
            </p>
            <button
              type="button"
              onClick={() => setAboutOpen(false)}
              className="p-0.5 text-slate-400 hover:text-slate-700 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 8-View Product Discovery Bar matching screenshot */}
        {!hideInternalTabs && (
        <div className="flex items-center justify-between gap-2 overflow-x-auto border-b border-slate-200">
          <div className="flex items-center gap-1">
            {(
              [
                {
                  id: 'intake',
                  label: 'Idea intake',
                  icon: Inbox,
                  badge: intakeCount > 0 ? intakeCount : undefined,
                },
                {
                  id: 'all-ideas',
                  label: 'All ideas',
                  icon: Lightbulb,
                },
                {
                  id: 'impact',
                  label: 'Impact assessment',
                  icon: Gauge,
                },
                { id: 'ideas', label: 'Roadmap', icon: Columns3 },
                {
                  id: 'tree',
                  label: 'Opportunity tree',
                  icon: GitFork,
                },
                { id: 'matrix', label: 'Impact vs Effort', icon: ScatterChart },
                {
                  id: 'timeline',
                  label: 'Timeline roadmap',
                  icon: GanttChartSquare,
                },
                {
                  id: 'archive',
                  label: 'Archive',
                  icon: Archive,
                  badge: archivedCount > 0 ? archivedCount : undefined,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-t-md border-b-2 whitespace-nowrap transition-colors ${
                    active
                      ? 'border-blue-700 text-blue-800 bg-blue-50/60'
                      : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                  {'badge' in tab && tab.badge !== undefined && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-mono text-[10px]">
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
            {customViews.map((cv) => (
              <button
                key={cv.id}
                type="button"
                onClick={() => {
                  setGoalFilter(cv.goal);
                  setMode('ideas');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-indigo-700 hover:bg-indigo-50 rounded-t-md border-b-2 border-transparent whitespace-nowrap"
              >
                {cv.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0 pl-2">
            <div className="hidden xl:flex items-center -space-x-1.5 mr-1">
              {['JA', 'PN', 'DC', 'MR'].map((initials, idx) =>
                idx === 0 && !avatarError && project.avatarUrl ? (
                  <img
                    key={initials}
                    src={project.avatarUrl}
                    alt="Jamal Ahmed"
                    title="Jamal Ahmed"
                    onError={() => setAvatarError(true)}
                    className="w-6 h-6 rounded-full border-2 border-white object-cover bg-slate-900 shrink-0"
                  />
                ) : (
                  <span
                    key={initials}
                    className={`w-6 h-6 rounded-full border-2 border-white text-[9.5px] font-bold flex items-center justify-center text-white ${
                      ['bg-blue-700', 'bg-emerald-600', 'bg-amber-600', 'bg-violet-600'][idx]
                    }`}
                    title={['Jamal Ahmed', 'Priya Nair', 'David Chen', 'Maya Rao'][idx]}
                  >
                    {initials}
                  </span>
                )
              )}
              <span className="w-6 h-6 rounded-full border-2 border-white bg-slate-200 text-slate-700 text-[9px] font-bold flex items-center justify-center">
                +3
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCreateViewOpen(true)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded whitespace-nowrap"
            >
              <Plus className="w-3 h-3" />
              Create a view
            </button>
            <button
              type="button"
              onClick={() => setFeedbackOpen(true)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded whitespace-nowrap"
            >
              <Megaphone className="w-3 h-3" />
              Give feedback
            </button>
          </div>
        </div>
        )}

        {/* Discovery Views */}
        {mode === 'intake' && (
          <IdeaIntakeView
            ideas={ideas}
            onAddIdea={onAddIdea}
            onUpdateIdea={onUpdateIdea}
            onDeleteIdea={onDeleteIdea}
          />
        )}

        {mode === 'all-ideas' && (
          <AllIdeasTableView
            ideas={ideas}
            authorName={project.displayName}
            onAddIdea={onAddIdea}
            onUpdateIdea={onUpdateIdea}
            onDeleteIdea={onDeleteIdea}
            onEditIdea={setEditingIdea}
          />
        )}

        {mode === 'impact' && (
          <ImpactAssessmentView
            ideas={ideas}
            onUpdateIdea={onUpdateIdea}
            onEditIdea={setEditingIdea}
          />
        )}

        {mode === 'tree' && (
          <OpportunitySolutionTreeView
            ideas={ideas}
            onEditIdea={setEditingIdea}
          />
        )}

        {mode === 'matrix' && (
          <EffortImpactMatrixView
            ideas={ideas}
            onEditIdea={setEditingIdea}
          />
        )}

        {mode === 'archive' && (
          <ArchiveIdeasView
            ideas={ideas}
            onRestoreIdea={(id) => {
              onUpdateIdea(id, { archived: false });
              onNotify?.('Restored idea from Archive');
            }}
            onDeleteIdea={onDeleteIdea}
          />
        )}

        {/* Mode: Jira Product Discovery Now / Next / Later Roadmap Board */}
        {mode === 'ideas' && (
          <div className="space-y-2.5">
            {/* Toolbar matching screenshot */}
            <div className="flex flex-wrap items-center justify-between gap-2">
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
                    <span className="px-1.5 py-0.5 rounded bg-blue-200/80 text-[10px] font-mono">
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
                    className={`rounded-xl bg-[#F3F0FA]/80 p-2.5 flex flex-col min-h-[280px] transition-all ${
                      isDropTarget
                        ? 'ring-2 ring-blue-500 bg-blue-50/60'
                        : 'border border-slate-200/70'
                    }`}
                  >
                    {/* Column Header */}
                    <div className="flex items-center justify-between mb-2 px-0.5">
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
                    <div className="space-y-2 flex-1">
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
                                className={`rounded-lg bg-white border border-slate-200/90 p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-blue-300 hover:shadow-sm transition-all cursor-pointer space-y-1.5 ${
                                  draggedIdeaId === idea.id ? 'opacity-40' : ''
                                }`}
                              >
                                <h3 className="text-[12.5px] font-semibold text-slate-900 leading-snug">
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
                        <span className="absolute -translate-x-1/2 top-1 px-1 py-0.5 bg-blue-700 text-white font-mono text-[9px] rounded-xs">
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
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">
                    Strategic Bet
                  </label>
                  <select
                    value={editingIdea.bet ?? DEFAULT_DISCOVERY_BETS[0]}
                    onChange={(e) =>
                      setEditingIdea({ ...editingIdea, bet: e.target.value })
                    }
                    className="w-full px-2 py-1.5 border border-slate-300 rounded-md"
                  >
                    {DEFAULT_DISCOVERY_BETS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">
                    Impact (1–5)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={editingIdea.impact ?? 3}
                    onChange={(e) =>
                      setEditingIdea({
                        ...editingIdea,
                        impact: Math.max(
                          1,
                          Math.min(5, Number(e.target.value) || 3)
                        ),
                      })
                    }
                    className="w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">
                    Effort (1–5)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={editingIdea.effort ?? 3}
                    onChange={(e) =>
                      setEditingIdea({
                        ...editingIdea,
                        effort: Math.max(
                          1,
                          Math.min(5, Number(e.target.value) || 3)
                        ),
                      })
                    }
                    className="w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded-md"
                  />
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateIdea(editingIdea.id, {
                      archived: !editingIdea.archived,
                    });
                    onNotify?.(
                      editingIdea.archived
                        ? 'Restored idea from Archive'
                        : 'Archived idea'
                    );
                    setEditingIdea(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-800"
                >
                  <Archive className="w-3.5 h-3.5" />
                  {editingIdea.archived ? 'Restore' : 'Archive'}
                </button>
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
              </div>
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
                      bet: editingIdea.bet,
                      impact: editingIdea.impact,
                      effort: editingIdea.effort,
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

      {/* Discovery Comments Slide-over Drawer */}
      {commentsOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/35 flex justify-end"
          onClick={() => setCommentsOpen(false)}
        >
          <aside
            className="w-full max-w-sm bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-blue-700" />
                <h3 className="text-sm font-bold text-slate-900">
                  Discovery Comments ({discoveryComments.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCommentsOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {discoveryComments.length === 0 ? (
                <p className="text-xs text-slate-500 italic">
                  No comments yet — share prioritization context with the team.
                </p>
              ) : (
                discoveryComments.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        {c.author}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10.5px] text-slate-500">
                          {new Date(c.createdAt).toLocaleDateString()}
                        </span>
                        {onDeleteDiscoveryComment && (
                          <button
                            type="button"
                            onClick={() => onDeleteDiscoveryComment(c.id)}
                            className="text-slate-300 hover:text-rose-600"
                            aria-label="Delete comment"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-slate-700 leading-relaxed">{c.text}</p>
                  </div>
                ))
              )}
            </div>
            {onAddDiscoveryComment && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!commentDraft.trim()) return;
                  onAddDiscoveryComment(commentDraft.trim());
                  setCommentDraft('');
                }}
                className="p-4 border-t border-slate-200 space-y-2 bg-white"
              >
                <textarea
                  rows={2}
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  placeholder="Add a comment on prioritization or bets..."
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
                  >
                    Post comment
                  </button>
                </div>
              </form>
            )}
          </aside>
        </div>
      )}

      {/* Create Custom View Modal */}
      {createViewOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setCreateViewOpen(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newViewName.trim()) return;
              const next = [
                ...customViews,
                {
                  id: `cv-${Date.now()}`,
                  name: newViewName.trim(),
                  goal: newViewGoal,
                },
              ];
              setCustomViews(next);
              try {
                localStorage.setItem(
                  'jira-discovery-views-v1',
                  JSON.stringify(next)
                );
              } catch {}
              setGoalFilter(newViewGoal);
              setMode('ideas');
              setNewViewName('');
              setCreateViewOpen(false);
              onNotify?.('Saved custom discovery view');
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white shadow-2xl p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Create a custom view
              </h3>
              <button
                type="button"
                onClick={() => setCreateViewOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block font-medium text-slate-600 mb-1">
                  View name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newViewName}
                  onChange={(e) => setNewViewName(e.target.value)}
                  placeholder="e.g. CSAT Bets"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">
                  Pre-filter by Goal
                </label>
                <select
                  value={newViewGoal}
                  onChange={(e) =>
                    setNewViewGoal(e.target.value as RoadmapIdeaGoal | 'all')
                  }
                  className="w-full px-2 py-1.5 border border-slate-300 rounded-md"
                >
                  <option value="all">All goals</option>
                  <option value="increase-csat">Increase CSAT</option>
                  <option value="differentiate">Differentiate</option>
                  <option value="improve-conversion">Improve conversion</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateViewOpen(false)}
                className="px-3 py-1.5 text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 font-semibold bg-blue-700 text-white rounded-md hover:bg-blue-800"
              >
                Save view
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Give Feedback Modal */}
      {feedbackOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setFeedbackOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Megaphone className="w-4 h-4 text-blue-700" />
                Give feedback
              </h3>
              <button
                type="button"
                onClick={() => setFeedbackOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!feedbackText.trim()) return;
                const next = [
                  {
                    id: `fb-${Date.now()}`,
                    text: feedbackText.trim(),
                    createdAt: new Date().toISOString(),
                  },
                  ...feedbackItems,
                ];
                setFeedbackItems(next);
                try {
                  localStorage.setItem(
                    'jira-discovery-feedback-v1',
                    JSON.stringify(next)
                  );
                } catch {}
                setFeedbackText('');
                onNotify?.('Feedback saved');
              }}
              className="space-y-2.5"
            >
              <textarea
                rows={3}
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder="Share feedback on the roadmap, scoring, or views..."
                className="w-full px-2.5 py-2 border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFeedbackOpen(false)}
                  className="px-3 py-1.5 text-slate-600"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 font-semibold bg-blue-700 text-white rounded-md hover:bg-blue-800"
                >
                  Submit feedback
                </button>
              </div>
            </form>
            {feedbackItems.length > 0 && (
              <div className="border-t border-slate-100 pt-3 space-y-2 max-h-40 overflow-y-auto">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                  Recent Feedback ({feedbackItems.length})
                </div>
                {feedbackItems.map((fb) => (
                  <div
                    key={fb.id}
                    className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-700"
                  >
                    {fb.text}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
