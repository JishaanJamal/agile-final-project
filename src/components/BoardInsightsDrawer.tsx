import React from 'react';
import { BarChart3, Flag, X } from 'lucide-react';
import { DEFAULT_EPICS, KANBAN_COLUMNS } from '../data/defaultProject';
import {
  IssueType,
  ProjectState,
  StoryPriority,
  UserStory,
} from '../types/agile';
import { computeBurndownSeries } from '../utils/rubricAudit';
import {
  EPIC_COLOR_STYLES,
  ISSUE_TYPE_LABELS,
  IssueTypeIcon,
  PRIORITY_LABELS,
  PriorityIcon,
  getIssueKey,
} from './IssueMetaIcons';

interface BoardInsightsDrawerProps {
  open: boolean;
  darkMode: boolean;
  project: ProjectState;
  onClose: () => void;
  onSelectStory: (story: UserStory) => void;
}

export const BoardInsightsDrawer: React.FC<BoardInsightsDrawerProps> = ({
  open,
  darkMode,
  project,
  onClose,
  onSelectStory,
}) => {
  if (!open) return null;

  const epics = project.epics ?? DEFAULT_EPICS;
  const totalStories = project.stories.length;
  const flaggedStories = project.stories.filter((s) => s.flagged);
  const burndown = computeBurndownSeries(project);
  const completionPct =
    burndown.totalPoints > 0
      ? Math.round((burndown.completedPoints / burndown.totalPoints) * 100)
      : 0;

  const typeCounts: Record<IssueType, number> = {
    story: 0,
    task: 0,
    bug: 0,
    spike: 0,
  };
  const priorityCounts: Record<StoryPriority, number> = {
    highest: 0,
    high: 0,
    medium: 0,
    low: 0,
  };

  project.stories.forEach((s) => {
    typeCounts[s.issueType ?? 'story'] += 1;
    priorityCounts[s.priority ?? 'medium'] += 1;
  });

  const maxColCount = Math.max(
    1,
    ...KANBAN_COLUMNS.map(
      (c) => project.stories.filter((s) => s.column === c.id).length
    )
  );

  const surface = darkMode
    ? 'bg-slate-900 border-slate-700 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const muted = darkMode ? 'text-slate-400' : 'text-slate-500';
  const divider = darkMode ? 'border-slate-800' : 'border-slate-200';
  const subCard = darkMode
    ? 'bg-slate-800/70 border-slate-700'
    : 'bg-slate-50 border-slate-200';

  return (
    <aside
      aria-label="Board insights"
      className={`w-80 shrink-0 h-full border-l flex flex-col overflow-hidden ${surface}`}
    >
      <div
        className={`px-4 py-3 border-b flex items-center justify-between shrink-0 ${divider}`}
      >
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-blue-500" />
          <h2 className="text-sm font-semibold">Insights</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close insights panel"
          className={`p-1 rounded transition-colors ${
            darkMode
              ? 'text-slate-400 hover:text-white hover:bg-slate-800'
              : 'text-slate-400 hover:text-slate-800 hover:bg-slate-100'
          }`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        {/* Sprint Progress Card */}
        <section className={`p-3.5 rounded-lg border space-y-2 ${subCard}`}>
          <div className="flex items-center justify-between">
            <span className={`font-medium ${muted}`}>Sprint Progress</span>
            <span className="font-mono font-semibold text-emerald-500 tabular-nums">
              {completionPct}%
            </span>
          </div>
          <div
            className={`h-2 w-full rounded-full overflow-hidden ${
              darkMode ? 'bg-slate-700' : 'bg-slate-200'
            }`}
          >
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{ width: `${completionPct}%` }}
            />
          </div>
          <div
            className={`flex items-center justify-between font-mono text-[11px] tabular-nums ${muted}`}
          >
            <span>
              {burndown.completedPoints}/{burndown.totalPoints} pts done
            </span>
            <span>{burndown.avgDailyVelocity} pts/day</span>
          </div>
        </section>

        {/* Flagged / Blocked Issues */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold flex items-center gap-1.5">
              <Flag className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
              Flagged Issues
            </h3>
            <span className="font-mono text-[11px] text-rose-500 font-semibold tabular-nums">
              {flaggedStories.length}
            </span>
          </div>
          {flaggedStories.length === 0 ? (
            <p className={`text-[11px] ${muted}`}>
              No blocked or flagged issues right now.
            </p>
          ) : (
            <div className="space-y-1.5">
              {flaggedStories.map((story) => (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => onSelectStory(story)}
                  className={`w-full text-left p-2.5 rounded-md border transition-colors ${
                    darkMode
                      ? 'bg-amber-950/40 border-amber-700/50 hover:border-amber-500'
                      : 'bg-amber-50 border-amber-200 hover:border-amber-400'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-mono text-[10.5px] text-amber-600">
                    <Flag className="w-3 h-3 text-rose-500 fill-rose-500" />
                    <span>{getIssueKey(project.repoName, story.number)}</span>
                  </div>
                  <p className="mt-1 font-medium leading-snug line-clamp-2">
                    {story.title}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Status Breakdown */}
        <section className="space-y-2.5">
          <h3 className="font-semibold">Status Distribution</h3>
          <div className="space-y-2">
            {KANBAN_COLUMNS.map((col) => {
              const count = project.stories.filter(
                (s) => s.column === col.id
              ).length;
              const pct = (count / maxColCount) * 100;
              return (
                <div key={col.id} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className={muted}>{col.title}</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {count}
                    </span>
                  </div>
                  <div
                    className={`h-1.5 rounded-full overflow-hidden ${
                      darkMode ? 'bg-slate-800' : 'bg-slate-200'
                    }`}
                  >
                    <div
                      className={`h-full rounded-full ${
                        col.id === 'done'
                          ? 'bg-emerald-500'
                          : col.id === 'in-progress' || col.id === 'review-qa'
                            ? 'bg-blue-500'
                            : 'bg-slate-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Epic Progress */}
        <section className="space-y-2.5">
          <h3 className="font-semibold">Epic Breakdown</h3>
          <div className="space-y-2.5">
            {epics.map((ep) => {
              const epStories = project.stories.filter(
                (s) => s.epicId === ep.id
              );
              const done = epStories.filter((s) => s.column === 'done').length;
              const pct =
                epStories.length > 0
                  ? Math.round((done / epStories.length) * 100)
                  : 0;
              const style = EPIC_COLOR_STYLES[ep.color];
              return (
                <div key={ep.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate font-medium">{ep.title}</span>
                    <span
                      className={`font-mono tabular-nums shrink-0 ${muted}`}
                    >
                      {done}/{epStories.length} ({pct}%)
                    </span>
                  </div>
                  <div
                    className={`h-1.5 rounded-full overflow-hidden ${
                      darkMode ? 'bg-slate-800' : 'bg-slate-200'
                    }`}
                  >
                    <div
                      className={`h-full rounded-full ${style.bar}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Issue Types & Priorities */}
        <section className="grid grid-cols-2 gap-3 pt-1">
          <div className={`p-3 rounded-md border space-y-1.5 ${subCard}`}>
            <h3 className={`text-[11px] font-semibold ${muted}`}>By Type</h3>
            {(Object.keys(ISSUE_TYPE_LABELS) as IssueType[]).map((t) => (
              <div
                key={t}
                className="flex items-center justify-between text-[11px]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <IssueTypeIcon type={t} className="w-3 h-3" />
                  {ISSUE_TYPE_LABELS[t]}
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {typeCounts[t]}
                </span>
              </div>
            ))}
          </div>

          <div className={`p-3 rounded-md border space-y-1.5 ${subCard}`}>
            <h3 className={`text-[11px] font-semibold ${muted}`}>
              By Priority
            </h3>
            {(Object.keys(PRIORITY_LABELS) as StoryPriority[]).map((p) => (
              <div
                key={p}
                className="flex items-center justify-between text-[11px]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <PriorityIcon priority={p} className="w-3 h-3" />
                  {PRIORITY_LABELS[p]}
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {priorityCounts[p]}
                </span>
              </div>
            ))}
          </div>
        </section>

        <p className={`text-[10.5px] font-mono tabular-nums pt-1 ${muted}`}>
          Total tracked issues: {totalStories}
        </p>
      </div>
    </aside>
  );
};
