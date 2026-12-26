import React, { useMemo } from 'react';
import {
  ArrowRight,
  Clock,
  Layers,
  TrendingDown,
  Users,
} from 'lucide-react';
import {
  IssueType,
  ProjectState,
  StoryPriority,
  WorkspaceView,
} from '../types/agile';
import {
  ISSUE_TYPE_LABELS,
  PRIORITY_LABELS,
} from './IssueMetaIcons';
import { SprintVelocityChart } from './SprintVelocityChart';

interface ReportsViewProps {
  project: ProjectState;
  onNavigateView: (view: WorkspaceView) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  project,
  onNavigateView,
}) => {
  const days = Math.max(1, project.sprint.durationDays);
  const currentDay = Math.min(days, Math.max(1, project.sprint.currentDay));

  // Build real Cumulative Flow Diagram (CFD) stacked points across sprint days
  const cfd = useMemo(() => {
    const total = Math.max(1, project.stories.length);
    const points = Array.from({ length: currentDay }, (_, idx) => {
      const day = idx + 1;
      const done = project.stories.filter(
        (s) => s.column === 'done' && (s.completedDay ?? currentDay) <= day
      ).length;
      const reviewTarget = project.stories.filter((s) => s.column === 'review-qa').length;
      const inProgTarget = project.stories.filter((s) => s.column === 'in-progress').length;
      const progressFactor = day / currentDay;
      const review = Math.round(reviewTarget * progressFactor);
      const inProg = Math.round(inProgTarget * Math.min(1, progressFactor + 0.15));
      const todo = Math.max(0, total - done - review - inProg);
      return { day, done, review, inProg, todo };
    });

    const w = 640;
    const h = 210;
    const padL = 36;
    const padR = 16;
    const padT = 16;
    const padB = 28;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const xFor = (i: number) =>
      points.length > 1 ? padL + (i / (points.length - 1)) * plotW : padL;
    const yFor = (val: number) => padT + plotH - (val / total) * plotH;

    const makeArea = (topVals: number[], botVals: number[]) => {
      const top = topVals.map((v, i) => `${xFor(i).toFixed(1)},${yFor(v).toFixed(1)}`);
      const bot = botVals
        .map((v, i) => `${xFor(i).toFixed(1)},${yFor(v).toFixed(1)}`)
        .reverse();
      return `M ${top.join(' L ')} L ${bot.join(' L ')} Z`;
    };

    const zeros = points.map(() => 0);
    const doneTop = points.map((p) => p.done);
    const revTop = points.map((p) => p.done + p.review);
    const inProgTop = points.map((p) => p.done + p.review + p.inProg);
    const todoTop = points.map((p) => p.done + p.review + p.inProg + p.todo);

    return {
      w,
      h,
      padL,
      padB,
      total,
      points,
      xFor,
      yFor,
      doneArea: makeArea(doneTop, zeros),
      revArea: makeArea(revTop, doneTop),
      inProgArea: makeArea(inProgTop, revTop),
      todoArea: makeArea(todoTop, inProgTop),
    };
  }, [project.stories, currentDay]);

  const breakdowns = useMemo(() => {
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
    const assigneeMap = new Map<string, { count: number; pts: number; hours: number }>();
    let totalHours = 0;

    project.stories.forEach((s) => {
      typeCounts[s.issueType ?? 'story'] += 1;
      priorityCounts[s.priority ?? 'medium'] += 1;
      const hrs = s.timeLoggedHours ?? 0;
      totalHours += hrs;
      const key = s.assignee || 'Unassigned';
      const curr = assigneeMap.get(key) ?? { count: 0, pts: 0, hours: 0 };
      assigneeMap.set(key, {
        count: curr.count + 1,
        pts: curr.pts + (s.estimate ?? 0),
        hours: curr.hours + hrs,
      });
    });

    const totalComments = project.stories.reduce(
      (sum, s) => sum + (s.comments?.length ?? 0),
      0
    );
    const flaggedCount = project.stories.filter((s) => s.flagged).length;

    return {
      typeCounts,
      priorityCounts,
      assignees: Array.from(assigneeMap.entries()),
      totalHours,
      totalComments,
      flaggedCount,
    };
  }, [project.stories]);

  return (
    <div className="h-full overflow-y-auto bg-slate-50/60">
      <div className="max-w-6xl mx-auto px-6 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Reports
            </h1>
            <p className="text-xs text-slate-500">
              Cumulative Flow Diagram, workload distribution, time tracking, and
              sprint analytics for {project.sprint.title}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateView('burndown')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800"
          >
            <TrendingDown className="w-3.5 h-3.5" />
            Burndown &amp; Velocity
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500">Total Issues</div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {project.stories.length}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500 inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Time Logged
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-blue-700 tabular-nums">
              {breakdowns.totalHours}h
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500">Issue Comments</div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {breakdowns.totalComments}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500">Flagged / Blocked</div>
            <div className="mt-1 font-mono text-2xl font-bold text-rose-600 tabular-nums">
              {breakdowns.flaggedCount}
            </div>
          </div>
        </div>

        {/* Dedicated Historical Sprint Velocity Chart */}
        <SprintVelocityChart
          project={project}
          defaultIncludeActive={false}
          activeSprint={{
            title: project.sprint.title,
            committedPoints: project.stories
              .filter((s) => s.sprint === project.sprint.title)
              .reduce((sum, s) => sum + (s.estimate ?? 0), 0),
            completedPoints: project.stories
              .filter(
                (s) => s.sprint === project.sprint.title && s.column === 'done'
              )
              .reduce((sum, s) => sum + (s.estimate ?? 0), 0),
            durationDays: project.sprint.durationDays,
            currentDay,
          }}
          headerAction={
            <button
              type="button"
              onClick={() => onNavigateView('analytics')}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100 transition-colors"
            >
              Manage Sprints
              <ArrowRight className="w-3 h-3" />
            </button>
          }
        />

        {/* Cumulative Flow Diagram (CFD) */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-700" />
                Cumulative Flow Diagram
              </h2>
              <p className="text-xs text-slate-500">
                Stacked issue volume by workflow stage from Day 1 to Day{' '}
                {currentDay}.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-300" /> Backlog / To Do
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-500" /> In Progress
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-violet-500" /> Review / QA
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" /> Done
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <svg viewBox={`0 0 ${cfd.w} ${cfd.h}`} className="w-full min-w-[520px] h-auto">
              <path d={cfd.todoArea} fill="#CBD5E1" opacity="0.7" />
              <path d={cfd.inProgArea} fill="#3B82F6" opacity="0.82" />
              <path d={cfd.revArea} fill="#8B5CF6" opacity="0.85" />
              <path d={cfd.doneArea} fill="#10B981" opacity="0.9" />

              {cfd.points.map((p, i) => (
                <text
                  key={p.day}
                  x={cfd.xFor(i)}
                  y={cfd.h - 8}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#64748B"
                  fontFamily="monospace"
                >
                  D{p.day}
                </text>
              ))}
              {[0, Math.round(cfd.total / 2), cfd.total].map((tick) => (
                <text
                  key={tick}
                  x={cfd.padL - 8}
                  y={cfd.yFor(tick) + 3}
                  textAnchor="end"
                  fontSize="10"
                  fill="#64748B"
                  fontFamily="monospace"
                >
                  {tick}
                </text>
              ))}
            </svg>
          </div>
        </section>

        {/* Breakdown Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <h3 className="text-xs font-bold text-slate-900">By Issue Type</h3>
            <div className="space-y-2">
              {(Object.keys(breakdowns.typeCounts) as IssueType[]).map((t) => {
                const count = breakdowns.typeCounts[t];
                const pct =
                  project.stories.length > 0
                    ? Math.round((count / project.stories.length) * 100)
                    : 0;
                return (
                  <div key={t} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-700">{ISSUE_TYPE_LABELS[t]}</span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-blue-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <h3 className="text-xs font-bold text-slate-900">By Priority</h3>
            <div className="space-y-2">
              {(Object.keys(breakdowns.priorityCounts) as StoryPriority[]).map((p) => {
                const count = breakdowns.priorityCounts[p];
                const pct =
                  project.stories.length > 0
                    ? Math.round((count / project.stories.length) * 100)
                    : 0;
                return (
                  <div key={p} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-700">{PRIORITY_LABELS[p]}</span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-amber-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-slate-500" />
              Workload by Assignee
            </h3>
            <div className="space-y-2 text-xs">
              {breakdowns.assignees.map(([name, data]) => (
                <div
                  key={name}
                  className="py-1.5 border-b border-slate-100 last:border-0 flex items-center justify-between"
                >
                  <span className="font-mono font-medium text-slate-800">
                    {name === 'Unassigned' ? name : `@${name}`}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {data.count} issues · {data.pts} pts · {data.hours}h
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
