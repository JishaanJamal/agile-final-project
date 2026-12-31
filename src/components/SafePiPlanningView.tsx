import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Compass,
  Grid3x3,
  Image as ImageIcon,
  Kanban,
  Layers,
  LayoutGrid,
  Plus,
  RefreshCcw,
  ShieldAlert,
  Target,
  Trash2,
  Users,
} from 'lucide-react';
import { ProjectState } from '../types/agile';
import {
  appendAuditEvent,
  safeJsonParse,
  sanitizePlainText,
} from '../utils/security';
import {
  SafePiObjectivesView,
  SafePortfolioKanbanView,
  SafeProgramBoardView,
  SafeWsjfPrioritizerView,
} from './SafeEnterpriseModules';
import {
  RoamCategory,
  SafeRiskItem,
  SafeRiskMatrix,
  getRiskScoreMeta,
} from './SafeRiskMatrix';

type SafeTab =
  | 'all'
  | 'levels-rte'
  | 'pre-pi'
  | 'event'
  | 'post-end'
  | 'roam-vote'
  | 'risk-matrix'
  | 'program-board'
  | 'objectives'
  | 'wsjf'
  | 'portfolio'
  | 'poster';

interface SafePersistedState {
  prePiChecks: Record<string, boolean>;
  risks: SafeRiskItem[];
  votes: Record<number, number>; // 1..5 -> count
}

const STORAGE_KEY = 'safe-pi-planning-state-v1';

const DEFAULT_SAFE_STATE: SafePersistedState = {
  prePiChecks: {
    'Strategic themes defined': true,
    'Product vision aligned': true,
    'Features prioritized & refined': true,
    'Acceptance criteria defined': false,
    'Dependencies identified': true,
    'Team Readiness confirmed': false,
  },
  risks: [
    {
      id: 'risk-1',
      title: 'External API rate limits during peak counter load',
      category: 'M',
      owner: 'System Architect',
      likelihood: 4,
      impact: 4,
    },
    {
      id: 'risk-2',
      title: 'Shared QA staging environment contention in Iteration 2',
      category: 'O',
      owner: 'Scrum Master',
      likelihood: 4,
      impact: 3,
    },
    {
      id: 'risk-3',
      title: 'Legacy schema migration script already verified',
      category: 'R',
      owner: 'Backend Lead',
      likelihood: 2,
      impact: 3,
    },
    {
      id: 'risk-4',
      title: 'Low-priority browser IE fallback omitted from PI scope',
      category: 'A',
      owner: 'Business Owner',
      likelihood: 1,
      impact: 2,
    },
  ],
  votes: { 1: 0, 2: 0, 3: 2, 4: 5, 5: 3 },
};

function loadSafeState(): SafePersistedState {
  try {
    const parsed = safeJsonParse<Partial<SafePersistedState> | null>(
      localStorage.getItem(STORAGE_KEY),
      null
    );
    if (!parsed || typeof parsed !== 'object') return DEFAULT_SAFE_STATE;
    const defaultScores: Record<string, { likelihood: number; impact: number }> = {
      'risk-1': { likelihood: 4, impact: 4 },
      'risk-2': { likelihood: 4, impact: 3 },
      'risk-3': { likelihood: 2, impact: 3 },
      'risk-4': { likelihood: 1, impact: 2 },
    };
    const risks = Array.isArray(parsed.risks)
      ? parsed.risks.map((r) => ({
          ...r,
          likelihood: r.likelihood ?? defaultScores[r.id]?.likelihood ?? 3,
          impact: r.impact ?? defaultScores[r.id]?.impact ?? 3,
        }))
      : DEFAULT_SAFE_STATE.risks;
    return {
      prePiChecks: parsed.prePiChecks ?? DEFAULT_SAFE_STATE.prePiChecks,
      risks,
      votes: parsed.votes ?? DEFAULT_SAFE_STATE.votes,
    };
  } catch {
    return DEFAULT_SAFE_STATE;
  }
}

const LIFECYCLE_PHASES: {
  id: string;
  title: string;
  subtitle: string;
  bg: string;
  targetTab: SafeTab;
}[] = [
  {
    id: 'pre-pi',
    title: 'PRE-PI',
    subtitle: '(Prepare)',
    bg: 'bg-[#005587]',
    targetTab: 'pre-pi',
  },
  {
    id: 'event',
    title: 'PI PLANNING EVENT',
    subtitle: '(Align & Plan)',
    bg: 'bg-[#0D7A5F]',
    targetTab: 'event',
  },
  {
    id: 'post-pi',
    title: 'POST-PI',
    subtitle: '(Execute)',
    bg: 'bg-[#D96B00]',
    targetTab: 'post-end',
  },
  {
    id: 'end-pi',
    title: 'END OF PI',
    subtitle: '(Inspect & Adapt)',
    bg: 'bg-[#5B2C82]',
    targetTab: 'post-end',
  },
  {
    id: 'repeat',
    title: 'Repeat for Next PI',
    subtitle: '(Continuous Flow)',
    bg: 'bg-[#1F5A9E]',
    targetTab: 'all',
  },
];

const SAFE_LEVELS = [
  {
    title: 'PORTFOLIO LEVEL',
    subtitle: 'Strategy & Investment',
    roles: 'LPM, Epic Owners, Business Owners',
    accent: 'border-l-blue-700 bg-blue-50/40',
    badge: 'bg-blue-100 text-blue-900',
    points: [
      'Set strategic themes',
      'Fund value streams',
      'Provide economic guardrails',
      'Participate in Pre-PI and Day 1',
      'Validate alignment to portfolio priorities and OKRs',
    ],
  },
  {
    title: 'PROGRAM LEVEL (ART)',
    subtitle: 'Align & Deliver',
    roles: 'RTE, Product Mgmt, System Architect, Business Owners',
    accent: 'border-l-teal-700 bg-teal-50/40',
    badge: 'bg-teal-100 text-teal-900',
    points: [
      'Facilitate PI Planning (RTE)',
      'Provide product vision & priorities',
      'Define and refine features',
      'Provide architecture vision',
      'Manage dependencies & risks',
      'Create the initial program plan',
      'Present plan and risks',
      'Assign business value to PI objectives',
    ],
  },
  {
    title: 'TEAM LEVEL',
    subtitle: 'Execute',
    roles: 'Agile Teams · Scrum Master, Developers, QA, UX',
    accent: 'border-l-indigo-700 bg-indigo-50/40',
    badge: 'bg-indigo-100 text-indigo-900',
    points: [
      'Break down features to stories',
      'Identify dependencies',
      'Define team PI objectives',
    ],
  },
];

const RTE_COLUMNS = [
  {
    id: 'before',
    title: 'BEFORE PI',
    headerBg: 'bg-[#005587]',
    items: [
      'Create PI calendar & agenda',
      'Drive ART readiness',
      'Facilitate preparation meetings',
      'Coordinate stakeholders',
      'Ensure content & logistics',
      'Identify and pre-empt risks & dependencies',
      'Coach teams and SMEs',
    ],
  },
  {
    id: 'during',
    title: 'DURING PI',
    headerBg: 'bg-[#0D7A5F]',
    items: [
      'Master facilitator',
      'Timebox and flow',
      'Ensure alignment across levels',
      'Facilitate dependency resolution',
      'Lead ROAM session',
      'Manage conflicts',
      'Drive confidence vote',
      'Capture program board and commitments',
    ],
  },
  {
    id: 'after',
    title: 'AFTER PI',
    headerBg: 'bg-[#D96B00]',
    items: [
      'Publish PI artifacts',
      'Ensure plans are in tools (Jira/ADO etc.)',
      'Set up Scrum of Scrums and ART syncs',
      'Track execution, risks, dependencies',
      'Remove impediments',
      'Monitor metrics (flow, PI objectives)',
      'Coach and drive continuous improvement',
    ],
  },
  {
    id: 'end',
    title: 'END OF PI',
    headerBg: 'bg-[#5B2C82]',
    items: [
      'Facilitate System Demo',
      'Facilitate Inspect & Adapt',
      'Review metrics and outcomes',
      'Identify improvement items',
      'Create and prioritize improvement backlog',
      'Ensure learning is captured and applied to next PI',
      'Coach and drive continuous improvement',
    ],
  },
];

const PRE_PI_CHECKLIST_GROUPS = [
  [
    'Strategic themes defined',
    'Product vision aligned',
    'Roadmap updated',
  ],
  [
    'Features prioritized & refined',
    'Features sized',
    'Program backlog identified',
  ],
  [
    'Acceptance criteria defined',
    'Dependencies identified',
    'Program backlog refined',
  ],
  [
    'Team Readiness confirmed',
    'Venue / virtual setup ready',
    'Collaboration rooms booked',
  ],
];

const DAY_1_AGENDA = [
  {
    session: '1. Welcome & Introduction',
    ledBy: 'RTE',
    purpose: 'Agenda, goals, planning rules',
  },
  {
    session: '2. Business Context',
    ledBy: 'Executives / Business Owners',
    purpose: 'Strategy, market, current state, objectives',
  },
  {
    session: '3. Product Vision',
    ledBy: 'Product Management',
    purpose: 'Roadmap, value, upcoming features',
  },
  {
    session: '4. Architecture Vision',
    ledBy: 'System Architect',
    purpose: 'Technical strategy, enablers, constraints',
  },
  {
    session: '5. Planning Context',
    ledBy: 'RTE',
    purpose: 'Capacity, planning rules, confidence vote',
  },
  {
    session: '6. Team Breakout #1',
    ledBy: 'Agile Teams',
    purpose:
      'Plan iterations, create stories, draft PI objectives, identify dependencies & risks',
  },
  {
    session: '7. Management Review',
    ledBy: 'RTE, PM, Architects, BOs',
    purpose: 'Resolve conflicts, rebalance scope, address dependencies',
  },
];

const DAY_2_AGENDA = [
  {
    session: '1. Team Breakout #2',
    ledBy: 'Agile Teams',
    purpose:
      'Finalize plans, update stories, resolve dependencies, finalize PI objectives',
  },
  {
    session: '2. Final Plan Review (Team Presentations)',
    ledBy: 'Teams',
    purpose: 'PI objectives, dependencies, risks',
  },
  {
    session: '3. ROAM Risks',
    ledBy: 'RTE',
    purpose: 'Resolve, Own, Accept, Mitigate',
  },
  {
    session: '4. Business Value Assignment',
    ledBy: 'Business Owners',
    purpose: 'Assign business value (e.g., 1–10)',
  },
  {
    session: '5. Confidence Vote',
    ledBy: 'All',
    purpose: 'Teams vote (1–5). Rework if low.',
  },
  {
    session: '6. Final Remarks',
    ledBy: 'Executives / RTE',
    purpose: 'Confirm commitments and next steps',
  },
];

const KEY_OUTPUTS = [
  { title: 'Program Board', detail: 'Features, milestones, dependencies' },
  { title: 'PI Objectives', detail: 'Committed & Stretch' },
  { title: 'Team Plans', detail: 'Iterations & stories' },
  { title: 'Risk Register', detail: 'Categorized with ROAM' },
  { title: 'Business Value', detail: 'Per objective / feature' },
  { title: 'Confidence Vote Results', detail: 'Team alignment (1–5)' },
  { title: 'Updated Program Backlog', detail: 'Refined & sequenced' },
  { title: 'Alignment & Commitment', detail: 'Shared ART agreement' },
];

const POST_PI_COLUMNS = [
  {
    title: 'Week 1',
    items: [
      'Publish PI artifacts',
      'Update tools (Jira/ADO etc.)',
      'Communicate plan to broader stakeholders',
      'Set up ART syncs and SoS',
    ],
  },
  {
    title: 'Ongoing (Every Iteration)',
    items: [
      'Facilitate Scrum of Scrums',
      'Track dependencies & risks',
      'Remove impediments',
      'Monitor PI objective progress',
      'Share progress with stakeholders',
    ],
  },
  {
    title: 'ART Syncs',
    items: [
      'Scrum of Scrums (weekly)',
      'PO Sync (regular)',
      'Architect Sync (regular)',
      'Leadership Sync (regular)',
    ],
  },
  {
    title: 'Key Metrics to Monitor',
    items: [
      'PI objective achievement',
      'Predictability measure',
      'Flow / Cycle time',
      'Dependency aging',
      'Impediment resolution time',
      'Quality / Defects & Team health',
    ],
  },
];

const END_PI_COLUMNS = [
  {
    title: 'System Demo',
    headerBg: 'bg-[#005587]',
    items: [
      'Integrated solution demonstration',
      'Showcase completed features',
      'Get stakeholder feedback',
      'Validate business value',
    ],
  },
  {
    title: 'Inspect & Adapt (I&A)',
    headerBg: 'bg-[#5B2C82]',
    items: [
      'Quantitative review (metrics)',
      'Qualitative review (retrospective)',
      'Root cause analysis (5 Whys)',
      'Create improvement backlog',
      'Prioritize and assign actions',
      'Capture and apply learnings for next PI',
    ],
  },
];

const ROAM_META: Record<
  RoamCategory,
  { name: string; desc: string; bg: string; border: string; text: string; pill: string }
> = {
  R: {
    name: 'Resolved',
    desc: 'Risk is already solved',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    text: 'text-emerald-900',
    pill: 'bg-emerald-600 text-white',
  },
  O: {
    name: 'Owned',
    desc: 'Someone owns mitigation',
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    text: 'text-blue-900',
    pill: 'bg-blue-600 text-white',
  },
  A: {
    name: 'Accepted',
    desc: 'Business accepts the risk',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    text: 'text-amber-900',
    pill: 'bg-amber-500 text-white',
  },
  M: {
    name: 'Mitigated',
    desc: 'Plan exists to reduce impact',
    bg: 'bg-orange-50',
    border: 'border-orange-200',
    text: 'text-orange-900',
    pill: 'bg-orange-600 text-white',
  },
};

const CONFIDENCE_LEVELS = [
  { score: 1, label: 'No Confidence', bg: 'bg-rose-600' },
  { score: 2, label: 'Low', bg: 'bg-orange-500' },
  { score: 3, label: 'Moderate', bg: 'bg-amber-500' },
  { score: 4, label: 'High', bg: 'bg-lime-600' },
  { score: 5, label: 'Very High', bg: 'bg-emerald-600' },
];

const SUCCESS_FACTORS = [
  'Strong preparation and clear agenda',
  'Active participation from all levels',
  'Transparent communication',
  'Focus on business value',
  'Effective dependency and risk management',
  'Realistic commitments',
  'Continuous improvement mindset',
];

const GREAT_OUTCOMES = [
  'Aligned teams',
  'Clear goals & priorities',
  'Reliable delivery plans',
  'Higher predictability',
  'Faster time to market',
  'Greater business value',
];

interface SafePiPlanningViewProps {
  project: ProjectState;
  screenshotMode?: boolean;
  onToggleScreenshotMode?: () => void;
}

export const SafePiPlanningView: React.FC<SafePiPlanningViewProps> = ({
  project,
}) => {
  const [activeTab, setActiveTab] = useState<SafeTab>('all');
  const [safeState, setSafeState] = useState<SafePersistedState>(loadSafeState);
  const [newRiskTitle, setNewRiskTitle] = useState('');
  const [newRiskCategory, setNewRiskCategory] = useState<RoamCategory>('O');
  const [newRiskOwner, setNewRiskOwner] = useState(project.displayName);
  const [newRiskLikelihood, setNewRiskLikelihood] = useState(3);
  const [newRiskImpact, setNewRiskImpact] = useState(3);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(safeState));
    } catch {
      // ignore
    }
  }, [safeState]);

  const allChecklistItems = PRE_PI_CHECKLIST_GROUPS.flat();
  const checkedCount = allChecklistItems.filter(
    (item) => safeState.prePiChecks[item]
  ).length;
  const readinessPct = Math.round(
    (checkedCount / allChecklistItems.length) * 100
  );

  const voteStats = useMemo(() => {
    const total = [1, 2, 3, 4, 5].reduce(
      (sum, s) => sum + (safeState.votes[s] ?? 0),
      0
    );
    const weighted = [1, 2, 3, 4, 5].reduce(
      (sum, s) => sum + s * (safeState.votes[s] ?? 0),
      0
    );
    return {
      total,
      avg: total > 0 ? (weighted / total).toFixed(2) : '0.00',
    };
  }, [safeState.votes]);

  const toggleCheck = (item: string) => {
    setSafeState((prev) => ({
      ...prev,
      prePiChecks: {
        ...prev.prePiChecks,
        [item]: !prev.prePiChecks[item],
      },
    }));
  };

  const castVote = (score: number) => {
    setSafeState((prev) => ({
      ...prev,
      votes: {
        ...prev.votes,
        [score]: (prev.votes[score] ?? 0) + 1,
      },
    }));
  };

  const addRisk = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizePlainText(newRiskTitle.trim(), 140);
    if (!cleanTitle) return;
    const owner = sanitizePlainText(newRiskOwner.trim(), 80) || project.displayName;
    setSafeState((prev) => ({
      ...prev,
      risks: [
        {
          id: `risk-${Date.now()}`,
          title: cleanTitle,
          category: newRiskCategory,
          owner,
          likelihood: newRiskLikelihood,
          impact: newRiskImpact,
        },
        ...prev.risks,
      ],
    }));
    appendAuditEvent({
      category: 'safe',
      action: 'safe_risk_added',
      actor: project.displayName,
      detail: `Added risk "${cleanTitle}" (${newRiskCategory}, L${newRiskLikelihood}×I${newRiskImpact}).`,
    });
    setNewRiskTitle('');
  };

  const addRiskAtScore = (risk: Omit<SafeRiskItem, 'id'>) => {
    setSafeState((prev) => ({
      ...prev,
      risks: [
        {
          ...risk,
          id: `risk-${Date.now()}`,
          title: sanitizePlainText(risk.title.trim(), 140),
          owner: sanitizePlainText(risk.owner.trim(), 80) || project.displayName,
        },
        ...prev.risks,
      ],
    }));
    appendAuditEvent({
      category: 'safe',
      action: 'safe_risk_plotted',
      actor: project.displayName,
      detail: `Plotted risk "${risk.title}" at L${risk.likelihood ?? 3}×I${risk.impact ?? 3}.`,
    });
  };

  const updateRisk = (
    id: string,
    updates: Partial<Omit<SafeRiskItem, 'id'>>
  ) => {
    setSafeState((prev) => ({
      ...prev,
      risks: prev.risks.map((r) => (r.id === id ? { ...r, ...updates } : r)),
    }));
  };

  const updateRiskCategory = (id: string, category: RoamCategory) => {
    updateRisk(id, { category });
  };

  const deleteRisk = (id: string) => {
    setSafeState((prev) => ({
      ...prev,
      risks: prev.risks.filter((r) => r.id !== id),
    }));
  };

  const showLevelsRte = activeTab === 'all' || activeTab === 'levels-rte';
  const showPrePi = activeTab === 'all' || activeTab === 'pre-pi';
  const showEvent = activeTab === 'all' || activeTab === 'event';
  const showPostEnd = activeTab === 'all' || activeTab === 'post-end';
  const showRoamVote = activeTab === 'all' || activeTab === 'roam-vote';

  return (
    <div className="h-full overflow-y-auto bg-slate-50">
      <div className="max-w-[1440px] mx-auto px-4 py-3 space-y-3">
        {/* Hero Header */}
        <header className="rounded-xl bg-[#003366] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-white/15 font-mono text-[10px] font-bold uppercase tracking-wider">
                Scaled Agile Framework
              </span>
              <span className="font-mono text-[10.5px] text-sky-200">
                {project.repoName}
              </span>
            </div>
            <h1 className="mt-1 text-lg font-extrabold tracking-tight">
              SAFe PI Planning Cheat Sheet
            </h1>
            <p className="text-xs text-sky-100">
              Plan Together · Align for Value · Deliver with Confidence
            </p>
          </div>
          <div className="text-right text-[11px] font-semibold text-sky-100 bg-white/10 rounded-lg px-3 py-2 border border-white/15">
            <div>One ART. One Plan.</div>
            <div>Many Teams. Real Business Value.</div>
          </div>
        </header>

        {/* Lifecycle Phase Ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {LIFECYCLE_PHASES.map((phase) => (
            <button
              key={phase.id}
              type="button"
              onClick={() => setActiveTab(phase.targetTab)}
              className={`${phase.bg} text-white rounded-md px-3 py-2 text-left flex items-center justify-between gap-1 hover:opacity-95 transition-opacity`}
            >
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold leading-tight truncate">
                  {phase.title}
                </div>
                <div className="text-[10px] text-white/85 truncate">
                  {phase.subtitle}
                </div>
              </div>
              <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-80" />
            </button>
          ))}
        </div>

        {/* Compact Section Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'all', label: 'All Sections', icon: Layers },
                { id: 'levels-rte', label: 'Levels & RTE', icon: Compass },
                { id: 'pre-pi', label: `Pre-PI (${readinessPct}%)`, icon: ClipboardList },
                { id: 'event', label: '2-Day Event & Outputs', icon: Users },
                { id: 'post-end', label: 'Post-PI & I&A', icon: Target },
                { id: 'roam-vote', label: `ROAM & Vote (${voteStats.avg})`, icon: ShieldAlert },
                { id: 'risk-matrix', label: 'Risk Matrix', icon: Grid3x3 },
                { id: 'program-board', label: 'Program Board', icon: LayoutGrid },
                { id: 'objectives', label: 'PI Objectives', icon: Award },
                { id: 'wsjf', label: 'WSJF', icon: Calculator },
                { id: 'portfolio', label: 'Portfolio Kanban', icon: Kanban },
                { id: 'poster', label: 'Reference Image', icon: ImageIcon },
              ] as { id: SafeTab; label: string; icon: React.FC<{ className?: string }> }[]
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
          <span className="font-mono text-[11px] text-slate-500 px-2">
            Active PI: {project.sprint.title}
          </span>
        </div>

        {/* Reference Image View */}
        {activeTab === 'poster' && (
          <section className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col items-center gap-3">
            <div className="w-full flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Original SAFe PI Planning Cheat Sheet Reference
              </h2>
              <span className="text-xs text-slate-500">
                /assets/aistudio/image_91d9cb09.png
              </span>
            </div>
            <img
              src="/assets/aistudio/image_91d9cb09.png"
              alt="SAFe PI Planning Cheat Sheet Reference Poster"
              className="max-w-full rounded-lg border border-slate-200 shadow-sm"
            />
          </section>
        )}

        {/* SAFe Levels & RTE Role Grid */}
        {showLevelsRte && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            {/* Left: SAFe Levels */}
            <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1.5">
                SAFe Levels &amp; Key Involvement
              </h2>
              {SAFE_LEVELS.map((lvl) => (
                <div
                  key={lvl.title}
                  className={`rounded-lg border border-slate-200 border-l-4 p-2.5 space-y-1.5 ${lvl.accent}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-xs font-extrabold text-slate-900">
                      {lvl.title}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${lvl.badge}`}
                    >
                      {lvl.subtitle}
                    </span>
                  </div>
                  <div className="text-[10.5px] font-medium text-slate-600">
                    {lvl.roles}
                  </div>
                  <ul className="list-disc ml-4 space-y-0.5 text-[11px] text-slate-700">
                    {lvl.points.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Right: RTE Role & Responsibilities */}
            <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col gap-3">
              <div className="bg-amber-200/80 border border-amber-300 rounded-md px-3 py-1.5 text-center text-xs font-extrabold uppercase tracking-wider text-slate-900">
                RTE Role &amp; Responsibilities Throughout
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 flex-1">
                {RTE_COLUMNS.map((col) => (
                  <div
                    key={col.id}
                    className="rounded-lg border border-slate-200 overflow-hidden flex flex-col bg-white"
                  >
                    <div
                      className={`${col.headerBg} text-white px-2.5 py-1.5 text-center text-[11px] font-extrabold`}
                    >
                      {col.title}
                    </div>
                    <ul className="p-2.5 space-y-1.5 text-[11px] text-slate-700 flex-1">
                      {col.items.map((item) => (
                        <li key={item} className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-3 h-3 text-blue-600 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-2 text-center text-xs font-semibold italic text-slate-800">
                &ldquo;The RTE enables the ART to plan, execute, and continuously
                improve.&rdquo;
              </div>
            </div>
          </section>
        )}

        {/* PRE-PI Planning Interactive Readiness Checklist */}
        {showPrePi && (
          <section className="rounded-xl border border-rose-200 bg-rose-50/40 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  Pre-PI Planning (4–6 Weeks Before)
                </h2>
                <p className="text-[11px] text-slate-600">
                  Get ready for a successful PI Planning event — check off items live.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-28 h-2 rounded-full bg-rose-200 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-200"
                    style={{ width: `${readinessPct}%` }}
                  />
                </div>
                <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                  {checkedCount}/{allChecklistItems.length} ({readinessPct}%)
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {PRE_PI_CHECKLIST_GROUPS.map((group, gIdx) => (
                <div
                  key={gIdx}
                  className="rounded-lg bg-white border border-rose-200/80 p-2.5 space-y-1.5"
                >
                  {group.map((item) => {
                    const checked = Boolean(safeState.prePiChecks[item]);
                    return (
                      <label
                        key={item}
                        className="flex items-start gap-2 text-[11.5px] cursor-pointer text-slate-800"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCheck(item)}
                          className="mt-0.5 accent-emerald-600 rounded"
                        />
                        <span
                          className={
                            checked ? 'line-through text-slate-400' : ''
                          }
                        >
                          {item}
                        </span>
                      </label>
                    );
                  })}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* PI Planning 2-Day Event + Key Outputs */}
        {showEvent && (
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-3">
            <div className="xl:col-span-9 rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-200">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  PI Planning Event (Typically 2 Days)
                </h2>
                <span className="text-[11px] text-slate-500">
                  All Teams. One Room (Physical or Virtual). One Plan.
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {/* Day 1 */}
                <div className="rounded-lg border border-slate-200 overflow-hidden">
                  <div className="bg-[#005587] text-white px-3 py-1.5 text-center text-xs font-extrabold">
                    DAY 1 — ALIGN
                  </div>
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-2 py-1.5 font-semibold">Session</th>
                        <th className="px-2 py-1.5 font-semibold">Led By</th>
                        <th className="px-2 py-1.5 font-semibold">Purpose</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {DAY_1_AGENDA.map((row) => (
                        <tr key={row.session} className="hover:bg-blue-50/40">
                          <td className="px-2 py-1.5 font-semibold text-slate-900">
                            {row.session}
                          </td>
                          <td className="px-2 py-1.5 text-slate-600">
                            {row.ledBy}
                          </td>
                          <td className="px-2 py-1.5 text-slate-700">
                            {row.purpose}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Day 2 */}
                <div className="rounded-lg border border-slate-200 overflow-hidden">
                  <div className="bg-[#0D7A5F] text-white px-3 py-1.5 text-center text-xs font-extrabold">
                    DAY 2 — COMMIT
                  </div>
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-2 py-1.5 font-semibold">Session</th>
                        <th className="px-2 py-1.5 font-semibold">Led By</th>
                        <th className="px-2 py-1.5 font-semibold">Purpose</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {DAY_2_AGENDA.map((row) => (
                        <tr key={row.session} className="hover:bg-emerald-50/40">
                          <td className="px-2 py-1.5 font-semibold text-slate-900">
                            {row.session}
                          </td>
                          <td className="px-2 py-1.5 text-slate-600">
                            {row.ledBy}
                          </td>
                          <td className="px-2 py-1.5 text-slate-700">
                            {row.purpose}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Right: Key Outputs */}
            <div className="xl:col-span-3 rounded-xl border border-purple-200 bg-purple-50/40 overflow-hidden flex flex-col">
              <div className="bg-[#5B2C82] text-white px-3 py-2 text-center text-xs font-extrabold uppercase tracking-wider">
                Key Outputs
              </div>
              <div className="p-3 space-y-2 flex-1">
                {KEY_OUTPUTS.map((out) => (
                  <div
                    key={out.title}
                    className="rounded-md bg-white border border-purple-100 px-2.5 py-1.5"
                  >
                    <div className="text-[11.5px] font-bold text-slate-900">
                      {out.title}
                    </div>
                    <div className="text-[10.5px] text-slate-500">
                      {out.detail}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* POST-PI Planning + END OF PI (Inspect & Adapt) */}
        {showPostEnd && (
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-3">
            {/* Post-PI */}
            <div className="xl:col-span-7 rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 space-y-2.5">
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  Post-PI Planning (Execute the Plan)
                </h2>
                <p className="text-[11px] text-slate-600">
                  Turn plans into progress across every iteration.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {POST_PI_COLUMNS.map((col) => (
                  <div
                    key={col.title}
                    className="rounded-lg bg-white border border-amber-200/80 p-2.5 space-y-1.5"
                  >
                    <div className="text-[11px] font-bold text-amber-900 border-b border-amber-100 pb-1">
                      {col.title}
                    </div>
                    <ul className="space-y-1 text-[11px] text-slate-700">
                      {col.items.map((item) => (
                        <li key={item} className="flex items-start gap-1">
                          <CheckCircle2 className="w-3 h-3 text-amber-600 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>

            {/* End of PI (Inspect & Adapt) */}
            <div className="xl:col-span-5 rounded-xl border border-purple-200 bg-purple-50/40 p-3.5 space-y-2.5">
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  End of PI (Inspect &amp; Adapt)
                </h2>
                <p className="text-[11px] text-slate-600">
                  Reflect. Learn. Improve.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {END_PI_COLUMNS.map((col) => (
                  <div
                    key={col.title}
                    className="rounded-lg border border-slate-200 bg-white overflow-hidden"
                  >
                    <div
                      className={`${col.headerBg} text-white px-2.5 py-1.5 text-center text-[11px] font-extrabold`}
                    >
                      {col.title}
                    </div>
                    <ul className="p-2.5 space-y-1 text-[11px] text-slate-700">
                      {col.items.map((item) => (
                        <li key={item} className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-3 h-3 text-purple-600 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Bottom Row: ROAM Risk Categories + Interactive Confidence Vote + Success Factors + Outcomes */}
        {showRoamVote && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            {/* ROAM Risk Categories + Live Register */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  ROAM Risk Categories &amp; Live Register
                </h2>
                <span className="font-mono text-[11px] text-slate-500">
                  {safeState.risks.length} risks
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['R', 'O', 'A', 'M'] as RoamCategory[]).map((code) => {
                  const meta = ROAM_META[code];
                  const count = safeState.risks.filter(
                    (r) => r.category === code
                  ).length;
                  return (
                    <div
                      key={code}
                      className={`rounded-lg border p-2 text-center ${meta.bg} ${meta.border}`}
                    >
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${meta.pill}`}
                      >
                        {code} · {meta.name}
                      </span>
                      <div className={`mt-1 text-[10px] ${meta.text}`}>
                        {meta.desc}
                      </div>
                      <div className="mt-1 font-mono text-sm font-extrabold text-slate-900">
                        {count}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Add Risk */}
              <form onSubmit={addRisk} className="flex flex-wrap gap-1.5">
                <input
                  type="text"
                  value={newRiskTitle}
                  onChange={(e) => setNewRiskTitle(e.target.value)}
                  placeholder="Add PI risk or dependency..."
                  className="flex-1 min-w-[160px] px-2.5 py-1 text-xs border border-slate-300 rounded-md"
                />
                <select
                  value={newRiskCategory}
                  onChange={(e) =>
                    setNewRiskCategory(e.target.value as RoamCategory)
                  }
                  aria-label="ROAM category"
                  className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="R">R - Resolved</option>
                  <option value="O">O - Owned</option>
                  <option value="A">A - Accepted</option>
                  <option value="M">M - Mitigated</option>
                </select>
                <input
                  type="text"
                  value={newRiskOwner}
                  onChange={(e) => setNewRiskOwner(e.target.value)}
                  placeholder="Owner"
                  className="w-28 px-2 py-1 text-xs border border-slate-300 rounded-md"
                />
                <select
                  value={newRiskLikelihood}
                  onChange={(e) => setNewRiskLikelihood(Number(e.target.value))}
                  aria-label="Risk likelihood"
                  title="Likelihood (1-5)"
                  className="px-1.5 py-1 text-xs border border-slate-300 rounded-md bg-white font-mono"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      L{n}
                    </option>
                  ))}
                </select>
                <select
                  value={newRiskImpact}
                  onChange={(e) => setNewRiskImpact(Number(e.target.value))}
                  aria-label="Risk impact"
                  title="Impact (1-5)"
                  className="px-1.5 py-1 text-xs border border-slate-300 rounded-md bg-white font-mono"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      I{n}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </form>

              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {safeState.risks.map((r) => {
                  const l = r.likelihood ?? 3;
                  const imp = r.impact ?? 3;
                  const score = l * imp;
                  const scoreMeta = getRiskScoreMeta(score);
                  return (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-slate-200 bg-slate-50 text-[11px]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-slate-900 truncate">
                          {r.title}
                        </div>
                        <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
                          <span>Owner: {r.owner}</span>
                          <span
                            className={`px-1 rounded font-mono text-[9.5px] font-bold ${scoreMeta.badge}`}
                          >
                            L{l}×I{imp}={score}
                          </span>
                        </div>
                      </div>
                      <select
                        value={r.category ?? 'O'}
                        onChange={(e) =>
                          updateRiskCategory(r.id, e.target.value as RoamCategory)
                        }
                        aria-label={`Category for ${r.title}`}
                        className="px-1.5 py-0.5 text-[10.5px] font-bold rounded border border-slate-300 bg-white"
                      >
                        <option value="R">R</option>
                        <option value="O">O</option>
                        <option value="A">A</option>
                        <option value="M">M</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => deleteRisk(r.id)}
                        aria-label={`Delete ${r.title}`}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Interactive Confidence Vote (1-5) */}
            <div className="lg:col-span-3 rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                    Confidence Vote
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      setSafeState((prev) => ({
                        ...prev,
                        votes: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
                      }))
                    }
                    title="Reset votes"
                    className="p-1 text-slate-400 hover:text-slate-700"
                  >
                    <RefreshCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Are we confident we can achieve our PI objectives? Click to vote:
                </p>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {CONFIDENCE_LEVELS.map((lvl) => (
                  <button
                    key={lvl.score}
                    type="button"
                    onClick={() => castVote(lvl.score)}
                    className="flex flex-col items-center gap-1 group"
                  >
                    <span
                      className={`w-10 h-10 rounded-full ${lvl.bg} text-white font-extrabold text-sm flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform`}
                    >
                      {lvl.score}
                    </span>
                    <span className="text-[9.5px] font-semibold text-slate-600 text-center leading-tight">
                      {lvl.label}
                    </span>
                    <span className="font-mono text-[10.5px] font-bold text-slate-900">
                      {safeState.votes[lvl.score] ?? 0}
                    </span>
                  </button>
                ))}
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-slate-600">ART Average</span>
                <span className="font-mono font-extrabold text-slate-900">
                  {voteStats.avg} / 5.0 ({voteStats.total} votes)
                </span>
              </div>
            </div>

            {/* Success Factors & Outcomes */}
            <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-emerald-700" />
                  Success Factors
                </h2>
                <ul className="space-y-1 text-[11px] text-slate-700">
                  {SUCCESS_FACTORS.map((f) => (
                    <li key={f} className="flex items-start gap-1.5">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-sky-200 bg-sky-50/40 p-3.5 space-y-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-sky-900">
                  A Great PI Planning Leads To…
                </h2>
                <ul className="space-y-1 text-[11px] text-slate-700">
                  {GREAT_OUTCOMES.map((o) => (
                    <li key={o} className="flex items-start gap-1.5">
                      <CheckCircle2 className="w-3 h-3 text-sky-600 shrink-0 mt-0.5" />
                      <span>{o}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        )}

        {/* Qualitative Risk Assessment Matrix (shown in All Sections, ROAM & Vote, and dedicated Risk Matrix tab) */}
        {(showRoamVote || activeTab === 'risk-matrix') && (
          <SafeRiskMatrix
            risks={safeState.risks}
            onUpdateRisk={updateRisk}
            onAddRiskAtScore={addRiskAtScore}
            onDeleteRisk={deleteRisk}
            defaultOwner={project.displayName}
          />
        )}

        {/* SAFe 6.0 Enterprise Modules */}
        {activeTab === 'program-board' && (
          <SafeProgramBoardView project={project} />
        )}
        {activeTab === 'objectives' && (
          <SafePiObjectivesView project={project} />
        )}
        {activeTab === 'wsjf' && <SafeWsjfPrioritizerView />}
        {activeTab === 'portfolio' && <SafePortfolioKanbanView />}
      </div>
    </div>
  );
};
