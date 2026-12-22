import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { DEFAULT_EPICS } from '../data/defaultProject';
import { Epic, EpicColor, ProjectState, UserStory } from '../types/agile';
import {
  EPIC_COLOR_STYLES,
  IssueTypeIcon,
  getIssueKey,
} from './IssueMetaIcons';

interface RoadmapViewProps {
  project: ProjectState;
  onSelectStory: (story: UserStory) => void;
  onCreateEpic: (epic: Omit<Epic, 'id'>) => void;
}

const EPIC_COLORS: EpicColor[] = ['blue', 'emerald', 'violet', 'amber', 'slate'];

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
}) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [key, setKey] = useState('');
  const [startDate, setStartDate] = useState(project.sprint.startDate);
  const [endDate, setEndDate] = useState('2026-12-20');
  const [color, setColor] = useState<EpicColor>('blue');

  const epics = project.epics ?? DEFAULT_EPICS;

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

  const handleSubmit = (e: React.FormEvent) => {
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

  return (
    <div className="h-full overflow-y-auto bg-slate-50/70">
      <div className="max-w-7xl mx-auto px-6 py-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500">
              Projects / <span className="font-mono">{project.repoName}</span>
            </div>
            <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900">
              Roadmap
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Epic
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleSubmit}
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

        {/* Horizontal Gantt Timeline */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <div className="min-w-[820px]">
              {/* Header row */}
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

              {/* Epic Rows */}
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
                          {/* Weekly guide lines */}
                          {timeline.weeks.map((w) => (
                            <div
                              key={w.label}
                              className="absolute top-0 bottom-0 border-l border-slate-100 pointer-events-none"
                              style={{ left: `${w.pct}%` }}
                            />
                          ))}
                          {/* Today vertical line */}
                          <div
                            className="absolute top-0 bottom-0 w-px bg-blue-600/40 pointer-events-none"
                            style={{ left: `${timeline.todayPct}%` }}
                          />
                          {/* Progress Gantt Bar */}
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
    </div>
  );
};
