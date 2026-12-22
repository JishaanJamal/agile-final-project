import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowRight,
  Check,
  Diamond,
  GitFork,
  Inbox,
  Lightbulb,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { DEFAULT_DISCOVERY_BETS } from '../data/defaultProject';
import {
  IdeaInsight,
  RoadmapHorizon,
  RoadmapIdea,
  RoadmapIdeaGoal,
} from '../types/agile';

export function computeImpactScore(idea: RoadmapIdea): number {
  const impact = Math.max(1, Math.min(5, idea.impact ?? 3));
  const effort = Math.max(1, Math.min(5, idea.effort ?? 3));
  const insights = Math.max(0, idea.insightsCount ?? 0);
  // Weighted formula inspired by Jira Product Discovery:
  // rewards high impact + customer evidence, divides by effort
  const raw = ((impact * impact * 4 + insights * 1.8) / Math.max(1, effort)) * 2.1;
  return Math.max(1, Math.round(raw));
}

function getScorePillClass(score: number): string {
  if (score >= 50) return 'bg-emerald-100 text-emerald-900 border-emerald-200';
  if (score >= 25) return 'bg-amber-100 text-amber-900 border-amber-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

const BET_ICON_COLOR: Record<string, string> = {
  'Increase adoption': 'text-blue-600',
  'Drive 100k users': 'text-sky-600',
  'Expand sales by 15%': 'text-emerald-600',
  'Compliance and security': 'text-indigo-600',
  'Improve CSAT by 20%': 'text-violet-600',
  'Competitor parity': 'text-amber-600',
};

const DotScale: React.FC<{
  value: number;
  max?: number;
  activeColor: string;
  label: string;
  onChange: (next: number) => void;
}> = ({ value, max = 5, activeColor, label, onChange }) => {
  return (
    <div
      className="inline-flex items-center gap-1"
      role="radiogroup"
      aria-label={label}
    >
      {Array.from({ length: max }).map((_, idx) => {
        const level = idx + 1;
        const filled = level <= value;
        return (
          <button
            key={level}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange(level);
            }}
            aria-label={`${label} ${level} of ${max}`}
            title={`Set ${label.toLowerCase()} to ${level}/${max}`}
            className="p-0.5 rounded-full hover:scale-125 transition-transform focus:outline-none"
          >
            <span
              className={`block w-2.5 h-2.5 rounded-full transition-colors ${
                filled ? activeColor : 'bg-slate-200 hover:bg-slate-300'
              }`}
            />
          </button>
        );
      })}
    </div>
  );
};

interface AllIdeasTableProps {
  ideas: RoadmapIdea[];
  authorName: string;
  onAddIdea: (idea: Omit<RoadmapIdea, 'id'>) => void;
  onUpdateIdea: (
    ideaId: string,
    updates: Partial<Omit<RoadmapIdea, 'id'>>
  ) => void;
  onDeleteIdea: (ideaId: string) => void;
  onEditIdea: (idea: RoadmapIdea) => void;
}

export const AllIdeasTableView: React.FC<AllIdeasTableProps> = ({
  ideas,
  authorName,
  onAddIdea,
  onUpdateIdea,
  onDeleteIdea,
  onEditIdea,
}) => {
  const [search, setSearch] = useState('');
  const [groupBy, setGroupBy] = useState<'none' | 'bet' | 'horizon'>('none');
  const [betFilter, setBetFilter] = useState<string>('all');
  const [horizonFilter, setHorizonFilter] = useState<RoadmapHorizon | 'all'>(
    'all'
  );
  const [sortBy, setSortBy] = useState<
    'score' | 'impact' | 'effort' | 'insights' | 'title'
  >('score');
  const [fieldsOpen, setFieldsOpen] = useState(false);
  const [showBet, setShowBet] = useState(true);
  const [showImpact, setShowImpact] = useState(true);
  const [showEffort, setShowEffort] = useState(true);
  const [showInsights, setShowInsights] = useState(true);
  const [showScore, setShowScore] = useState(true);
  const [showHorizon, setShowHorizon] = useState(false);

  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newBet, setNewBet] = useState<string>(DEFAULT_DISCOVERY_BETS[0]);
  const [newImpact, setNewImpact] = useState(4);
  const [newEffort, setNewEffort] = useState(2);

  const [insightsIdeaId, setInsightsIdeaId] = useState<string | null>(null);
  const [newInsightText, setNewInsightText] = useState('');

  const triagedIdeas = useMemo(
    () => ideas.filter((i) => i.triaged !== false && !i.archived),
    [ideas]
  );

  const availableBets = useMemo(() => {
    const set = new Set<string>(DEFAULT_DISCOVERY_BETS);
    ideas.forEach((i) => {
      if (i.bet) set.add(i.bet);
    });
    return Array.from(set);
  }, [ideas]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return triagedIdeas
      .filter((i) => {
        if (betFilter !== 'all' && (i.bet ?? '') !== betFilter) return false;
        if (horizonFilter !== 'all' && i.horizon !== horizonFilter) return false;
        if (q && !i.title.toLowerCase().includes(q) && !(i.bet ?? '').toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'title') return a.title.localeCompare(b.title);
        if (sortBy === 'impact') return (b.impact ?? 3) - (a.impact ?? 3);
        if (sortBy === 'effort') return (a.effort ?? 3) - (b.effort ?? 3);
        if (sortBy === 'insights')
          return (b.insightsCount ?? 0) - (a.insightsCount ?? 0);
        return computeImpactScore(b) - computeImpactScore(a);
      });
  }, [triagedIdeas, search, betFilter, horizonFilter, sortBy]);

  const groups = useMemo(() => {
    if (groupBy === 'none') {
      return [{ key: 'all', label: '', items: filtered }];
    }
    if (groupBy === 'horizon') {
      const order: { id: RoadmapHorizon; label: string }[] = [
        { id: 'now', label: 'Now' },
        { id: 'next', label: 'Next' },
        { id: 'later', label: 'Later' },
        { id: 'no-value', label: 'No value' },
      ];
      return order
        .map((h) => ({
          key: h.id,
          label: h.label,
          items: filtered.filter((i) => i.horizon === h.id),
        }))
        .filter((g) => g.items.length > 0);
    }
    const map = new Map<string, RoadmapIdea[]>();
    filtered.forEach((idea) => {
      const key = idea.bet || 'Unassigned';
      map.set(key, [...(map.get(key) ?? []), idea]);
    });
    return Array.from(map.entries()).map(([key, items]) => ({
      key,
      label: key,
      items,
    }));
  }, [filtered, groupBy]);

  const activeFilterCount =
    (betFilter !== 'all' ? 1 : 0) + (horizonFilter !== 'all' ? 1 : 0);
  const visibleFieldCount =
    1 +
    (showBet ? 1 : 0) +
    (showImpact ? 1 : 0) +
    (showEffort ? 1 : 0) +
    (showInsights ? 1 : 0) +
    (showScore ? 1 : 0) +
    (showHorizon ? 1 : 0);

  const selectedList = Object.keys(selectedIds).filter((id) => selectedIds[id]);
  const allVisibleSelected =
    filtered.length > 0 && filtered.every((i) => selectedIds[i.id]);

  const handleBulkHorizon = (horizon: RoadmapHorizon) => {
    selectedList.forEach((id) => {
      onUpdateIdea(id, { horizon });
    });
    setSelectedIds({});
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const score = computeImpactScore({
      id: 'tmp',
      title: newTitle.trim(),
      horizon: 'next',
      priorityScore: 50,
      goal: 'increase-csat',
      impact: newImpact,
      effort: newEffort,
      insightsCount: 0,
    });
    onAddIdea({
      title: newTitle.trim(),
      horizon: 'next',
      priorityScore: Math.min(100, score),
      goal: 'increase-csat',
      bet: newBet,
      impact: newImpact,
      effort: newEffort,
      insightsCount: 0,
      triaged: true,
    });
    setNewTitle('');
    setCreateOpen(false);
  };

  const insightsIdea = insightsIdeaId
    ? ideas.find((i) => i.id === insightsIdeaId) ?? null
    : null;

  const handleAddInsight = (e: React.FormEvent) => {
    e.preventDefault();
    if (!insightsIdea || !newInsightText.trim()) return;
    const note: IdeaInsight = {
      id: `ins-${Date.now()}`,
      text: newInsightText.trim(),
      author: authorName,
      createdAt: new Date().toISOString(),
    };
    const nextNotes = [...(insightsIdea.insightNotes ?? []), note];
    onUpdateIdea(insightsIdea.id, {
      insightNotes: nextNotes,
      insightsCount: (insightsIdea.insightsCount ?? 0) + 1,
    });
    setNewInsightText('');
  };

  return (
    <div className="space-y-3.5">
      {/* Toolbar mirroring Jira Product Discovery */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCreateOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Create
          </button>

          <select
            value={groupBy}
            onChange={(e) =>
              setGroupBy(e.target.value as 'none' | 'bet' | 'horizon')
            }
            aria-label="Group ideas"
            className="px-2.5 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200/70 rounded-md text-slate-700 border border-transparent focus:outline-none focus:border-blue-600"
          >
            <option value="none">Group by: None</option>
            <option value="bet">Group by: Bet</option>
            <option value="horizon">Group by: Horizon</option>
          </select>

          <div className="inline-flex items-center gap-1 bg-slate-100 rounded-md px-2 py-1 text-xs">
            <span className="font-medium text-slate-600">Filter</span>
            {activeFilterCount > 0 && (
              <span className="px-1.5 py-0.2 rounded bg-blue-700 text-white font-mono text-[10px]">
                {activeFilterCount}
              </span>
            )}
            <select
              value={betFilter}
              onChange={(e) => setBetFilter(e.target.value)}
              aria-label="Filter by strategic bet"
              className="bg-transparent text-slate-800 font-medium focus:outline-none pl-1"
            >
              <option value="all">All bets</option>
              {availableBets.map((bet) => (
                <option key={bet} value={bet}>
                  {bet}
                </option>
              ))}
            </select>
            <select
              value={horizonFilter}
              onChange={(e) =>
                setHorizonFilter(e.target.value as RoadmapHorizon | 'all')
              }
              aria-label="Filter by horizon"
              className="bg-transparent text-slate-800 font-medium focus:outline-none border-l border-slate-300 pl-1.5"
            >
              <option value="all">All horizons</option>
              <option value="now">Now</option>
              <option value="next">Next</option>
              <option value="later">Later</option>
              <option value="no-value">No value</option>
            </select>
          </div>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(
                e.target.value as
                  | 'score'
                  | 'impact'
                  | 'effort'
                  | 'insights'
                  | 'title'
              )
            }
            aria-label="Sort ideas"
            className="px-2.5 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200/70 rounded-md text-slate-700 border border-transparent focus:outline-none focus:border-blue-600"
          >
            <option value="score">Sort: Impact Score</option>
            <option value="impact">Sort: Impact</option>
            <option value="effort">Sort: Lowest Effort</option>
            <option value="insights">Sort: Insights</option>
            <option value="title">Sort: Summary</option>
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
                {[
                  { label: 'Bets', checked: showBet, set: setShowBet },
                  { label: 'Impact', checked: showImpact, set: setShowImpact },
                  { label: 'Effort', checked: showEffort, set: setShowEffort },
                  {
                    label: 'Insights',
                    checked: showInsights,
                    set: setShowInsights,
                  },
                  {
                    label: 'Impact Score',
                    checked: showScore,
                    set: setShowScore,
                  },
                  {
                    label: 'Horizon',
                    checked: showHorizon,
                    set: setShowHorizon,
                  },
                ].map((f) => (
                  <label
                    key={f.label}
                    className="flex items-center justify-between cursor-pointer"
                  >
                    <span>{f.label}</span>
                    <input
                      type="checkbox"
                      checked={f.checked}
                      onChange={(e) => f.set(e.target.checked)}
                      className="accent-blue-700"
                    />
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search"
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Inline Create Idea Form */}
      {createOpen && (
        <form
          onSubmit={handleCreate}
          className="rounded-lg border border-blue-200 bg-blue-50/40 p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-5">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Idea Summary
            </label>
            <input
              type="text"
              required
              autoFocus
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Automated release notes generator"
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Strategic Bet
            </label>
            <select
              value={newBet}
              onChange={(e) => setNewBet(e.target.value)}
              className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
            >
              {availableBets.map((bet) => (
                <option key={bet} value={bet}>
                  {bet}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-1">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Impact
            </label>
            <input
              type="number"
              min={1}
              max={5}
              value={newImpact}
              onChange={(e) =>
                setNewImpact(Math.max(1, Math.min(5, Number(e.target.value) || 3)))
              }
              className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
            />
          </div>
          <div className="md:col-span-1">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Effort
            </label>
            <input
              type="number"
              min={1}
              max={5}
              value={newEffort}
              onChange={(e) =>
                setNewEffort(Math.max(1, Math.min(5, Number(e.target.value) || 3)))
              }
              className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
            />
          </div>
          <div className="md:col-span-2 flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
            >
              Add idea
            </button>
          </div>
        </form>
      )}

      {/* Bulk action bar */}
      {selectedList.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-md bg-slate-900 text-white text-xs">
          <span>
            <strong>{selectedList.length}</strong> selected
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-400">Move to horizon:</span>
            {(['now', 'next', 'later', 'no-value'] as RoadmapHorizon[]).map(
              (h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => handleBulkHorizon(h)}
                  className="px-2 py-0.5 rounded bg-slate-700 hover:bg-blue-600 capitalize transition-colors"
                >
                  {h.replace('-', ' ')}
                </button>
              )
            )}
            <button
              type="button"
              onClick={() => setSelectedIds({})}
              className="ml-2 text-slate-300 hover:text-white underline"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Spreadsheet Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="w-10 px-3 py-2.5 text-center border-r border-slate-100">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    aria-label="Select all ideas"
                    onChange={(e) => {
                      const next: Record<string, boolean> = {};
                      if (e.target.checked) {
                        filtered.forEach((i) => {
                          next[i.id] = true;
                        });
                      }
                      setSelectedIds(next);
                    }}
                    className="accent-blue-700"
                  />
                </th>
                <th className="px-3.5 py-2.5 border-r border-slate-100">
                  <span className="font-mono text-[10.5px] text-slate-400 mr-1">
                    Tt
                  </span>
                  Summary
                </th>
                {showBet && (
                  <th className="px-3.5 py-2.5 w-52 border-r border-slate-100">
                    Bets
                  </th>
                )}
                {showImpact && (
                  <th className="px-3.5 py-2.5 w-32 border-r border-slate-100">
                    Impact
                  </th>
                )}
                {showEffort && (
                  <th className="px-3.5 py-2.5 w-32 border-r border-slate-100">
                    Effort
                  </th>
                )}
                {showInsights && (
                  <th className="px-3.5 py-2.5 w-24 border-r border-slate-100">
                    Insights
                  </th>
                )}
                {showScore && (
                  <th className="px-3.5 py-2.5 w-28 border-r border-slate-100">
                    <span className="font-mono italic text-[11px] text-slate-400 mr-1">
                      fx
                    </span>
                    Impact Score
                  </th>
                )}
                {showHorizon && (
                  <th className="px-3.5 py-2.5 w-28 border-r border-slate-100">
                    Horizon
                  </th>
                )}
                <th className="w-10 px-2 py-2.5" aria-label="Actions" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[12.5px]">
              {groups.map((grp) => (
                <React.Fragment key={grp.key}>
                  {groupBy !== 'none' && (
                    <tr className="bg-slate-50/70">
                      <td
                        colSpan={9}
                        className="px-4 py-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 border-b border-slate-200/60"
                      >
                        {grp.label} ({grp.items.length})
                      </td>
                    </tr>
                  )}
                  {grp.items.map((idea) => {
                    const score = computeImpactScore(idea);
                    const impact = idea.impact ?? 3;
                    const effort = idea.effort ?? 3;
                    const insights = idea.insightsCount ?? 0;
                    const betColor =
                      BET_ICON_COLOR[idea.bet ?? ''] ?? 'text-slate-500';
                    return (
                      <tr
                        key={idea.id}
                        className={`hover:bg-blue-50/35 transition-colors ${
                          selectedIds[idea.id] ? 'bg-blue-50/50' : ''
                        }`}
                      >
                        <td className="px-3 py-2.5 text-center border-r border-slate-100">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedIds[idea.id])}
                            aria-label={`Select ${idea.title}`}
                            onChange={(e) =>
                              setSelectedIds((prev) => ({
                                ...prev,
                                [idea.id]: e.target.checked,
                              }))
                            }
                            className="accent-blue-700"
                          />
                        </td>
                        <td className="px-3.5 py-2.5 border-r border-slate-100">
                          <button
                            type="button"
                            onClick={() => onEditIdea(idea)}
                            className="text-left font-medium text-slate-900 hover:text-blue-700 transition-colors"
                          >
                            {idea.title}
                          </button>
                        </td>
                        {showBet && (
                          <td className="px-3.5 py-2.5 border-r border-slate-100">
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-slate-200 bg-white text-[11.5px] font-medium text-slate-700 whitespace-nowrap">
                              <Diamond className={`w-3 h-3 ${betColor}`} />
                              {idea.bet ?? 'Unassigned'}
                            </span>
                          </td>
                        )}
                        {showImpact && (
                          <td className="px-3.5 py-2.5 border-r border-slate-100">
                            <DotScale
                              value={impact}
                              activeColor="bg-blue-600"
                              label="Impact"
                              onChange={(next) =>
                                onUpdateIdea(idea.id, {
                                  impact: next,
                                  priorityScore: Math.min(
                                    100,
                                    computeImpactScore({ ...idea, impact: next })
                                  ),
                                })
                              }
                            />
                          </td>
                        )}
                        {showEffort && (
                          <td className="px-3.5 py-2.5 border-r border-slate-100">
                            <DotScale
                              value={effort}
                              activeColor="bg-rose-500"
                              label="Effort"
                              onChange={(next) =>
                                onUpdateIdea(idea.id, {
                                  effort: next,
                                  priorityScore: Math.min(
                                    100,
                                    computeImpactScore({ ...idea, effort: next })
                                  ),
                                })
                              }
                            />
                          </td>
                        )}
                        {showInsights && (
                          <td className="px-3.5 py-2.5 border-r border-slate-100">
                            <button
                              type="button"
                              onClick={() => setInsightsIdeaId(idea.id)}
                              className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-700 hover:text-blue-700"
                              title="View or add customer insights"
                            >
                              <TrendingUp className="w-3.5 h-3.5 text-slate-400" />
                              <span className="tabular-nums">
                                {insights > 0 ? insights : ''}
                              </span>
                            </button>
                          </td>
                        )}
                        {showScore && (
                          <td className="px-3.5 py-2.5 border-r border-slate-100">
                            <span
                              className={`inline-flex items-center justify-center min-w-[34px] px-2 py-0.5 rounded border font-mono text-xs font-bold tabular-nums ${getScorePillClass(
                                score
                              )}`}
                            >
                              {score}
                            </span>
                          </td>
                        )}
                        {showHorizon && (
                          <td className="px-3.5 py-2.5 border-r border-slate-100">
                            <select
                              value={idea.horizon}
                              onChange={(e) =>
                                onUpdateIdea(idea.id, {
                                  horizon: e.target.value as RoadmapHorizon,
                                })
                              }
                              className="text-xs bg-transparent border border-slate-200 rounded px-1.5 py-0.5 capitalize"
                            >
                              <option value="now">Now</option>
                              <option value="next">Next</option>
                              <option value="later">Later</option>
                              <option value="no-value">No value</option>
                            </select>
                          </td>
                        )}
                        <td className="px-2 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => onDeleteIdea(idea.id)}
                            aria-label={`Delete ${idea.title}`}
                            className="p-1 text-slate-300 hover:text-rose-600 rounded transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </React.Fragment>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-10 text-center text-xs text-slate-500"
                  >
                    No triaged ideas match your current search or filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Insights Modal */}
      {insightsIdea && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setInsightsIdeaId(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-blue-700" />
                  Customer Insights
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {insightsIdea.title} · {insightsIdea.insightsCount ?? 0} total
                  evidence links
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInsightsIdeaId(null)}
                className="p-1 rounded text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-56 overflow-y-auto space-y-2">
              {(insightsIdea.insightNotes ?? []).length === 0 ? (
                <p className="text-xs text-slate-500 italic py-3">
                  No written insight snippets yet — add one below to increment the
                  idea’s impact score.
                </p>
              ) : (
                (insightsIdea.insightNotes ?? []).map((note) => (
                  <div
                    key={note.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs space-y-1"
                  >
                    <p className="text-slate-800">{note.text}</p>
                    <div className="text-[10.5px] text-slate-500">
                      {note.author} ·{' '}
                      {new Date(note.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAddInsight} className="space-y-2">
              <textarea
                rows={2}
                value={newInsightText}
                onChange={(e) => setNewInsightText(e.target.value)}
                placeholder="Paste customer feedback, ticket signal, or research note..."
                className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setInsightsIdeaId(null)}
                  className="px-3 py-1.5 text-xs text-slate-600"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800"
                >
                  Add Insight
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

interface IdeaIntakeProps {
  ideas: RoadmapIdea[];
  onAddIdea: (idea: Omit<RoadmapIdea, 'id'>) => void;
  onUpdateIdea: (
    ideaId: string,
    updates: Partial<Omit<RoadmapIdea, 'id'>>
  ) => void;
  onDeleteIdea: (ideaId: string) => void;
}

export const IdeaIntakeView: React.FC<IdeaIntakeProps> = ({
  ideas,
  onAddIdea,
  onUpdateIdea,
  onDeleteIdea,
}) => {
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [bet, setBet] = useState<string>(DEFAULT_DISCOVERY_BETS[0]);
  const [goal, setGoal] = useState<RoadmapIdeaGoal>('increase-csat');

  const intakeIdeas = useMemo(
    () => ideas.filter((i) => i.triaged === false && !i.archived),
    [ideas]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddIdea({
      title: title.trim(),
      notes: notes.trim() || undefined,
      horizon: 'no-value',
      priorityScore: 20,
      goal,
      bet,
      impact: 3,
      effort: 2,
      insightsCount: 1,
      triaged: false,
    });
    setTitle('');
    setNotes('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Intake submission form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-50/60 p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Inbox className="w-4 h-4 text-blue-700" />
          <h2 className="text-sm font-semibold text-slate-900">
            Submit New Idea
          </h2>
        </div>
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Idea summary
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What problem should we solve next?"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Strategic bet
              </label>
              <select
                value={bet}
                onChange={(e) => setBet(e.target.value)}
                className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-md"
              >
                {DEFAULT_DISCOVERY_BETS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Goal
              </label>
              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value as RoadmapIdeaGoal)}
                className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-md"
              >
                <option value="increase-csat">Increase CSAT</option>
                <option value="differentiate">Differentiate</option>
                <option value="improve-conversion">Improve conversion</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Context / evidence
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Link customer quotes, support requests, or business impact..."
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>
        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Capture into Intake Queue
        </button>
      </form>

      {/* Untriaged queue */}
      <div className="lg:col-span-7 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Waiting for Triage ({intakeIdeas.length})
          </h2>
          <span className="text-xs text-slate-500">
            Review and promote ideas to All ideas (triaged)
          </span>
        </div>

        {intakeIdeas.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
            Intake queue is clear — every captured idea has been triaged.
          </div>
        ) : (
          <div className="space-y-2.5">
            {intakeIdeas.map((idea) => (
              <div
                key={idea.id}
                className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-start justify-between gap-3"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      {idea.title}
                    </h3>
                  </div>
                  {idea.notes && (
                    <p className="text-xs text-slate-600 leading-relaxed pl-6">
                      {idea.notes}
                    </p>
                  )}
                  <div className="pl-6 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-700 font-medium">
                      {idea.bet ?? 'Unassigned'}
                    </span>
                    <span className="font-mono text-slate-500">
                      Impact {idea.impact ?? 3}/5 · Effort {idea.effort ?? 2}/5
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateIdea(idea.id, { triaged: true, horizon: 'later' })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Triage
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteIdea(idea.id)}
                    aria-label={`Delete ${idea.title}`}
                    className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const OpportunitySolutionTreeView: React.FC<{
  ideas: RoadmapIdea[];
  onEditIdea: (idea: RoadmapIdea) => void;
}> = ({ ideas, onEditIdea }) => {
  const triaged = useMemo(
    () => ideas.filter((i) => i.triaged !== false && !i.archived),
    [ideas]
  );

  const branches = useMemo(() => {
    const map = new Map<string, RoadmapIdea[]>();
    triaged.forEach((idea) => {
      const key = idea.bet || 'Other';
      map.set(key, [...(map.get(key) ?? []), idea]);
    });
    return Array.from(map.entries());
  }, [triaged]);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-6 overflow-x-auto">
      <div className="min-w-[820px] flex flex-col items-center space-y-6">
        {/* Desired Outcome root node */}
        <div className="px-5 py-3 rounded-lg bg-blue-700 text-white shadow-sm text-center max-w-md">
          <div className="flex items-center justify-center gap-1.5 text-[10.5px] uppercase tracking-wider text-blue-200 font-semibold">
            <GitFork className="w-3.5 h-3.5" />
            Desired Outcome
          </div>
          <div className="mt-1 text-sm font-bold">
            Deliver a reliable, fast, customer-loved Agile workspace
          </div>
        </div>

        {/* Connector line */}
        <div className="w-px h-5 bg-slate-300 -my-4" />

        {/* Strategic Bet branches -> Solution Ideas */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 w-full">
          {branches.map(([bet, list]) => (
            <div
              key={bet}
              className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <Diamond
                    className={`w-3.5 h-3.5 ${BET_ICON_COLOR[bet] ?? 'text-slate-500'}`}
                  />
                  {bet}
                </div>
                <span className="font-mono text-[10.5px] text-slate-500">
                  {list.length} solutions
                </span>
              </div>

              <div className="space-y-2">
                {list
                  .sort((a, b) => computeImpactScore(b) - computeImpactScore(a))
                  .map((idea) => {
                    const score = computeImpactScore(idea);
                    return (
                      <button
                        key={idea.id}
                        type="button"
                        onClick={() => onEditIdea(idea)}
                        className="w-full text-left rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 p-2.5 transition-colors flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-slate-900 leading-snug">
                            {idea.title}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-[10.5px] text-slate-500 capitalize">
                            <ArrowRight className="w-3 h-3 text-slate-400" />
                            <span>{idea.horizon.replace('-', ' ')}</span>
                            <span>·</span>
                            <span>I:{idea.impact ?? 3} / E:{idea.effort ?? 3}</span>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 px-1.5 py-0.5 rounded border font-mono text-[10.5px] font-bold ${getScorePillClass(
                            score
                          )}`}
                        >
                          {score}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const EffortImpactMatrixView: React.FC<{
  ideas: RoadmapIdea[];
  onEditIdea: (idea: RoadmapIdea) => void;
}> = ({ ideas, onEditIdea }) => {
  const triaged = useMemo(
    () => ideas.filter((i) => i.triaged !== false && !i.archived),
    [ideas]
  );

  // Jitter overlapping points deterministically
  const positioned = useMemo(() => {
    const counts = new Map<string, number>();
    return triaged.map((idea) => {
      const impact = Math.max(1, Math.min(5, idea.impact ?? 3));
      const effort = Math.max(1, Math.min(5, idea.effort ?? 3));
      const key = `${effort}-${impact}`;
      const seen = counts.get(key) ?? 0;
      counts.set(key, seen + 1);
      const offsetX = ((seen % 3) - 1) * 3.5;
      const offsetY = (Math.floor(seen / 3) - 0.5) * 4;
      const xPct = ((effort - 0.5) / 5) * 100 + offsetX;
      const yPct = 100 - ((impact - 0.5) / 5) * 100 + offsetY;
      return {
        idea,
        xPct: Math.max(5, Math.min(95, xPct)),
        yPct: Math.max(7, Math.min(93, yPct)),
        score: computeImpactScore(idea),
      };
    });
  }, [triaged]);

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">
        Plots all triaged ideas by Effort (horizontal) vs. Impact (vertical).
        Click any bubble to edit its horizon or scoring.
      </p>

      <div className="relative rounded-xl border border-slate-200 bg-white overflow-hidden h-[460px]">
        {/* 2x2 Quadrant Grid */}
        <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 pointer-events-none">
          <div className="bg-emerald-50/45 border-r border-b border-dashed border-slate-300 p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
              Quick Wins (High Impact · Low Effort)
            </span>
          </div>
          <div className="bg-blue-50/45 border-b border-dashed border-slate-300 p-4 text-right">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-800">
              Big Bets (High Impact · High Effort)
            </span>
          </div>
          <div className="bg-slate-50/50 border-r border-dashed border-slate-300 p-4 flex items-end">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Fill-ins (Low Impact · Low Effort)
            </span>
          </div>
          <div className="bg-rose-50/35 p-4 flex items-end justify-end">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
              Reconsider (Low Impact · High Effort)
            </span>
          </div>
        </div>

        {/* Axis labels */}
        <div className="absolute left-3 top-1/2 -translate-y-1/2 -rotate-90 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 pointer-events-none">
          Impact (1 → 5)
        </div>
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 pointer-events-none">
          Effort (1 → 5)
        </div>

        {/* Idea bubbles */}
        {positioned.map(({ idea, xPct, yPct, score }) => (
          <button
            key={idea.id}
            type="button"
            onClick={() => onEditIdea(idea)}
            style={{ left: `${xPct}%`, top: `${yPct}%` }}
            title={`${idea.title} — Impact ${idea.impact ?? 3}/5, Effort ${idea.effort ?? 3}/5, Score ${score}`}
            className={`absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded-full border shadow-sm text-[11px] font-semibold max-w-[165px] truncate hover:scale-105 hover:z-20 transition-all ${getScorePillClass(
              score
            )}`}
          >
            {idea.title}
          </button>
        ))}
      </div>
    </div>
  );
};

/* ---------- Impact Assessment (RICE / Weighted Scoring) ---------- */
export const ImpactAssessmentView: React.FC<{
  ideas: RoadmapIdea[];
  onUpdateIdea: (
    ideaId: string,
    updates: Partial<Omit<RoadmapIdea, 'id'>>
  ) => void;
  onEditIdea: (idea: RoadmapIdea) => void;
}> = ({ ideas, onUpdateIdea, onEditIdea }) => {
  const activeIdeas = useMemo(
    () => ideas.filter((i) => !i.archived),
    [ideas]
  );

  const computeWeighted = (idea: RoadmapIdea) => {
    const reach = idea.reach ?? 3;
    const impact = idea.impact ?? 3;
    const confidence = idea.confidence ?? 3;
    const effort = Math.max(1, idea.effort ?? 3);
    return Math.round(((reach * impact * confidence) / effort) * 2.5);
  };

  const sorted = useMemo(
    () => [...activeIdeas].sort((a, b) => computeWeighted(b) - computeWeighted(a)),
    [activeIdeas]
  );

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">
        Score every idea across Reach, Impact, Confidence, and Effort. Adjust any
        dot scale to recalculate the weighted score live and archive low-value
        proposals.
      </p>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px] text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="px-4 py-3">Idea</th>
                <th className="px-3 py-3 w-32">Reach</th>
                <th className="px-3 py-3 w-32">Impact</th>
                <th className="px-3 py-3 w-32">Confidence</th>
                <th className="px-3 py-3 w-32">Effort</th>
                <th className="px-3 py-3 w-28">
                  <span className="font-mono italic text-slate-400 mr-1">fx</span>
                  Score
                </th>
                <th className="px-3 py-3 w-24 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sorted.map((idea) => {
                const score = computeWeighted(idea);
                return (
                  <tr key={idea.id} className="hover:bg-blue-50/35">
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => onEditIdea(idea)}
                        className="font-medium text-slate-900 hover:text-blue-700 text-left"
                      >
                        {idea.title}
                      </button>
                    </td>
                    <td className="px-3 py-2.5">
                      <DotScale
                        value={idea.reach ?? 3}
                        activeColor="bg-sky-500"
                        label="Reach"
                        onChange={(v) => onUpdateIdea(idea.id, { reach: v })}
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <DotScale
                        value={idea.impact ?? 3}
                        activeColor="bg-blue-600"
                        label="Impact"
                        onChange={(v) => onUpdateIdea(idea.id, { impact: v })}
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <DotScale
                        value={idea.confidence ?? 3}
                        activeColor="bg-emerald-600"
                        label="Confidence"
                        onChange={(v) =>
                          onUpdateIdea(idea.id, { confidence: v })
                        }
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <DotScale
                        value={idea.effort ?? 3}
                        activeColor="bg-rose-500"
                        label="Effort"
                        onChange={(v) => onUpdateIdea(idea.id, { effort: v })}
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded border font-mono font-bold tabular-nums ${getScorePillClass(
                          score
                        )}`}
                      >
                        {score}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onUpdateIdea(idea.id, { archived: true })}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-slate-600 hover:text-amber-800 hover:bg-amber-50"
                        title="Archive idea"
                      >
                        <Archive className="w-3 h-3" />
                        Archive
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ---------- Archive View ---------- */
export const ArchiveIdeasView: React.FC<{
  ideas: RoadmapIdea[];
  onRestoreIdea: (ideaId: string) => void;
  onDeleteIdea: (ideaId: string) => void;
}> = ({ ideas, onRestoreIdea, onDeleteIdea }) => {
  const archivedIdeas = useMemo(
    () => ideas.filter((i) => i.archived),
    [ideas]
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500">
          Archived discovery ideas are hidden from the active Roadmap and
          triaged tables. Restore anytime or remove permanently.
        </p>
      </div>

      {archivedIdeas.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/40 p-10 text-center text-xs text-slate-500">
          No archived ideas yet. Use <strong>Archive</strong> from Impact
          assessment or the edit modal to declutter your active views.
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
          {archivedIdeas.map((idea) => (
            <div
              key={idea.id}
              className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="font-semibold text-slate-800">{idea.title}</div>
                <div className="text-[11px] text-slate-500">
                  {idea.bet ?? 'Unassigned'} · Horizon:{' '}
                  <span className="capitalize">
                    {idea.horizon.replace('-', ' ')}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onRestoreIdea(idea.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-50 text-blue-800 hover:bg-blue-100 font-medium"
                >
                  <RotateCcw className="w-3 h-3" />
                  Restore
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteIdea(idea.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-rose-600 hover:bg-rose-50 font-medium"
                >
                  <Trash2 className="w-3 h-3" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

