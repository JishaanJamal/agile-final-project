import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Boxes,
  GitBranch,
  Maximize2,
  Minimize2,
  RefreshCw,
  Users,
} from 'lucide-react';
import { DEFAULT_EPICS } from '../data/defaultProject';
import { ProjectState, WorkspaceView } from '../types/agile';

interface DevPracticesViewProps {
  project: ProjectState;
  onNavigateView: (view: WorkspaceView) => void;
  screenshotMode: boolean;
  onToggleScreenshotMode: () => void;
}

type PillarId = 'all' | 'agile' | 'devops' | 'cicd' | 'microservices';

const PIPELINE_STEPS = [
  'Code Commit',
  'Automated Build',
  'Unit & BDD Tests',
  'Staging Deploy',
  'Production Release',
];

export const DevPracticesView: React.FC<DevPracticesViewProps> = ({
  project,
  onNavigateView,
  screenshotMode,
  onToggleScreenshotMode,
}) => {
  const [activePillar, setActivePillar] = useState<PillarId>('all');

  const epics = project.epics ?? DEFAULT_EPICS;

  const stats = useMemo(() => {
    const doneStories = project.stories.filter((s) => s.column === 'done').length;
    const totalStories = project.stories.length;
    const totalBranches = project.stories.reduce(
      (sum, s) => sum + (s.linkedBranches ?? 0),
      0
    );
    const devopsStories = project.stories.filter(
      (s) =>
        s.epicId === 'epic-cloud' ||
        s.title.toLowerCase().includes('ci') ||
        s.title.toLowerCase().includes('docker') ||
        s.title.toLowerCase().includes('deploy')
    );
    return { doneStories, totalStories, totalBranches, devopsStories };
  }, [project.stories]);

  const show = (id: Exclude<PillarId, 'all'>) =>
    activePillar === 'all' || activePillar === id;

  return (
    <div className="h-full overflow-y-auto bg-slate-50/60">
      <div className="max-w-5xl mx-auto px-5 py-3.5 space-y-3.5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-slate-200">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900">
              Key Features of Effective Software Development
            </h1>
            <p className="text-xs text-slate-500">
              Core engineering pillars applied across {project.repoName} and{' '}
              {project.sprint.title}.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleScreenshotMode}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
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

        {/* Filter Pills */}
        {!screenshotMode && (
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'All Pillars (4)' },
                { id: 'agile', label: 'Agile' },
                { id: 'devops', label: 'DevOps' },
                { id: 'cicd', label: 'CI/CD' },
                { id: 'microservices', label: 'Microservices' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setActivePillar(opt.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  activePillar === opt.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {/* Pillar Grid */}
        <div
          className={`grid gap-5 ${
            activePillar === 'all' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {/* 1. Agile */}
          {show('agile') && (
            <article className="rounded-xl border border-slate-200 border-t-4 border-t-blue-600 bg-white p-6 flex flex-col justify-between space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                      <RefreshCw className="w-4 h-4" />
                    </span>
                    <h2 className="text-base font-bold text-slate-900">Agile</h2>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded tabular-nums">
                    {stats.doneStories}/{stats.totalStories} Done
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600">
                  Agile is an iterative approach to project management and
                  software development that helps teams deliver value to their
                  customers faster and with fewer headaches. Agile methodologies
                  are immensely popular in the software industry since they
                  empower teams to be inherently flexible, well-organized, and
                  capable of responding to change.
                </p>
              </div>
              {!screenshotMode && (
                <div className="pt-3 border-t border-slate-100 flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => onNavigateView('board')}
                    className="font-semibold text-blue-700 hover:underline inline-flex items-center gap-1"
                  >
                    Kanban Board <ArrowRight className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateView('sprint-planning')}
                    className="font-semibold text-slate-600 hover:text-slate-900 hover:underline"
                  >
                    Sprint Planning
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateView('retrospective')}
                    className="font-semibold text-slate-600 hover:text-slate-900 hover:underline"
                  >
                    Retrospective
                  </button>
                </div>
              )}
            </article>
          )}

          {/* 2. DevOps */}
          {show('devops') && (
            <article className="rounded-xl border border-slate-200 border-t-4 border-t-emerald-600 bg-white p-6 flex flex-col justify-between space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4" />
                    </span>
                    <h2 className="text-base font-bold text-slate-900">DevOps</h2>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded tabular-nums">
                    {stats.devopsStories.length} cloud stories
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600">
                  DevOps is a set of practices, tools, and a cultural philosophy
                  that automate and integrate the processes between software
                  development and IT teams. It emphasizes team empowerment,
                  cross-team communication and collaboration, and technology
                  automation.
                </p>
              </div>
              {!screenshotMode && (
                <div className="pt-3 border-t border-slate-100 flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => onNavigateView('triads')}
                    className="font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1"
                  >
                    Product Triads <ArrowRight className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateView('team-phases')}
                    className="font-semibold text-slate-600 hover:text-slate-900 hover:underline"
                  >
                    Team Phases
                  </button>
                </div>
              )}
            </article>
          )}

          {/* 3. Continuous integration and delivery (CI/CD) */}
          {show('cicd') && (
            <article className="rounded-xl border border-slate-200 border-t-4 border-t-amber-500 bg-white p-6 flex flex-col justify-between space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                      <GitBranch className="w-4 h-4" />
                    </span>
                    <h2 className="text-base font-bold text-slate-900">
                      Continuous integration and delivery (CI/CD)
                    </h2>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded tabular-nums shrink-0">
                    {stats.totalBranches} branches
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600">
                  Continuous integration is the practice of automating the
                  integration of code changes into a software project. It allows
                  developers to frequently merge code changes into a central
                  repository where builds and tests are executed.
                </p>
                <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600">
                  Continuous delivery expands upon continuous integration by
                  automatically deploying code changes to a testing/production
                  environment. It follows a continuous delivery pipeline, where
                  automated builds, tests, and deployments are orchestrated as
                  one release workflow.
                </p>
              </div>

              {/* Compact Visual Pipeline Strip */}
              <div className="pt-3 border-t border-slate-100">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Automated Release Pipeline
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {PIPELINE_STEPS.map((step, idx) => (
                    <React.Fragment key={step}>
                      <span className="px-2 py-1 rounded bg-slate-50 border border-slate-200 text-[10.5px] font-medium text-slate-700">
                        {step}
                      </span>
                      {idx < PIPELINE_STEPS.length - 1 && (
                        <ArrowRight className="w-3 h-3 text-amber-500 shrink-0" />
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </article>
          )}

          {/* 4. Microservices */}
          {show('microservices') && (
            <article className="rounded-xl border border-slate-200 border-t-4 border-t-violet-600 bg-white p-6 flex flex-col justify-between space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-lg bg-violet-50 text-violet-700 flex items-center justify-center shrink-0">
                      <Boxes className="w-4 h-4" />
                    </span>
                    <h2 className="text-base font-bold text-slate-900">
                      Microservices
                    </h2>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-violet-700 bg-violet-50 px-2 py-0.5 rounded tabular-nums shrink-0">
                    {epics.length} domains
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600">
                  A microservices architecture, also simply known as
                  &ldquo;microservices&rdquo;, is an approach to building an
                  application as a series of independently deployable services
                  that are decentralized and autonomously developed. These
                  services are loosely coupled, independently deployable, and
                  easily maintainable.
                </p>
                <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600">
                  With a microservices architecture, developers can organize in
                  smaller teams specializing in different services, with
                  different stacks and decoupled deployments.
                </p>
              </div>

              {/* Project Service Domain Map */}
              <div className="pt-3 border-t border-slate-100">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Decoupled Service Domains ({project.repoName})
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {epics.slice(0, 4).map((ep) => (
                    <div
                      key={ep.id}
                      className="px-2.5 py-1.5 rounded border border-violet-200/70 bg-violet-50/40 text-[11px]"
                    >
                      <span className="font-mono font-bold text-violet-700 mr-1.5">
                        {ep.key}
                      </span>
                      <span className="text-slate-700 font-medium">
                        {ep.title}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          )}
        </div>
      </div>
    </div>
  );
};
