import React from 'react';
import {
  CheckCircle2,
  Compass,
  Maximize2,
  Minimize2,
  Sparkles,
} from 'lucide-react';
import { ProjectState, TeamPhaseId } from '../types/agile';

interface TeamPhasesViewProps {
  project: ProjectState;
  onSelectPhase: (phase: TeamPhaseId) => void;
  onUpdatePhaseNote: (phase: TeamPhaseId, note: string) => void;
  screenshotMode: boolean;
  onToggleScreenshotMode: () => void;
}

interface PhaseMeta {
  id: TeamPhaseId;
  number: number;
  title: string;
  description: string;
  color: string;
  softBg: string;
  softBorder: string;
  textClass: string;
  focusAreas: string[];
  leaderActions: string[];
}

const PHASES: PhaseMeta[] = [
  {
    id: 'forming',
    number: 1,
    title: 'FORMING',
    description:
      'High degree of guidance needed from manager, individual roles are unclear, process not well established',
    color: '#F58A28',
    softBg: 'bg-orange-50/80',
    softBorder: 'border-orange-200',
    textClass: 'text-[#F58A28]',
    focusAreas: [
      'Clarify sprint goals, backlog priorities, and team roles',
      'Establish working agreements and Definition of Done',
      'Set up shared tools, repo conventions, and ceremonies',
    ],
    leaderActions: [
      'Provide clear structure during sprint planning and daily standups',
      'Document decision paths and Gherkin user story templates',
      'Encourage introductions and psychological safety',
    ],
  },
  {
    id: 'storming',
    number: 2,
    title: 'STORMING',
    description:
      'Understanding how team decisions are made, purpose is clear but team relationships are blurry',
    color: '#D14334',
    softBg: 'bg-red-50/80',
    softBorder: 'border-red-200',
    textClass: 'text-[#D14334]',
    focusAreas: [
      'Surface competing technical opinions and workflow friction early',
      'Align on estimation norms and pull request review standards',
      'Resolve blockers transparently instead of stalling in silos',
    ],
    leaderActions: [
      'Facilitate constructive conflict resolution during retrospectives',
      'Coach the team to focus debates on outcomes, not individuals',
      'Reinforce shared sprint commitments and WIP limits',
    ],
  },
  {
    id: 'norming',
    number: 3,
    title: 'NORMING',
    description:
      'Relationships are well-understood in the team, commitment to team goals, beginning to optimize processes',
    color: '#4DA8DA',
    softBg: 'bg-sky-50/80',
    softBorder: 'border-sky-200',
    textClass: 'text-[#4DA8DA]',
    focusAreas: [
      'Consistent collaboration across backlog, dev, and Review/QA',
      'Proactive peer reviews and reliable story point velocity',
      'Refining CI checks and reducing cycle time between columns',
    ],
    leaderActions: [
      'Step back from micromanaging day-to-day task execution',
      'Encourage cross-training and shared code ownership',
      'Celebrate steady burndown progress and team milestones',
    ],
  },
  {
    id: 'performing',
    number: 4,
    title: 'PERFORMING',
    description:
      'Team is performing well, focus is on being strategic, team is running well with little oversight',
    color: '#67B043',
    softBg: 'bg-emerald-50/80',
    softBorder: 'border-emerald-200',
    textClass: 'text-[#67B043]',
    focusAreas: [
      'Autonomous delivery against ambitious roadmap epics',
      'Strategic focus on architecture resilience and customer value',
      'Rapid self-correction when unexpected blockers arise',
    ],
    leaderActions: [
      'Remove organizational impediments and align stakeholders',
      'Support long-term career growth and innovation experiments',
      'Protect team focus while mentoring newer Agile teams',
    ],
  },
];

export const TeamPhasesView: React.FC<TeamPhasesViewProps> = ({
  project,
  onSelectPhase,
  onUpdatePhaseNote,
  screenshotMode,
  onToggleScreenshotMode,
}) => {
  const activePhaseId: TeamPhaseId = project.teamPhase ?? 'norming';
  const activePhase =
    PHASES.find((p) => p.id === activePhaseId) ?? PHASES[2];
  const notesMap = project.teamPhaseNotes ?? {};

  const phaseById = (id: TeamPhaseId) =>
    PHASES.find((p) => p.id === id) as PhaseMeta;

  const forming = phaseById('forming');
  const storming = phaseById('storming');
  const norming = phaseById('norming');
  const performing = phaseById('performing');

  const renderLabelBlock = (
    phase: PhaseMeta,
    alignClass = 'items-start text-left'
  ) => {
    const isActive = activePhaseId === phase.id;
    return (
      <button
        type="button"
        onClick={() => onSelectPhase(phase.id)}
        className={`group flex flex-col ${alignClass} rounded-xl p-3 transition-all text-left border ${
          isActive
            ? `${phase.softBg} ${phase.softBorder} shadow-xs`
            : 'border-transparent hover:bg-slate-50 hover:border-slate-200'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span
            className="w-7 h-7 rounded-full border-[1.75px] flex items-center justify-center text-sm font-medium shrink-0 transition-transform group-hover:scale-105"
            style={{
              borderColor: phase.color,
              color: isActive ? '#FFFFFF' : phase.color,
              backgroundColor: isActive ? phase.color : 'transparent',
            }}
          >
            {phase.number}
          </span>
          <span
            className="text-lg font-bold tracking-wide leading-none"
            style={{ color: phase.color }}
          >
            {phase.title}
          </span>
          {isActive && !screenshotMode && (
            <span className="ml-0.5 text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/90 text-slate-700 border border-slate-200">
              Current
            </span>
          )}
        </div>
        <p className="mt-2 pl-9 text-xs sm:text-[13px] leading-relaxed text-slate-600 max-w-[260px]">
          {phase.description}
        </p>
      </button>
    );
  };

  return (
    <div className="h-full overflow-y-auto bg-white">
      <div className="max-w-6xl mx-auto px-6 py-6 space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Phases of Group Development
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Track where the {project.repoName} team sits across Tuckman&apos;s
              four stages during {project.sprint.title}. Click any stage to set
              the current phase.
            </p>
          </div>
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

        {/* Main Circular Diagram (Faithful to Reference Screenshot) */}
        <section className="rounded-xl bg-white py-6 px-2 sm:px-6 flex flex-col items-center">
          {/* Desktop 3-row spatial layout matching screenshot */}
          <div className="hidden lg:grid grid-cols-[1fr_290px_1fr] grid-rows-[auto_290px_auto] items-center justify-items-center gap-x-4 gap-y-2 w-full max-w-[920px]">
            {/* Top: 1. FORMING */}
            <div className="col-start-2 row-start-1 w-[300px]">
              {renderLabelBlock(forming)}
            </div>

            {/* Left: 4. PERFORMING */}
            <div className="col-start-1 row-start-2 justify-self-end pr-2">
              {renderLabelBlock(performing)}
            </div>

            {/* Center: Dashed Circle + 4 Colored Directional Chevrons */}
            <div className="col-start-2 row-start-2 relative w-[270px] h-[270px] flex items-center justify-center">
              <svg
                viewBox="0 0 270 270"
                className="w-full h-full"
                aria-label="Phases of Group Development cycle diagram"
              >
                {/* Dashed outer ring */}
                <circle
                  cx="135"
                  cy="135"
                  r="112"
                  fill="none"
                  stroke="#CBD5E1"
                  strokeWidth="2"
                  strokeDasharray="4 6"
                />

                {/* Active quarter highlight arc */}
                {activePhaseId === 'forming' && (
                  <path
                    d="M 135 23 A 112 112 0 0 1 247 135"
                    fill="none"
                    stroke={forming.color}
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                )}
                {activePhaseId === 'storming' && (
                  <path
                    d="M 247 135 A 112 112 0 0 1 135 247"
                    fill="none"
                    stroke={storming.color}
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                )}
                {activePhaseId === 'norming' && (
                  <path
                    d="M 135 247 A 112 112 0 0 1 23 135"
                    fill="none"
                    stroke={norming.color}
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                )}
                {activePhaseId === 'performing' && (
                  <path
                    d="M 23 135 A 112 112 0 0 1 135 23"
                    fill="none"
                    stroke={performing.color}
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                )}

                {/* Top chevron (Orange, pointing right >) */}
                <g
                  className="cursor-pointer"
                  onClick={() => onSelectPhase('forming')}
                >
                  <circle cx="135" cy="23" r="14" fill="transparent" />
                  <path
                    d="M 129 14 L 139 23 L 129 32"
                    fill="none"
                    stroke={forming.color}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>

                {/* Right chevron (Red, pointing down v) */}
                <g
                  className="cursor-pointer"
                  onClick={() => onSelectPhase('storming')}
                >
                  <circle cx="247" cy="135" r="14" fill="transparent" />
                  <path
                    d="M 238 129 L 247 139 L 256 129"
                    fill="none"
                    stroke={storming.color}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>

                {/* Bottom chevron (Blue, pointing left <) */}
                <g
                  className="cursor-pointer"
                  onClick={() => onSelectPhase('norming')}
                >
                  <circle cx="135" cy="247" r="14" fill="transparent" />
                  <path
                    d="M 141 238 L 131 247 L 141 256"
                    fill="none"
                    stroke={norming.color}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>

                {/* Left chevron (Green, pointing up ^) */}
                <g
                  className="cursor-pointer"
                  onClick={() => onSelectPhase('performing')}
                >
                  <circle cx="23" cy="135" r="14" fill="transparent" />
                  <path
                    d="M 14 141 L 23 131 L 32 141"
                    fill="none"
                    stroke={performing.color}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              </svg>

              {/* Center Title */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-8">
                <span className="text-[19px] font-bold tracking-tight text-slate-900 leading-snug">
                  PHASES OF
                  <br />
                  GROUP
                  <br />
                  DEVELOPMENT
                </span>
              </div>
            </div>

            {/* Right: 2. STORMING */}
            <div className="col-start-3 row-start-2 justify-self-start pl-2">
              {renderLabelBlock(storming)}
            </div>

            {/* Bottom: 3. NORMING */}
            <div className="col-start-2 row-start-3 w-[300px]">
              {renderLabelBlock(norming)}
            </div>
          </div>

          {/* Mobile / Tablet fallback stacked view */}
          <div className="lg:hidden w-full space-y-6">
            <div className="flex justify-center">
              <div className="relative w-52 h-52 flex items-center justify-center">
                <svg viewBox="0 0 270 270" className="w-full h-full">
                  <circle
                    cx="135"
                    cy="135"
                    r="112"
                    fill="none"
                    stroke="#CBD5E1"
                    strokeWidth="2"
                    strokeDasharray="4 6"
                  />
                  <path
                    d="M 129 14 L 139 23 L 129 32"
                    fill="none"
                    stroke={forming.color}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 238 129 L 247 139 L 256 129"
                    fill="none"
                    stroke={storming.color}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 141 238 L 131 247 L 141 256"
                    fill="none"
                    stroke={norming.color}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 14 141 L 23 131 L 32 141"
                    fill="none"
                    stroke={performing.color}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center text-center">
                  <span className="text-sm font-bold text-slate-900 leading-snug">
                    PHASES OF
                    <br />
                    GROUP
                    <br />
                    DEVELOPMENT
                  </span>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PHASES.map((phase) => (
                <React.Fragment key={phase.id}>
                  {renderLabelBlock(phase)}
                </React.Fragment>
              ))}
            </div>
          </div>
        </section>

        {/* Active Stage Playbook & Team Notes */}
        {!screenshotMode && (
          <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <span
                  className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-white"
                  style={{ backgroundColor: activePhase.color }}
                >
                  {activePhase.number}
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Current Team Phase:{' '}
                    <span style={{ color: activePhase.color }}>
                      {activePhase.title}
                    </span>
                  </h2>
                  <p className="text-xs text-slate-500">
                    {activePhase.description}
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 p-1">
                {PHASES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectPhase(p.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                      p.id === activePhaseId
                        ? 'text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                    style={
                      p.id === activePhaseId
                        ? { backgroundColor: p.color }
                        : undefined
                    }
                  >
                    {p.number}. {p.title[0] + p.title.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <Compass
                    className="w-4 h-4 shrink-0"
                    style={{ color: activePhase.color }}
                  />
                  Key Focus Areas
                </div>
                <ul className="space-y-2 text-xs text-slate-600">
                  {activePhase.focusAreas.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-3.5 h-3.5 mt-0.5 shrink-0"
                        style={{ color: activePhase.color }}
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <Sparkles
                    className="w-4 h-4 shrink-0"
                    style={{ color: activePhase.color }}
                  />
                  Recommended Actions
                </div>
                <ul className="space-y-2 text-xs text-slate-600">
                  {activePhase.leaderActions.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span
                        className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                        style={{ backgroundColor: activePhase.color }}
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4 flex flex-col">
                <label
                  htmlFor="phase-note-textarea"
                  className="text-xs font-bold text-slate-900 mb-2"
                >
                  Sprint Notes ({activePhase.title})
                </label>
                <textarea
                  id="phase-note-textarea"
                  rows={4}
                  value={notesMap[activePhase.id] ?? ''}
                  onChange={(e) =>
                    onUpdatePhaseNote(activePhase.id, e.target.value)
                  }
                  placeholder={`Record observations for the ${activePhase.title.toLowerCase()} phase during ${project.sprint.title}...`}
                  className="flex-1 w-full resize-none rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-blue-600"
                />
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Saved automatically to your workspace.
                </p>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
