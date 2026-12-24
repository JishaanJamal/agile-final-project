import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  GitBranch,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  getProjectLabels,
  DEFAULT_EPICS,
  DEFAULT_VERSIONS,
} from '../data/defaultProject';
import {
  ColumnId,
  Epic,
  EpicColor,
  ProjectState,
  StoryLabel,
  UserStory,
} from '../types/agile';
import {
  EPIC_COLOR_STYLES,
  IssueTypeIcon,
  PriorityIcon,
  getAvatarInitials,
  getIssueKey,
} from './IssueMetaIcons';

interface BacklogViewProps {
  project: ProjectState;
  onSelectStory: (story: UserStory) => void;
  onCreateStory: (defaultColumn?: ColumnId) => void;
  onCreateEpic: (epic: Omit<Epic, 'id'>) => void;
  onDeleteEpic: (epicId: string) => void;
  onOpenCompleteSprint: () => void;
  onOpenSettings: () => void;
}

const EPIC_COLORS: EpicColor[] = ['blue', 'emerald', 'violet', 'amber', 'slate'];

export const BacklogView: React.FC<BacklogViewProps> = ({
  project,
  onSelectStory,
  onCreateStory,
  onCreateEpic,
  onDeleteEpic,
  onOpenCompleteSprint,
  onOpenSettings,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEpicId, setSelectedEpicId] = useState<string>('all');
  const [labelFilter, setLabelFilter] = useState<StoryLabel | 'all'>('all');
  const [versionFilter, setVersionFilter] = useState<string>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [showEpicsPanel, setShowEpicsPanel] = useState(true);
  const [sprintExpanded, setSprintExpanded] = useState(true);
  const [backlogExpanded, setBacklogExpanded] = useState(true);
  const [expandedEpicIds, setExpandedEpicIds] = useState<Record<string, boolean>>({});
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [project.avatarUrl]);

  // Create epic inline state
  const [creatingEpic, setCreatingEpic] = useState(false);
  const [newEpicTitle, setNewEpicTitle] = useState('');
  const [newEpicKey, setNewEpicKey] = useState('');
  const [newEpicColor, setNewEpicColor] = useState<EpicColor>('emerald');

  const epics = project.epics ?? DEFAULT_EPICS;
  const versions = project.versions ?? DEFAULT_VERSIONS;

  const filteredStories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return project.stories.filter((s) => {
      if (selectedEpicId !== 'all') {
        if (selectedEpicId === 'none' && s.epicId) return false;
        if (selectedEpicId !== 'none' && s.epicId !== selectedEpicId) return false;
      }
      if (labelFilter !== 'all' && !s.labels.includes(labelFilter)) return false;
      if (versionFilter !== 'all' && (s.version ?? '') !== versionFilter) return false;
      if (
        assigneeFilter !== 'all' &&
        (s.assignee ?? '').toLowerCase() !== assigneeFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      const issueKey = getIssueKey(project.repoName, s.number).toLowerCase();
      return (
        s.title.toLowerCase().includes(q) ||
        issueKey.includes(q) ||
        `#${s.number}`.includes(q) ||
        (s.assignee ?? '').toLowerCase().includes(q)
      );
    });
  }, [
    project.stories,
    project.repoName,
    searchQuery,
    selectedEpicId,
    labelFilter,
    versionFilter,
    assigneeFilter,
  ]);

  const sprintStories = useMemo(
    () =>
      filteredStories.filter(
        (s) => s.sprint === project.sprint.title && s.column !== 'product-backlog'
      ),
    [filteredStories, project.sprint.title]
  );

  const backlogStories = useMemo(
    () =>
      filteredStories.filter(
        (s) => s.column === 'product-backlog' || s.sprint !== project.sprint.title
      ),
    [filteredStories, project.sprint.title]
  );

  const sprintStatusCounts = useMemo(() => {
    const todo = sprintStories.filter((s) => s.column === 'sprint-backlog').length;
    const active = sprintStories.filter(
      (s) => s.column === 'in-progress' || s.column === 'review-qa'
    ).length;
    const done = sprintStories.filter((s) => s.column === 'done').length;
    return { todo, active, done };
  }, [sprintStories]);

  const handleCreateEpicSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newEpicTitle.trim();
    if (!title) return;
    const key =
      newEpicKey.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) ||
      title
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 5) ||
      'EPIC';
    onCreateEpic({
      key,
      title,
      description: 'Project epic tracking related user stories and tasks.',
      color: newEpicColor,
      startDate: project.sprint.startDate,
      endDate: project.sprint.endDate,
    });
    setNewEpicTitle('');
    setNewEpicKey('');
    setCreatingEpic(false);
  };

  const hasFilters =
    searchQuery.trim() !== '' ||
    selectedEpicId !== 'all' ||
    labelFilter !== 'all' ||
    versionFilter !== 'all' ||
    assigneeFilter !== 'all';

  const renderIssueRow = (story: UserStory) => {
    const epic = epics.find((e) => e.id === story.epicId);
    const epicStyle = epic ? EPIC_COLOR_STYLES[epic.color] : null;
    const issueKey = getIssueKey(project.repoName, story.number);
    const isDone = story.column === 'done';

    return (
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
        className="group flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 px-4 py-2.5 bg-white hover:bg-slate-50 border-t border-slate-100 cursor-pointer transition-colors"
      >
        {/* Left: Issue Type + Key + Title */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <IssueTypeIcon type={story.issueType} />
          <span
            className={`font-mono text-xs shrink-0 tabular-nums ${
              isDone ? 'line-through text-slate-400' : 'text-slate-500'
            }`}
          >
            {issueKey}
          </span>
          <span
            className={`text-xs font-medium truncate group-hover:text-blue-700 ${
              isDone ? 'text-slate-500' : 'text-slate-900'
            }`}
          >
            {story.title}
          </span>
        </div>

        {/* Right: Epic badge, Version, Branch count, Points, Priority, Avatar */}
        <div className="flex items-center gap-2.5 shrink-0">
          {epic && epicStyle && (
            <span
              className={`px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase rounded border leading-none ${epicStyle.bg} ${epicStyle.text} ${epicStyle.border}`}
            >
              {epic.key}
            </span>
          )}
          {story.version && (
            <span className="hidden md:inline font-mono text-[10.5px] text-slate-500 px-1.5 py-0.5 rounded bg-slate-100 leading-none">
              {story.version}
            </span>
          )}
          {(story.linkedBranches ?? 0) > 0 && (
            <span
              title={`${story.linkedBranches} linked branch(es)`}
              className="hidden sm:inline-flex items-center gap-0.5 font-mono text-[10.5px] text-slate-500 tabular-nums"
            >
              <GitBranch className="w-3 h-3" />
              {story.linkedBranches}
            </span>
          )}
          <span className="w-6 h-5 inline-flex items-center justify-center rounded-full bg-slate-100 text-slate-700 font-mono text-[11px] font-semibold tabular-nums">
            {story.estimate ?? '–'}
          </span>
          <PriorityIcon priority={story.priority} />
          {story.assignee ? (
            !avatarError && project.avatarUrl ? (
              <img
                src={project.avatarUrl}
                alt={project.displayName}
                title={`@${story.assignee}`}
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="w-6 h-6 rounded-full object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <span
                title={`@${story.assignee}`}
                className="w-6 h-6 rounded-full bg-slate-800 text-white text-[10px] font-semibold inline-flex items-center justify-center shrink-0"
              >
                {getAvatarInitials(project.displayName)}
              </span>
            )
          ) : (
            <span
              title="Unassigned"
              className="w-6 h-6 rounded-full bg-slate-100 border border-dashed border-slate-300 text-[10px] text-slate-400 inline-flex items-center justify-center shrink-0"
            >
              ?
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50/70">
      <div className="max-w-7xl mx-auto px-4 py-3 space-y-3">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <h1 className="text-base font-semibold tracking-tight text-slate-900">
              Backlog
            </h1>
            <span className="text-[11px] text-slate-500">
              <span className="font-mono">{project.repoName}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Edit Sprint
            </button>
            <button
              type="button"
              onClick={() => onCreateStory('product-backlog')}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Issue
            </button>
          </div>
        </div>

        {/* Filter Toolbar (Search, Avatar Stack, Epic, Label, Version) */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search backlog"
              aria-label="Search backlog"
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick Assignee Avatar Filter */}
          <div className="flex items-center -space-x-1.5 mr-1">
            <button
              type="button"
              onClick={() =>
                setAssigneeFilter((prev) =>
                  prev === project.githubUsername ? 'all' : project.githubUsername
                )
              }
              title={`Filter by @${project.githubUsername}`}
              className={`relative w-7 h-7 rounded-full border-2 transition-transform hover:z-10 hover:scale-105 overflow-hidden ${
                assigneeFilter === project.githubUsername
                  ? 'border-blue-600 ring-2 ring-blue-500/30 z-10'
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
                <span className="w-full h-full bg-slate-800 text-white text-[10px] font-semibold inline-flex items-center justify-center">
                  {getAvatarInitials(project.displayName)}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setAssigneeFilter('all')}
              title="Show all assignees"
              className={`w-7 h-7 rounded-full border-2 text-[10px] font-semibold inline-flex items-center justify-center transition-colors ${
                assigneeFilter === 'all'
                  ? 'bg-slate-200 text-slate-800 border-white'
                  : 'bg-slate-100 text-slate-500 border-white hover:bg-slate-200'
              }`}
            >
              All
            </button>
          </div>

          {/* Epic Filter Dropdown */}
          <select
            value={selectedEpicId}
            onChange={(e) => setSelectedEpicId(e.target.value)}
            aria-label="Filter by epic"
            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
          >
            <option value="all">Epic: All</option>
            {epics.map((ep) => (
              <option key={ep.id} value={ep.id}>
                Epic: {ep.title}
              </option>
            ))}
            <option value="none">No Epic</option>
          </select>

          {/* Label Filter Dropdown */}
          <select
            value={labelFilter}
            onChange={(e) =>
              setLabelFilter(e.target.value as StoryLabel | 'all')
            }
            aria-label="Filter by label"
            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
          >
            <option value="all">Label: All</option>
            {getProjectLabels(project).map((l) => (
              <option key={l.id} value={l.id}>
                Label: {l.label}
              </option>
            ))}
          </select>

          {/* Version Filter Dropdown */}
          <select
            value={versionFilter}
            onChange={(e) => setVersionFilter(e.target.value)}
            aria-label="Filter by version"
            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
          >
            <option value="all">Version: All</option>
            {versions.map((v) => (
              <option key={v} value={v}>
                Version: {v}
              </option>
            ))}
          </select>

          {!showEpicsPanel && (
            <button
              type="button"
              onClick={() => setShowEpicsPanel(true)}
              className="px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors"
            >
              Show Epics Panel
            </button>
          )}

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedEpicId('all');
                setLabelFilter('all');
                setVersionFilter('all');
                setAssigneeFilter('all');
              }}
              className="text-xs font-medium text-blue-700 hover:underline ml-1"
            >
              Clear filters
            </button>
          )}
        </div>

        {/* Main Split Layout: Epics Panel + Sprint/Backlog Lists */}
        <div className="flex flex-col lg:flex-row gap-5 items-start">
          {/* Collapsible Epics Panel */}
          {showEpicsPanel && (
            <aside className="w-full lg:w-64 shrink-0 bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-900 uppercase tracking-wide">
                  Epics
                </h2>
                <button
                  type="button"
                  onClick={() => setShowEpicsPanel(false)}
                  aria-label="Hide Epics panel"
                  className="p-1 text-slate-400 hover:text-slate-700 rounded"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-2.5 space-y-2">
                {epics.map((epic) => {
                  const epicIssues = project.stories.filter(
                    (s) => s.epicId === epic.id
                  );
                  const total = epicIssues.length;
                  const done = epicIssues.filter(
                    (s) => s.column === 'done'
                  ).length;
                  const inProgress = epicIssues.filter(
                    (s) =>
                      s.column === 'in-progress' || s.column === 'review-qa'
                  ).length;
                  const donePct = total > 0 ? (done / total) * 100 : 0;
                  const activePct = total > 0 ? (inProgress / total) * 100 : 0;
                  const isSelected = selectedEpicId === epic.id;
                  const isExpanded = Boolean(expandedEpicIds[epic.id]);
                  const style = EPIC_COLOR_STYLES[epic.color];

                  return (
                    <div
                      key={epic.id}
                      className={`rounded-md border transition-colors ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/40 ring-1 ring-blue-500/20'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="px-2.5 py-2">
                        <div className="flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedEpicId((prev) =>
                                prev === epic.id ? 'all' : epic.id
                              )
                            }
                            className="flex items-center gap-1.5 min-w-0 flex-1 text-left"
                          >
                            <span
                              className="w-2 h-2 rounded-xs shrink-0"
                              style={{ backgroundColor: style.dot }}
                            />
                            <span className="text-xs font-semibold text-slate-900 truncate">
                              {epic.title}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedEpicIds((prev) => ({
                                ...prev,
                                [epic.id]: !prev[epic.id],
                              }))
                            }
                            aria-label={`Toggle details for ${epic.title}`}
                            className="p-0.5 text-slate-400 hover:text-slate-700"
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>

                        {/* Stacked progress bar (Done green, Active blue, Remaining gray) */}
                        <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden flex">
                          {donePct > 0 && (
                            <div
                              className="h-full bg-emerald-600 transition-all"
                              style={{ width: `${donePct}%` }}
                            />
                          )}
                          {activePct > 0 && (
                            <div
                              className="h-full bg-blue-600 transition-all"
                              style={{ width: `${activePct}%` }}
                            />
                          )}
                        </div>

                        {isExpanded && (
                          <div className="mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500 space-y-1.5">
                            <p className="leading-snug">{epic.description}</p>
                            <div className="flex items-center justify-between font-mono tabular-nums text-[10.5px]">
                              <span>
                                {done}/{total} done
                              </span>
                              <span>{epic.endDate}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (selectedEpicId === epic.id) {
                                  setSelectedEpicId('all');
                                }
                                onDeleteEpic(epic.id);
                              }}
                              className="inline-flex items-center gap-1 text-[10.5px] text-rose-600 hover:underline"
                            >
                              <Trash2 className="w-3 h-3" />
                              Remove epic
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {creatingEpic ? (
                  <form
                    onSubmit={handleCreateEpicSubmit}
                    className="p-2.5 rounded-md border border-slate-300 bg-slate-50 space-y-2"
                  >
                    <input
                      type="text"
                      value={newEpicTitle}
                      onChange={(e) => setNewEpicTitle(e.target.value)}
                      placeholder="Epic name (e.g. Forms)"
                      autoFocus
                      className="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={newEpicKey}
                        onChange={(e) => setNewEpicKey(e.target.value)}
                        placeholder="Key"
                        maxLength={6}
                        className="w-16 px-2 py-1 text-[11px] font-mono uppercase bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                      />
                      <div className="flex items-center gap-1">
                        {EPIC_COLORS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setNewEpicColor(c)}
                            aria-label={`Color ${c}`}
                            className={`w-4 h-4 rounded-full border-2 ${
                              newEpicColor === c
                                ? 'border-slate-900'
                                : 'border-transparent'
                            }`}
                            style={{ backgroundColor: EPIC_COLOR_STYLES[c].dot }}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCreatingEpic(false)}
                        className="px-2 py-1 text-[11px] text-slate-600 hover:text-slate-900"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={!newEpicTitle.trim()}
                        className="px-2.5 py-1 text-[11px] font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-40 rounded"
                      >
                        Save
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCreatingEpic(true)}
                    className="w-full py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Create epic
                  </button>
                )}
              </div>
            </aside>
          )}

          {/* Sprint & Backlog Issue Lists */}
          <div className="flex-1 min-w-0 w-full space-y-4">
            {/* Active Sprint Container */}
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setSprintExpanded((v) => !v)}
                  className="flex items-center gap-2 text-left min-w-0"
                >
                  {sprintExpanded ? (
                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {project.sprint.title}
                      </span>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {sprintStories.length} issues
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {project.sprint.startDate} · {project.sprint.endDate}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2.5 shrink-0">
                  {/* Status count pills matching reference screenshot */}
                  <div
                    className="flex items-center gap-1 font-mono text-[11px] font-semibold tabular-nums"
                    title="Sprint Backlog / In Progress & Review / Done"
                  >
                    <span className="min-w-5 h-5 px-1.5 rounded-full bg-slate-200 text-slate-700 inline-flex items-center justify-center">
                      {sprintStatusCounts.todo}
                    </span>
                    <span className="min-w-5 h-5 px-1.5 rounded-full bg-blue-600 text-white inline-flex items-center justify-center">
                      {sprintStatusCounts.active}
                    </span>
                    <span className="min-w-5 h-5 px-1.5 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center">
                      {sprintStatusCounts.done}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={onOpenCompleteSprint}
                    className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-md transition-colors whitespace-nowrap"
                  >
                    Complete sprint
                  </button>
                </div>
              </div>

              {sprintExpanded && (
                <div>
                  {sprintStories.length === 0 ? (
                    <div className="px-4 py-8 text-center text-xs text-slate-400 border-t border-slate-100">
                      No matching issues in this sprint.
                    </div>
                  ) : (
                    sprintStories.map(renderIssueRow)
                  )}
                </div>
              )}
            </section>

            {/* Product Backlog Container */}
            <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setBacklogExpanded((v) => !v)}
                  className="flex items-center gap-2 text-left"
                >
                  {backlogExpanded ? (
                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                  <span className="text-sm font-semibold text-slate-900">
                    Backlog
                  </span>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {backlogStories.length} issues
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onCreateStory('product-backlog')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70 rounded transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add issue
                </button>
              </div>

              {backlogExpanded && (
                <div>
                  {backlogStories.length === 0 ? (
                    <div className="px-4 py-8 text-center text-xs text-slate-400 border-t border-slate-100">
                      Backlog is clear for the current filter.
                    </div>
                  ) : (
                    backlogStories.map(renderIssueRow)
                  )}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
