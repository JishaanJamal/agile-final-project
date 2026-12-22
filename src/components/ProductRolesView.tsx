import React, { useState } from 'react';
import {
  BarChart3,
  Cpu,
  Maximize2,
  MessageSquareQuote,
  Minimize2,
  Users,
  HeartHandshake,
  MessageCircle,
} from 'lucide-react';
import { ProjectState } from '../types/agile';

interface ProductRolesViewProps {
  project: ProjectState;
  screenshotMode: boolean;
  onToggleScreenshotMode: () => void;
}

type RoleFilter = 'both' | 'pm' | 'po';
type SectionTab = 'comparison' | 'history' | 'interview' | 'stages' | 'all';

interface RoleComparisonRow {
  productManager: string;
  productOwner: string;
}

const PM_VS_PO_ROWS: RoleComparisonRow[] = [
  {
    productManager: 'Works with outside stakeholders',
    productOwner: 'Works with internal stakeholders',
  },
  {
    productManager: 'Helps to define the product vision',
    productOwner: 'Helps teams execute on a shared vision',
  },
  {
    productManager: 'Outlines what success looks like',
    productOwner: 'Outlines the plan for achieving success',
  },
  {
    productManager: 'Owns vision, marketing, ROI',
    productOwner: 'Owns team backlog and fulfillment work',
  },
  {
    productManager: 'Works at a conceptual level',
    productOwner: 'Involved in day-to-day activities.',
  },
];

interface HistoryMilestone {
  id: string;
  year: string;
  description: string;
  dotX: number;
  dotY: number;
  elbowX: number;
  elbowY: number;
  lineEndX: number;
  labelX: number;
  labelY: number;
  lines: string[];
  accentColor: string;
  context: string;
}

const HISTORY_MILESTONES: HistoryMilestone[] = [
  {
    id: '1931',
    year: '1931',
    description:
      'Niel H. McElroy writes “brand men” memo, later advises Bill Hewlett and David Packard at Stanford',
    dotX: 356,
    dotY: 318,
    elbowX: 576,
    elbowY: 112,
    lineEndX: 628,
    labelX: 638,
    labelY: 112,
    lines: [
      '- Niel H. McElroy writes “brand men”',
      '  memo, later advises Bill Hewlett',
      '  and David Packard at Stanford',
    ],
    accentColor: '#0E4C73',
    context:
      'Established the origin of modern product management by giving one owner end-to-end responsibility for a product’s market fit and customer success.',
  },
  {
    id: '1943-1993',
    year: '1943-1993',
    description:
      'Hewlett-Packard sustains 50 years of 20% Y/Y growth with “brand men” philosophy',
    dotX: 516,
    dotY: 318,
    elbowX: 628,
    elbowY: 204,
    lineEndX: 656,
    labelX: 666,
    labelY: 204,
    lines: [
      '- Hewlett-Packard sustains',
      '  50 years of 20% Y/Y growth',
      '  with “brand men” philosophy',
    ],
    accentColor: '#0B6496',
    context:
      'Demonstrated how pairing customer-facing product ownership with disciplined engineering execution scales sustained long-term growth.',
  },
  {
    id: '2001',
    year: '2001',
    description:
      'The Agile Manifesto is written, paving way for modern Product Management roles',
    dotX: 628,
    dotY: 318,
    elbowX: 662,
    elbowY: 294,
    lineEndX: 682,
    labelX: 692,
    labelY: 294,
    lines: [
      '- The Agile Manifesto is',
      '  written, paving way for',
      '  modern Product',
      '  Management roles',
    ],
    accentColor: '#0284C7',
    context:
      'Formalized iterative software delivery, cross-functional collaboration, and distinct Product Manager / Product Owner responsibilities.',
  },
  {
    id: '1953',
    year: '1953',
    description: 'Toyota develops Kanban method',
    dotX: 408,
    dotY: 318,
    elbowX: 568,
    elbowY: 472,
    lineEndX: 644,
    labelX: 654,
    labelY: 472,
    lines: ['- Toyota develops Kanban method'],
    accentColor: '#0E7490',
    context:
      'Introduced visual pull-based flow and WIP limits — directly powering the Kanban board and WIP controls used inside this workspace.',
  },
  {
    id: 'late-1940s',
    year: 'Late 1940s',
    description:
      'Toyota develops JIT manufacturing principles, later adopted by HP',
    dotX: 378,
    dotY: 318,
    elbowX: 576,
    elbowY: 516,
    lineEndX: 624,
    labelX: 634,
    labelY: 516,
    lines: [
      '- Toyota develops JIT manufacturing',
      '  principles, later adopted by HP',
    ],
    accentColor: '#155E75',
    context:
      'Just-in-Time reduced waste and cycle time, forming the lean foundation adopted by modern Agile and continuous delivery pipelines.',
  },
];

export const ProductRolesView: React.FC<ProductRolesViewProps> = ({
  project,
  screenshotMode,
  onToggleScreenshotMode,
}) => {
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('both');
  const [activeSection, setActiveSection] = useState<SectionTab>('comparison');
  const [selectedMilestoneId, setSelectedMilestoneId] = useState<string>('2001');

  const activeMilestone =
    HISTORY_MILESTONES.find((m) => m.id === selectedMilestoneId) ??
    HISTORY_MILESTONES[2];

  return (
    <div className="h-full overflow-y-auto bg-white">
      <div className="max-w-6xl mx-auto px-5 py-3.5 space-y-4">
        {/* Compact Header + Section Switcher */}
        <div className="space-y-2.5 pb-2.5 border-b border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                Product Manager vs. Product Owner &amp; Agile History
              </h1>
              <p className="text-xs text-slate-500">
                Role clarity, evolution timeline, interview insights, and launch stages for {project.repoName}.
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

          {/* Clickable Section Tabs so every section opens right at the top of the page */}
          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: 'comparison', label: 'PM vs PO' },
                { id: 'history', label: 'History (1931–2001)' },
                { id: 'interview', label: 'First Week Interview' },
                { id: 'stages', label: 'PoC / Prototype / MVP / MMP' },
                { id: 'all', label: 'All Sections' },
              ] as { id: SectionTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md border whitespace-nowrap transition-colors ${
                  activeSection === tab.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Section 1: Product Manager vs Product Owner Table */}
        {(activeSection === 'comparison' || activeSection === 'all') && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Role Comparison: Product Manager vs. Product Owner
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                How strategic discovery connects with day-to-day sprint execution.
              </p>
            </div>
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs">
              {(
                [
                  { id: 'both', label: 'Compare Both' },
                  { id: 'pm', label: 'Product Manager' },
                  { id: 'po', label: 'Product Owner' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRoleFilter(opt.id)}
                  className={`px-3 py-1 rounded font-medium transition-colors ${
                    roleFilter === opt.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-800">
                  {(roleFilter === 'both' || roleFilter === 'pm') && (
                    <th className="px-6 py-3.5 w-1/2 border-r border-slate-200 last:border-r-0">
                      <span className="inline-flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-sky-600" />
                        Product Manager
                      </span>
                    </th>
                  )}
                  {(roleFilter === 'both' || roleFilter === 'po') && (
                    <th className="px-6 py-3.5 w-1/2">
                      <span className="inline-flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-800" />
                        Product Owner
                      </span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {PM_VS_PO_ROWS.map((row, idx) => (
                  <tr
                    key={idx}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    {(roleFilter === 'both' || roleFilter === 'pm') && (
                      <td className="px-6 py-4 text-slate-800 font-medium border-r border-slate-100 last:border-r-0">
                        {row.productManager}
                      </td>
                    )}
                    {(roleFilter === 'both' || roleFilter === 'po') && (
                      <td className="px-6 py-4 text-slate-700">
                        {row.productOwner}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        )}

        {/* Section 2: Evolution / History Concentric Cyan Rings Diagram */}
        {(activeSection === 'history' || activeSection === 'all') && (
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-6 pt-5 pb-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                History of Product Management &amp; Agile (1931–2001)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any milestone node or timeline pill to inspect its impact on
                modern software delivery.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {HISTORY_MILESTONES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMilestoneId(m.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold border transition-colors ${
                    selectedMilestoneId === m.id
                      ? 'bg-sky-700 text-white border-sky-700'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-sky-50 hover:text-sky-800'
                  }`}
                >
                  {m.year}
                </button>
              ))}
            </div>
          </div>

          <div className="px-4 py-6 flex flex-col items-center bg-gradient-to-b from-white to-sky-50/30">
            <svg
              viewBox="0 0 920 580"
              className="w-full max-w-[900px] h-auto select-none"
              aria-label="Concentric radial timeline showing the evolution from McElroy 1931 brand men memo, Toyota JIT late 1940s, Toyota Kanban 1953, HP 1943-1993 growth, to the 2001 Agile Manifesto"
            >
              <defs>
                <linearGradient id="pmOuterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.95" />
                  <stop offset="52%" stopColor="#38BDF8" stopOpacity="0.92" />
                  <stop offset="100%" stopColor="#5BB8D5" stopOpacity="0.95" />
                </linearGradient>
                <linearGradient id="pmMidWave" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.38" />
                  <stop offset="100%" stopColor="#0284C7" stopOpacity="0.28" />
                </linearGradient>
                <linearGradient id="pmInnerWave" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#A5F3FC" stopOpacity="0.55" />
                </linearGradient>
                <clipPath id="pmRingClip">
                  <circle cx="356" cy="318" r="272" />
                </clipPath>
              </defs>

              {/* Outer dashed halo ring */}
              <circle
                cx="356"
                cy="318"
                r="312"
                fill="none"
                stroke="#BAE6FD"
                strokeWidth="12"
                strokeDasharray="6 8"
                opacity="0.7"
              />

              {/* Main layered cyan/blue sphere */}
              <g clipPath="url(#pmRingClip)">
                <circle cx="356" cy="318" r="272" fill="url(#pmOuterGrad)" />
                {/* Organic translucent wave overlays matching screenshot feel */}
                <path
                  d="M60,240 C190,170 330,310 470,220 C560,165 640,210 660,260 L660,620 L60,620 Z"
                  fill="url(#pmMidWave)"
                />
                <path
                  d="M40,420 C160,340 290,480 430,390 C520,335 610,370 660,330 L660,620 L40,620 Z"
                  fill="url(#pmInnerWave)"
                />
                <path
                  d="M90,140 C220,75 340,185 480,120 C560,85 620,115 660,150 L660,320 C540,260 440,360 300,280 C180,215 110,290 60,260 Z"
                  fill="#E0F2FE"
                  opacity="0.28"
                />

                {/* Concentric soft ring highlights */}
                <circle cx="356" cy="318" r="160" fill="#E0F2FE" opacity="0.28" />
                <circle cx="356" cy="318" r="52" fill="#ECFEFF" opacity="0.45" />
                <circle cx="356" cy="318" r="24" fill="#F0F9FF" opacity="0.65" />
              </g>

              {/* Thin leader lines & milestone markers */}
              {HISTORY_MILESTONES.map((m) => {
                const isSelected = m.id === selectedMilestoneId;
                return (
                  <g
                    key={m.id}
                    onClick={() => setSelectedMilestoneId(m.id)}
                    className="cursor-pointer"
                  >
                    <polyline
                      points={`${m.dotX},${m.dotY} ${m.elbowX},${m.elbowY} ${m.lineEndX},${m.elbowY}`}
                      fill="none"
                      stroke={isSelected ? '#0C4A6E' : '#334155'}
                      strokeWidth={isSelected ? '1.8' : '1.1'}
                      opacity={isSelected ? 1 : 0.72}
                    />
                    {/* Halo pulse ring on active node */}
                    {isSelected && (
                      <circle
                        cx={m.dotX}
                        cy={m.dotY}
                        r="11"
                        fill="#0284C7"
                        opacity="0.28"
                      />
                    )}
                    <circle
                      cx={m.dotX}
                      cy={m.dotY}
                      r={isSelected ? '6' : '4.5'}
                      fill="#1E3A5F"
                      stroke="#FFFFFF"
                      strokeWidth={isSelected ? '2' : '0'}
                    />
                    {/* Year Heading */}
                    <text
                      x={m.labelX}
                      y={m.labelY + 4}
                      fontSize={isSelected ? '15.5' : '14.5'}
                      fontWeight="700"
                      fill={isSelected ? '#0C4A6E' : '#1E293B'}
                      fontFamily="system-ui, -apple-system, sans-serif"
                    >
                      {m.year}
                    </text>
                    {/* Milestone body lines */}
                    {m.lines.map((line, i) => (
                      <text
                        key={i}
                        x={m.labelX}
                        y={m.labelY + 23 + i * 17}
                        fontSize="12.5"
                        fontWeight={isSelected ? '500' : '400'}
                        fill={isSelected ? '#0F172A' : '#334155'}
                        fontFamily="system-ui, -apple-system, sans-serif"
                      >
                        {line}
                      </text>
                    ))}
                  </g>
                );
              })}
            </svg>

            {/* Active Milestone Context Strip */}
            <div className="mt-2 w-full max-w-3xl rounded-lg border border-sky-200 bg-white px-5 py-3.5 flex flex-wrap sm:flex-nowrap items-start gap-4 shadow-xs">
              <span
                className="shrink-0 px-2.5 py-1 rounded font-mono text-xs font-bold text-white"
                style={{ backgroundColor: activeMilestone.accentColor }}
              >
                {activeMilestone.year}
              </span>
              <div className="space-y-1 text-xs">
                <div className="font-semibold text-slate-900">
                  {activeMilestone.description}
                </div>
                <p className="text-slate-600 leading-relaxed">
                  {activeMilestone.context}
                </p>
              </div>
            </div>
          </div>
        </section>
        )}

        {/* Section 3: PM First-Week Interview Question Showcase */}
        {(activeSection === 'interview' || activeSection === 'all') && (
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 bg-gradient-to-r from-slate-900 to-blue-950 text-white space-y-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
              <MessageSquareQuote className="w-3.5 h-3.5" />
              Product Manager Interview Spotlight
            </div>
            <h2 className="text-base sm:text-lg font-semibold leading-snug">
              Here&apos;s my new favorite interview question for product managers:
              &ldquo;How would you spend your first week on the job here?&rdquo;
            </h2>
            <p className="text-xs text-slate-300">
              And here are some of the answers I&apos;ve gotten:
            </p>
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                pillar: 'Technical Depth',
                day: 'Day 1',
                icon: Cpu,
                accent: 'bg-sky-50 text-sky-800 border-sky-200',
                quote:
                  '"Hunker down and study the platform and architecture."',
                signal:
                  'Signals curiosity about system constraints, debt, and API design before proposing solutions.',
              },
              {
                pillar: 'Stakeholder Alignment',
                day: 'Day 2',
                icon: Users,
                accent: 'bg-indigo-50 text-indigo-800 border-indigo-200',
                quote:
                  '"Probably call a few meetings with the team and figure out who my stakeholders are."',
                signal:
                  'Clarifies decision rights, internal dependencies, and cross-team communication channels early.',
              },
              {
                pillar: 'Team Relationships',
                day: 'Day 3',
                icon: HeartHandshake,
                accent: 'bg-emerald-50 text-emerald-800 border-emerald-200',
                quote:
                  '"Build relationships with the developers and designers. Take them to lunch. Buy them a few beers."',
                signal:
                  'Invests in psychological safety and strong triad trust with Make partners (Dev & Design).',
              },
              {
                pillar: 'Data & Analytics',
                day: 'Day 4',
                icon: BarChart3,
                accent: 'bg-amber-50 text-amber-800 border-amber-200',
                quote:
                  '"Dig through the data. Start looking at what analytics are in place."',
                signal:
                  'Establishes quantitative baselines for funnel health, velocity, and product success metrics.',
              },
              {
                pillar: 'Customer Discovery',
                day: 'Day 5',
                icon: MessageCircle,
                accent: 'bg-violet-50 text-violet-800 border-violet-200',
                quote:
                  '"Talk to your best customers and ask them about what they like about the product."',
                signal:
                  'Surfaces core value propositions directly from power users to protect what already works.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.day}
                  className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 flex flex-col gap-3 hover:border-blue-300 hover:bg-white transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${item.accent}`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {item.pillar}
                    </span>
                    <span className="font-mono text-[10.5px] font-semibold text-slate-400">
                      {item.day}
                    </span>
                  </div>
                  <blockquote className="text-[13px] font-semibold text-slate-900 leading-relaxed flex-1">
                    {item.quote}
                  </blockquote>
                  <p className="text-[11.5px] text-slate-600 leading-relaxed pt-2 border-t border-slate-200/70">
                    {item.signal}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
        )}

        {/* Section 4: MVP vs. Prototype vs. Proof of Concept vs. MMP */}
        {(activeSection === 'stages' || activeSection === 'all') && (
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                MVP vs. Prototype vs. Proof of Concept vs. MMP
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                How validation evolves from technical feasibility to marketable
                release for <span className="font-mono">{project.repoName}</span>.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                1. PoC
              </span>
              <span className="text-slate-300">→</span>
              <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800">
                2. Prototype
              </span>
              <span className="text-slate-300">→</span>
              <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                3. MVP
              </span>
              <span className="text-slate-300">→</span>
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                4. MMP
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-[13px] min-w-[740px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold text-xs">
                  <th className="px-5 py-3 w-44">Stage</th>
                  <th className="px-5 py-3">What it tests</th>
                  <th className="px-5 py-3 w-56">Who usually sees it</th>
                  <th className="px-5 py-3">Example</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  {
                    stage: 'Proof of concept',
                    badge: 'bg-slate-100 text-slate-800 border-slate-200',
                    tests: 'Whether an idea or technology is feasible',
                    who: 'Internal teams or stakeholders',
                    example: 'Testing whether an integration can work',
                    projectFit: `Spike in ${project.repoName}: verifying persistent storage survives container restarts.`,
                  },
                  {
                    stage: 'Prototype',
                    badge: 'bg-sky-50 text-sky-800 border-sky-200',
                    tests: 'How a product or feature might look or function',
                    who: 'Internal teams, users, or stakeholders',
                    example: 'Clickable wireframe of a new app flow',
                    projectFit: `Interactive Kanban & Jira Product Discovery workflow walkthrough before backend API wiring.`,
                  },
                  {
                    stage: 'MVP',
                    badge: 'bg-blue-50 text-blue-800 border-blue-200',
                    tests:
                      'Whether a usable product solves a real customer problem',
                    who: 'Early users or customers',
                    example: 'A basic version of a product with core functionality',
                    projectFit: `Release v1.0 of the counter service with core CRUD endpoints deployed over HTTPS.`,
                  },
                  {
                    stage: 'MMP',
                    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
                    tests:
                      'Whether a product is ready to be marketed and sold more broadly',
                    who: 'Target market or customer segment',
                    example:
                      'A polished release with the minimum marketable feature set',
                    projectFit: `Release v1.1+ with CI/CD, security checks, docs, monitoring, and full Jira delivery readiness.`,
                  },
                ].map((row) => (
                  <tr
                    key={row.stage}
                    className="hover:bg-slate-50/70 transition-colors align-top"
                  >
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-md border text-xs font-semibold ${row.badge}`}
                      >
                        {row.stage}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-slate-800 font-medium">
                      {row.tests}
                    </td>
                    <td className="px-5 py-4 text-slate-600">{row.who}</td>
                    <td className="px-5 py-4 space-y-1">
                      <div className="text-slate-800">{row.example}</div>
                      <div className="text-[11px] text-slate-500">
                        In this project: {row.projectFit}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        )}
      </div>
    </div>
  );
};
