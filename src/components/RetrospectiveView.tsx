import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Maximize2,
  Minimize2,
  OctagonX,
  Pencil,
  Play,
  Plus,
  Repeat2,
  Search,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { DEFAULT_RETRO_ITEMS } from '../data/defaultProject';
import { ProjectState, RetroCategory, RetroItem } from '../types/agile';

interface RetrospectiveViewProps {
  project: ProjectState;
  onAddRetroItem: (
    category: RetroCategory,
    text: string,
    actionOwner?: string
  ) => void;
  onUpdateRetroItem: (
    itemId: string,
    updates: Partial<Omit<RetroItem, 'id' | 'createdAt'>>
  ) => void;
  onDeleteRetroItem: (itemId: string) => void;
  onVoteRetroItem: (itemId: string) => void;
  onMoveRetroItem: (itemId: string, category: RetroCategory) => void;
  onNotify: (message: string) => void;
  screenshotMode: boolean;
  onToggleScreenshotMode: () => void;
}

const RETRO_COLUMNS: {
  id: RetroCategory;
  title: string;
  subtitle: string;
  placeholder: string;
  accentTop: string;
  iconBg: string;
  iconColor: string;
  countColor: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'start',
    title: 'Start',
    subtitle: 'New practices, experiments, or checks to introduce next sprint',
    placeholder: 'What should the team start doing?',
    accentTop: 'border-t-emerald-600',
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-700',
    countColor: 'text-emerald-700',
    icon: Play,
  },
  {
    id: 'stop',
    title: 'Stop',
    subtitle: 'Friction, bottlenecks, or habits slowing down delivery',
    placeholder: 'What should the team stop doing?',
    accentTop: 'border-t-rose-600',
    iconBg: 'bg-rose-50',
    iconColor: 'text-rose-700',
    countColor: 'text-rose-700',
    icon: OctagonX,
  },
  {
    id: 'continue',
    title: 'Continue',
    subtitle: 'Effective workflows and strengths worth keeping consistent',
    placeholder: 'What worked well and should continue?',
    accentTop: 'border-t-blue-700',
    iconBg: 'bg-blue-50',
    iconColor: 'text-blue-700',
    countColor: 'text-blue-700',
    icon: Repeat2,
  },
];

type StatusFilter = 'all' | 'open' | 'resolved';
type SortOrder = 'votes' | 'newest';

export const RetrospectiveView: React.FC<RetrospectiveViewProps> = ({
  project,
  onAddRetroItem,
  onUpdateRetroItem,
  onDeleteRetroItem,
  onVoteRetroItem,
  onMoveRetroItem,
  onNotify,
  screenshotMode,
  onToggleScreenshotMode,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('votes');

  const [addingColumn, setAddingColumn] = useState<RetroCategory | null>(null);
  const [draftText, setDraftText] = useState('');
  const [draftOwner, setDraftOwner] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editOwner, setEditOwner] = useState('');

  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<RetroCategory | null>(
    null
  );
  const [copiedSummary, setCopiedSummary] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const items = project.retrospectiveItems ?? DEFAULT_RETRO_ITEMS;

  const counts = useMemo(() => {
    const start = items.filter((i) => i.category === 'start').length;
    const stop = items.filter((i) => i.category === 'stop').length;
    const continueCount = items.filter((i) => i.category === 'continue').length;
    const resolved = items.filter((i) => i.resolved).length;
    return {
      total: items.length,
      start,
      stop,
      continueCount,
      resolved,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items
      .filter((item) => {
        if (statusFilter === 'open' && item.resolved) return false;
        if (statusFilter === 'resolved' && !item.resolved) return false;
        if (!q) return true;
        return (
          item.text.toLowerCase().includes(q) ||
          item.author.toLowerCase().includes(q) ||
          (item.actionOwner ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortOrder === 'votes') {
          if (b.votes !== a.votes) return b.votes - a.votes;
        }
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      });
  }, [items, searchQuery, statusFilter, sortOrder]);

  const handleOpenComposer = (category: RetroCategory) => {
    setAddingColumn(category);
    setDraftText('');
    setDraftOwner('');
  };

  const handleSubmitNew = (category: RetroCategory) => {
    const trimmed = draftText.trim();
    if (!trimmed) return;
    onAddRetroItem(category, trimmed, draftOwner.trim() || undefined);
    setDraftText('');
    setDraftOwner('');
    setAddingColumn(null);
  };

  const handleStartEdit = (item: RetroItem) => {
    setEditingId(item.id);
    setEditText(item.text);
    setEditOwner(item.actionOwner ?? '');
  };

  const handleSaveEdit = (itemId: string) => {
    const trimmed = editText.trim();
    if (!trimmed) return;
    onUpdateRetroItem(itemId, {
      text: trimmed,
      actionOwner: editOwner.trim() || undefined,
    });
    setEditingId(null);
  };

  const handleCopyMarkdown = async () => {
    const sections = RETRO_COLUMNS.map((col) => {
      const colItems = items
        .filter((i) => i.category === col.id)
        .sort((a, b) => b.votes - a.votes);
      const lines =
        colItems.length > 0
          ? colItems.map((i) => {
              const owner = i.actionOwner ? ` (Owner: @${i.actionOwner})` : '';
              const status = i.resolved ? '[x]' : '[ ]';
              return `- ${status} ${i.text}${owner} — ${i.votes} votes`;
            })
          : ['- _No notes recorded_'];
      return `## ${col.title}\n${lines.join('\n')}`;
    });

    const markdown = `# ${project.sprint.title} — Sprint Retrospective\n\n${sections.join('\n\n')}`;
    try {
      await navigator.clipboard.writeText(markdown);
      setCopiedSummary(true);
      onNotify('Copied retrospective summary as Markdown');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedSummary(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      onNotify('Clipboard unavailable in this browser context');
    }
  };

  const hasActiveFilters =
    searchQuery.trim().length > 0 || statusFilter !== 'all';

  return (
    <div className="h-full overflow-y-auto bg-slate-50/70">
      <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              {project.sprint.title} — Sprint Retrospective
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
              <span>Start, Stop, Continue Review</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!screenshotMode && (
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap"
              >
                {copiedSummary ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copied Summary
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    Copy Markdown
                  </>
                )}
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

        {/* Summary Metric Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          <div className="p-4">
            <p className="text-xs text-slate-500">Total Feedback Notes</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {counts.total}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
              {counts.resolved} resolved · {counts.total - counts.resolved} open
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">Start</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
              {counts.start}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Actions to introduce
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">Stop</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-rose-700 tabular-nums">
              {counts.stop}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Blockers &amp; friction to drop
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">Continue</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-blue-700 tabular-nums">
              {counts.continueCount}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Strengths to maintain
            </p>
          </div>
        </div>

        {/* Filter & Sort Controls */}
        {!screenshotMode && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-4 py-3">
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter notes, author, or owner..."
                  aria-label="Filter retrospective notes"
                  className="w-full pl-8 pr-8 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-blue-600"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div
                className="inline-flex items-center bg-slate-100 p-0.5 rounded-md text-xs"
                role="group"
                aria-label="Filter retrospective status"
              >
                {(['all', 'open', 'resolved'] as StatusFilter[]).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setStatusFilter(opt)}
                    className={`px-2.5 py-1 rounded text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                      statusFilter === opt
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                  }}
                  className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
                >
                  Clear filters
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-600">
              <label htmlFor="retro-sort" className="whitespace-nowrap">
                Sort by:
              </label>
              <select
                id="retro-sort"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              >
                <option value="votes">Most Voted</option>
                <option value="newest">Newest First</option>
              </select>
            </div>
          </div>
        )}

        {/* Start / Stop / Continue Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          {RETRO_COLUMNS.map((col) => {
            const Icon = col.icon;
            const colItems = filteredItems.filter((i) => i.category === col.id);
            const isOver = dragOverColumn === col.id;

            return (
              <section
                key={col.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!isOver) setDragOverColumn(col.id);
                }}
                onDragLeave={() => {
                  if (dragOverColumn === col.id) setDragOverColumn(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const id =
                    e.dataTransfer.getData('text/plain') || draggedItemId;
                  if (id) onMoveRetroItem(id, col.id);
                  setDraggedItemId(null);
                  setDragOverColumn(null);
                }}
                className={`bg-white border border-slate-200 border-t-2 ${col.accentTop} rounded-lg flex flex-col min-h-[340px] transition-colors ${
                  isOver ? 'bg-slate-50 ring-2 ring-blue-500/30' : ''
                }`}
              >
                {/* Column Header */}
                <div className="px-4 py-3.5 border-b border-slate-200 flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-md ${col.iconBg} ${col.iconColor} flex items-center justify-center shrink-0 mt-0.5`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-semibold text-slate-900">
                          {col.title}
                        </h2>
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums ${col.countColor}`}
                        >
                          {colItems.length}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                        {col.subtitle}
                      </p>
                    </div>
                  </div>
                  {!screenshotMode && (
                    <button
                      type="button"
                      onClick={() => handleOpenComposer(col.id)}
                      aria-label={`Add ${col.title} note`}
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Items List */}
                <div className="p-3 space-y-2.5 flex-1">
                  {!screenshotMode && addingColumn === col.id && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSubmitNew(col.id);
                      }}
                      className="p-3 bg-slate-50 border border-slate-300 rounded-md space-y-2"
                    >
                      <textarea
                        rows={3}
                        value={draftText}
                        onChange={(e) => setDraftText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                            handleSubmitNew(col.id);
                          }
                        }}
                        placeholder={col.placeholder}
                        autoFocus
                        className="w-full px-2.5 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600 resize-none"
                      />
                      <input
                        type="text"
                        value={draftOwner}
                        onChange={(e) => setDraftOwner(e.target.value)}
                        placeholder={`Action owner (optional, e.g. ${project.githubUsername})`}
                        className="w-full px-2.5 py-1.5 text-xs text-slate-800 bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                      />
                      <div className="flex items-center justify-end gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => setAddingColumn(null)}
                          className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 rounded"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={!draftText.trim()}
                          className="px-3 py-1 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-40 rounded transition-colors"
                        >
                          Add Note
                        </button>
                      </div>
                    </form>
                  )}

                  {colItems.length === 0 ? (
                    <div className="py-10 px-4 text-center text-xs text-slate-400">
                      {hasActiveFilters
                        ? 'No matching notes in this column.'
                        : `No ${col.title.toLowerCase()} feedback yet.`}
                    </div>
                  ) : (
                    colItems.map((item) => {
                      const isEditing = editingId === item.id;
                      return (
                        <article
                          key={item.id}
                          draggable={!screenshotMode && !isEditing}
                          onDragStart={(e) => {
                            setDraggedItemId(item.id);
                            e.dataTransfer.setData('text/plain', item.id);
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                          onDragEnd={() => {
                            setDraggedItemId(null);
                            setDragOverColumn(null);
                          }}
                          className={`rounded-md border border-slate-200 p-3.5 transition-colors ${
                            item.resolved ? 'bg-slate-50/80' : 'bg-white'
                          } ${
                            !screenshotMode && !isEditing
                              ? 'cursor-grab active:cursor-grabbing hover:border-slate-300'
                              : ''
                          }`}
                        >
                          {isEditing ? (
                            <div className="space-y-2">
                              <textarea
                                rows={3}
                                value={editText}
                                onChange={(e) => setEditText(e.target.value)}
                                autoFocus
                                className="w-full px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600 resize-none"
                              />
                              <input
                                type="text"
                                value={editOwner}
                                onChange={(e) => setEditOwner(e.target.value)}
                                placeholder="Action owner (optional)"
                                className="w-full px-2.5 py-1 text-xs text-slate-800 bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                              />
                              <div className="flex items-center justify-between gap-2 pt-1">
                                <select
                                  value={item.category}
                                  onChange={(e) => {
                                    onMoveRetroItem(
                                      item.id,
                                      e.target.value as RetroCategory
                                    );
                                    setEditingId(null);
                                  }}
                                  aria-label="Move feedback column"
                                  className="px-2 py-1 text-[11px] bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                                >
                                  <option value="start">Move to Start</option>
                                  <option value="stop">Move to Stop</option>
                                  <option value="continue">
                                    Move to Continue
                                  </option>
                                </select>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setEditingId(null)}
                                    className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEdit(item.id)}
                                    disabled={!editText.trim()}
                                    className="px-2.5 py-1 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-40 rounded"
                                  >
                                    Save
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <>
                              <p
                                className={`text-xs leading-relaxed ${
                                  item.resolved
                                    ? 'line-through text-slate-400'
                                    : 'text-slate-800'
                                }`}
                              >
                                {item.text}
                              </p>

                              <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                                  <span className="font-mono truncate">
                                    @{item.author}
                                  </span>
                                  {item.actionOwner && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="text-slate-700 font-medium truncate">
                                        Owner: @{item.actionOwner}
                                      </span>
                                    </>
                                  )}
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => onVoteRetroItem(item.id)}
                                    disabled={screenshotMode}
                                    aria-label={`Upvote feedback (${item.votes} votes)`}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 bg-slate-50 text-slate-700 font-mono tabular-nums hover:border-blue-300 hover:text-blue-700 hover:bg-blue-50/60 disabled:pointer-events-none transition-colors"
                                  >
                                    <ThumbsUp className="w-3 h-3" />
                                    {item.votes}
                                  </button>

                                  {!screenshotMode && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onUpdateRetroItem(item.id, {
                                            resolved: !item.resolved,
                                          })
                                        }
                                        aria-label={
                                          item.resolved
                                            ? 'Reopen feedback item'
                                            : 'Mark feedback item resolved'
                                        }
                                        title={
                                          item.resolved
                                            ? 'Reopen item'
                                            : 'Mark resolved'
                                        }
                                        className={`p-1 rounded transition-colors ${
                                          item.resolved
                                            ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                                            : 'text-slate-400 hover:text-emerald-700 hover:bg-emerald-50'
                                        }`}
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleStartEdit(item)}
                                        aria-label="Edit feedback item"
                                        title="Edit note"
                                        className="p-1 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onDeleteRetroItem(item.id)
                                        }
                                        aria-label="Delete feedback item"
                                        title="Delete note"
                                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            </>
                          )}
                        </article>
                      );
                    })
                  )}
                </div>

                {/* Column Footer Quick Add */}
                {!screenshotMode && addingColumn !== col.id && (
                  <div className="p-2.5 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleOpenComposer(col.id)}
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 rounded-md transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add {col.title} Note
                    </button>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
