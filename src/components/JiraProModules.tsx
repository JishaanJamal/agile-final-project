import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  GitBranch,
  Lock,
  Plus,
  RefreshCcw,
  ShieldCheck,
  Target,
  Trash2,
} from 'lucide-react';
import { KANBAN_COLUMNS } from '../data/defaultProject';
import { ColumnId, ProjectState, UserStory } from '../types/agile';
import {
  AuditCategory,
  AuditEventRecord,
  appendAuditEvent,
  getAuditEvents,
  neutralizeCsvCell,
  resetAuditLog,
  safeJsonParse,
  sanitizeFilename,
  sanitizePlainText,
  verifyAuditChain,
} from '../utils/security';
import { getIssueKey, IssueTypeIcon } from './IssueMetaIcons';

// ---------- 1. Jira Goals & OKRs ----------

interface KeyResultItem {
  id: string;
  label: string;
  current: number;
  target: number;
  unit: string;
}

interface GoalItem {
  id: string;
  title: string;
  owner: string;
  quarter: string;
  status: 'on-track' | 'at-risk' | 'behind';
  linkedEpicId?: string;
  keyResults: KeyResultItem[];
}

const GOALS_KEY = 'jira-pro-goals-v1';

const DEFAULT_GOALS: GoalItem[] = [
  {
    id: 'goal-1',
    title: 'Deliver reliable cloud counter service with zero data loss',
    owner: 'Jamal Ahmed',
    quarter: 'Q4 2026',
    status: 'on-track',
    keyResults: [
      { id: 'kr-1', label: 'Persist counter state across restarts', current: 100, target: 100, unit: '%' },
      { id: 'kr-2', label: 'P95 API latency under 120ms', current: 96, target: 100, unit: '%' },
      { id: 'kr-3', label: 'Automated test coverage', current: 82, target: 90, unit: '%' },
    ],
  },
  {
    id: 'goal-2',
    title: 'Improve sprint predictability and flow efficiency',
    owner: 'Jamal Ahmed',
    quarter: 'Q4 2026',
    status: 'at-risk',
    keyResults: [
      { id: 'kr-4', label: 'Average predictability ratio', current: 84, target: 90, unit: '%' },
      { id: 'kr-5', label: 'Stories passing Gherkin validation on first review', current: 78, target: 95, unit: '%' },
    ],
  },
];

function computeGoalPct(g: GoalItem): number {
  if (g.keyResults.length === 0) return 0;
  const total = g.keyResults.reduce(
    (sum, kr) => sum + Math.min(100, kr.target > 0 ? (kr.current / kr.target) * 100 : 0),
    0
  );
  return Math.round(total / g.keyResults.length);
}

export const JiraGoalsView: React.FC<{
  project: ProjectState;
  onNotify?: (msg: string) => void;
}> = ({ project, onNotify }) => {
  const [goals, setGoals] = useState<GoalItem[]>(() =>
    safeJsonParse(localStorage.getItem(GOALS_KEY), DEFAULT_GOALS)
  );
  const [newTitle, setNewTitle] = useState('');
  const [newQuarter, setNewQuarter] = useState('Q1 2027');
  const [newKrLabel, setNewKrLabel] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(GOALS_KEY, JSON.stringify(goals));
    } catch {
      // ignore quota errors
    }
  }, [goals]);

  const addGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizePlainText(newTitle.trim(), 140);
    if (!cleanTitle) return;
    const krLabel = sanitizePlainText(newKrLabel.trim(), 120) || 'Complete target milestone';
    const next: GoalItem = {
      id: `goal-${Date.now()}`,
      title: cleanTitle,
      owner: project.displayName,
      quarter: sanitizePlainText(newQuarter.trim(), 20) || 'Q1 2027',
      status: 'on-track',
      keyResults: [
        { id: `kr-${Date.now()}`, label: krLabel, current: 0, target: 100, unit: '%' },
      ],
    };
    setGoals((prev) => [next, ...prev]);
    setNewTitle('');
    setNewKrLabel('');
    appendAuditEvent({
      category: 'issue',
      action: 'goal_created',
      actor: project.displayName,
      detail: `Created OKR goal: ${cleanTitle}`,
    });
    onNotify?.('Added new Goal & Key Result');
  };

  const updateKr = (goalId: string, krId: string, val: number) => {
    setGoals((prev) =>
      prev.map((g) => {
        if (g.id !== goalId) return g;
        const keyResults = g.keyResults.map((kr) =>
          kr.id === krId ? { ...kr, current: Math.max(0, Math.min(kr.target, val)) } : kr
        );
        const pct = computeGoalPct({ ...g, keyResults });
        const status: GoalItem['status'] =
          pct >= 75 ? 'on-track' : pct >= 45 ? 'at-risk' : 'behind';
        return { ...g, keyResults, status };
      })
    );
  };

  const deleteGoal = (goalId: string) => {
    const target = goals.find((g) => g.id === goalId);
    setGoals((prev) => prev.filter((g) => g.id !== goalId));
    if (target) {
      appendAuditEvent({
        category: 'issue',
        action: 'goal_deleted',
        actor: project.displayName,
        detail: `Removed OKR goal: ${target.title}`,
      });
    }
  };

  const avgProgress =
    goals.length > 0
      ? Math.round(goals.reduce((s, g) => s + computeGoalPct(g), 0) / goals.length)
      : 0;

  return (
    <div className="h-full overflow-y-auto bg-slate-50/60 p-4">
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
          <div>
            <h1 className="text-base font-semibold text-slate-900 flex items-center gap-1.5">
              <Target className="w-4 h-4 text-emerald-600" />
              Goals &amp; OKRs
            </h1>
            <p className="text-xs text-slate-500">
              Track quarterly objectives, measurable key results, and delivery alignment.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-slate-700">
              {goals.length} Goals
            </span>
            <span className="px-2.5 py-1 rounded-md border border-emerald-200 bg-emerald-50 text-emerald-800 font-semibold">
              Avg {avgProgress}%
            </span>
          </div>
        </div>

        <form
          onSubmit={addGoal}
          className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-wrap items-end gap-2.5"
        >
          <div className="flex-1 min-w-[220px]">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Objective
            </label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Achieve 99.9% uptime on release deployments"
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
            />
          </div>
          <div className="flex-1 min-w-[180px]">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Primary Key Result
            </label>
            <input
              type="text"
              value={newKrLabel}
              onChange={(e) => setNewKrLabel(e.target.value)}
              placeholder="e.g., Zero critical incidents"
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
            />
          </div>
          <div className="w-28">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Quarter
            </label>
            <input
              type="text"
              value={newQuarter}
              onChange={(e) => setNewQuarter(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md font-mono"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Goal
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {goals.map((g) => {
            const pct = computeGoalPct(g);
            const badge =
              g.status === 'on-track'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : g.status === 'at-risk'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200';
            return (
              <section
                key={g.id}
                className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                        {g.quarter}
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded border font-semibold uppercase ${badge}`}
                      >
                        {g.status.replace('-', ' ')}
                      </span>
                    </div>
                    <h2 className="text-sm font-semibold text-slate-900">{g.title}</h2>
                    <div className="text-[11px] text-slate-500">Owner: {g.owner}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-lg font-bold text-slate-900">{pct}%</span>
                    <button
                      type="button"
                      onClick={() => deleteGoal(g.id)}
                      aria-label={`Delete goal ${g.title}`}
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      g.status === 'on-track'
                        ? 'bg-emerald-500'
                        : g.status === 'at-risk'
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="space-y-2 pt-1">
                  {g.keyResults.map((kr) => (
                    <div key={kr.id} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-700 font-medium">{kr.label}</span>
                        <span className="font-mono text-slate-900 font-semibold">
                          {kr.current}/{kr.target}
                          {kr.unit}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={kr.target}
                        value={Number(kr.current ?? 0)}
                        onChange={(e) => updateKr(g.id, kr.id, Number(e.target.value))}
                        aria-label={`Update progress for ${kr.label}`}
                        className="w-full accent-blue-700"
                      />
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ---------- 2. Jira Workflow Editor & Transition Guards ----------

interface WorkflowRuleConfig {
  id: string;
  from: ColumnId;
  to: ColumnId;
  requireEstimate: boolean;
  requireAssignee: boolean;
  requireAcceptanceCriteria: boolean;
  enabled: boolean;
}

const WORKFLOW_KEY = 'jira-pro-workflow-rules-v1';

const DEFAULT_WORKFLOW_RULES: WorkflowRuleConfig[] = [
  {
    id: 'wf-1',
    from: 'product-backlog',
    to: 'sprint-backlog',
    requireEstimate: true,
    requireAssignee: false,
    requireAcceptanceCriteria: true,
    enabled: true,
  },
  {
    id: 'wf-2',
    from: 'sprint-backlog',
    to: 'in-progress',
    requireEstimate: true,
    requireAssignee: true,
    requireAcceptanceCriteria: false,
    enabled: true,
  },
  {
    id: 'wf-3',
    from: 'in-progress',
    to: 'review-qa',
    requireEstimate: false,
    requireAssignee: true,
    requireAcceptanceCriteria: true,
    enabled: true,
  },
  {
    id: 'wf-4',
    from: 'review-qa',
    to: 'done',
    requireEstimate: true,
    requireAssignee: true,
    requireAcceptanceCriteria: true,
    enabled: true,
  },
];

export const JiraWorkflowEditorView: React.FC<{
  project: ProjectState;
  onNotify?: (msg: string) => void;
}> = ({ project, onNotify }) => {
  const [rules, setRules] = useState<WorkflowRuleConfig[]>(() =>
    safeJsonParse(localStorage.getItem(WORKFLOW_KEY), DEFAULT_WORKFLOW_RULES)
  );

  useEffect(() => {
    try {
      localStorage.setItem(WORKFLOW_KEY, JSON.stringify(rules));
    } catch {
      // ignore
    }
  }, [rules]);

  const toggleRuleField = (
    id: string,
    field: 'enabled' | 'requireEstimate' | 'requireAssignee' | 'requireAcceptanceCriteria'
  ) => {
    setRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: !r[field] } : r))
    );
    appendAuditEvent({
      category: 'workflow',
      action: 'workflow_guard_updated',
      actor: project.displayName,
      detail: `Toggled ${field} on transition rule ${id}.`,
    });
    onNotify?.('Updated workflow transition guard');
  };

  const colName = (id: ColumnId) =>
    KANBAN_COLUMNS.find((c) => c.id === id)?.title ?? id;

  return (
    <div className="h-full overflow-y-auto bg-slate-50/60 p-4">
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
          <div>
            <h1 className="text-base font-semibold text-slate-900 flex items-center gap-1.5">
              <GitBranch className="w-4 h-4 text-blue-700" />
              Workflow Editor &amp; Transition Guards
            </h1>
            <p className="text-xs text-slate-500">
              Visual status pipeline and Definition-of-Ready / Definition-of-Done gates.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 bg-blue-50 text-blue-800 text-xs font-semibold">
            <Lock className="w-3.5 h-3.5" />
            {rules.filter((r) => r.enabled).length} Active Guards
          </span>
        </div>

        {/* Visual Status Pipeline */}
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">
            Active Issue Workflow Diagram
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {KANBAN_COLUMNS.map((col, idx) => {
              const count = project.stories.filter((s) => s.column === col.id).length;
              return (
                <React.Fragment key={col.id}>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 min-w-[140px]">
                    <div className="text-xs font-bold text-slate-900">{col.title}</div>
                    <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                      {count} issues currently
                    </div>
                  </div>
                  {idx < KANBAN_COLUMNS.length - 1 && (
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </section>

        {/* Transition Guards Table */}
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-200">
            <h2 className="text-xs font-semibold text-slate-900">
              Transition Validation Rules (Quality &amp; Governance Gates)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[680px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2 font-semibold">Transition</th>
                  <th className="px-4 py-2 font-semibold text-center">Require Estimate</th>
                  <th className="px-4 py-2 font-semibold text-center">Require Assignee</th>
                  <th className="px-4 py-2 font-semibold text-center">Require Gherkin AC</th>
                  <th className="px-4 py-2 font-semibold text-center">Rule Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rules.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {colName(r.from)}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
                          {colName(r.to)}
                        </span>
                      </span>
                    </td>
                    {(
                      [
                        'requireEstimate',
                        'requireAssignee',
                        'requireAcceptanceCriteria',
                      ] as const
                    ).map((field) => (
                      <td key={field} className="px-4 py-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={Boolean(r[field])}
                          onChange={() => toggleRuleField(r.id, field)}
                          aria-label={`Toggle ${field} for ${r.from} to ${r.to}`}
                          className="accent-blue-700 w-4 h-4 cursor-pointer"
                        />
                      </td>
                    ))}
                    <td className="px-4 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => toggleRuleField(r.id, 'enabled')}
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          r.enabled
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}
                      >
                        {r.enabled ? 'Enforced' : 'Bypassed'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};

// ---------- 3. Jira Time Tracking & Worklogs ----------

interface WorklogEntry {
  id: string;
  storyId: string;
  author: string;
  hours: number;
  date: string;
  note: string;
}

const WORKLOG_KEY = 'jira-pro-worklogs-v1';

export const JiraTimeTrackingView: React.FC<{
  project: ProjectState;
  onSelectStory?: (story: UserStory) => void;
  onNotify?: (msg: string) => void;
}> = ({ project, onSelectStory, onNotify }) => {
  const [logs, setLogs] = useState<WorklogEntry[]>(() =>
    safeJsonParse(localStorage.getItem(WORKLOG_KEY), [
      {
        id: 'wl-1',
        storyId: project.stories[0]?.id ?? '',
        author: project.displayName,
        hours: 3.5,
        date: new Date().toISOString().slice(0, 10),
        note: 'Initial implementation & unit tests',
      },
    ])
  );
  const [selectedStoryId, setSelectedStoryId] = useState(
    project.stories[0]?.id ?? ''
  );
  const [hours, setHours] = useState('1.5');
  const [note, setNote] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(WORKLOG_KEY, JSON.stringify(logs));
    } catch {
      // ignore
    }
  }, [logs]);

  const addLog = (e: React.FormEvent) => {
    e.preventDefault();
    const numHours = Number(hours);
    if (!selectedStoryId || !Number.isFinite(numHours) || numHours <= 0 || numHours > 24) {
      onNotify?.('Enter valid hours between 0.25 and 24.');
      return;
    }
    const entry: WorklogEntry = {
      id: `wl-${Date.now()}`,
      storyId: selectedStoryId,
      author: project.displayName,
      hours: Math.round(numHours * 4) / 4,
      date: new Date().toISOString().slice(0, 10),
      note: sanitizePlainText(note.trim(), 160) || 'Sprint development work',
    };
    setLogs((prev) => [entry, ...prev]);
    setNote('');
    onNotify?.(`Logged ${entry.hours}h`);
  };

  const hoursByStory = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of logs) {
      map.set(l.storyId, (map.get(l.storyId) ?? 0) + l.hours);
    }
    return map;
  }, [logs]);

  const totalLogged = logs.reduce((s, l) => s + l.hours, 0);
  const totalEstimatedHrs = project.stories.reduce(
    (s, st) => s + (st.estimate ?? 0) * 2,
    0
  );

  const exportCsv = () => {
    const header = ['Date', 'Issue Key', 'Story', 'Author', 'Hours', 'Note'].join(',');
    const rows = logs.map((l) => {
      const st = project.stories.find((x) => x.id === l.storyId);
      return [
        l.date,
        st ? getIssueKey(project.repoName, st.number) : '—',
        st?.title ?? 'Removed story',
        l.author,
        l.hours,
        l.note,
      ]
        .map(neutralizeCsvCell)
        .join(',');
    });
    const blob = new Blob([[header, ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(project.repoName, 'project')}-worklogs.csv`;
    a.click();
    URL.revokeObjectURL(url);
    appendAuditEvent({
      category: 'export',
      action: 'worklogs_csv_exported',
      actor: project.displayName,
      detail: `Exported formula-safe worklogs CSV (${logs.length} entries).`,
    });
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50/60 p-4">
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
          <div>
            <h1 className="text-base font-semibold text-slate-900 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-indigo-600" />
              Time Tracking &amp; Worklogs
            </h1>
            <p className="text-xs text-slate-500">
              Log hours against issues (benchmark: 1 story point ≈ 2 hours).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs px-2.5 py-1 rounded-md border border-slate-200 bg-white text-slate-700">
              {totalLogged.toFixed(2)}h / {totalEstimatedHrs}h est.
            </span>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <form
          onSubmit={addLog}
          className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-wrap items-end gap-2.5"
        >
          <div className="flex-1 min-w-[220px]">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Issue
            </label>
            <select
              value={selectedStoryId}
              onChange={(e) => setSelectedStoryId(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
            >
              {project.stories.map((s) => (
                <option key={s.id} value={s.id}>
                  {getIssueKey(project.repoName, s.number)} — {s.title}
                </option>
              ))}
            </select>
          </div>
          <div className="w-24">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Hours
            </label>
            <input
              type="number"
              min={0.25}
              max={24}
              step={0.25}
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md font-mono"
            />
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Worklog Note
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What was completed?"
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            Log Work
          </button>
        </form>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 text-xs font-semibold text-slate-900">
              Effort vs. Estimate by Issue
            </div>
            <div className="divide-y divide-slate-100">
              {project.stories.map((st) => {
                const logged = hoursByStory.get(st.id) ?? 0;
                const est = (st.estimate ?? 1) * 2;
                const pct = Math.min(100, Math.round((logged / est) * 100));
                const over = logged > est;
                return (
                  <div key={st.id} className="px-4 py-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <IssueTypeIcon type={st.issueType} />
                        <span className="font-mono text-slate-500">
                          {getIssueKey(project.repoName, st.number)}
                        </span>
                        {onSelectStory ? (
                          <button
                            type="button"
                            onClick={() => onSelectStory(st)}
                            className="font-medium text-slate-900 hover:text-blue-700 truncate text-left"
                          >
                            {st.title}
                          </button>
                        ) : (
                          <span className="font-medium text-slate-900 truncate">
                            {st.title}
                          </span>
                        )}
                      </div>
                      <span
                        className={`font-mono text-[11px] font-semibold shrink-0 ${
                          over ? 'text-rose-600' : 'text-slate-700'
                        }`}
                      >
                        {logged.toFixed(1)}h / {est}h
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full ${over ? 'bg-rose-500' : 'bg-indigo-500'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 text-xs font-semibold text-slate-900">
              Recent Worklogs ({logs.length})
            </div>
            <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
              {logs.map((l) => {
                const st = project.stories.find((x) => x.id === l.storyId);
                return (
                  <div key={l.id} className="px-4 py-2.5 flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900">
                        {st ? getIssueKey(project.repoName, st.number) : 'Issue'} ·{' '}
                        <span className="font-mono text-indigo-700">{l.hours}h</span>
                      </div>
                      <div className="text-[11px] text-slate-600 truncate">{l.note}</div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {l.date} · {l.author}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLogs((prev) => prev.filter((x) => x.id !== l.id))}
                      className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                      aria-label="Delete worklog"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

// ---------- 4. Tamper-Evident Security Audit Log ----------

export const JiraAuditLogView: React.FC<{
  project: ProjectState;
  onNotify?: (msg: string) => void;
}> = ({ project, onNotify }) => {
  const [events, setEvents] = useState<AuditEventRecord[]>(getAuditEvents);
  const [categoryFilter, setCategoryFilter] = useState<AuditCategory | 'all'>('all');
  const [query, setQuery] = useState('');

  const verification = useMemo(() => verifyAuditChain(events), [events]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...events]
      .reverse()
      .filter((e) => {
        if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
        if (
          q &&
          !e.action.toLowerCase().includes(q) &&
          !e.detail.toLowerCase().includes(q) &&
          !e.actor.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [events, categoryFilter, query]);

  const exportAuditCsv = () => {
    const header = [
      'Timestamp',
      'Category',
      'Severity',
      'Action',
      'Actor',
      'Detail',
      'PrevHash',
      'Hash',
    ].join(',');
    const rows = events.map((ev) =>
      [
        ev.timestamp,
        ev.category,
        ev.severity,
        ev.action,
        ev.actor,
        ev.detail,
        ev.prevHash,
        ev.hash,
      ]
        .map(neutralizeCsvCell)
        .join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(project.repoName, 'project')}-audit-log.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('Exported formula-safe Audit Log CSV');
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50/60 p-4">
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
          <div>
            <h1 className="text-base font-semibold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              Security Audit Log
            </h1>
            <p className="text-xs text-slate-500">
              Tamper-evident hash-chained record of security, export, workflow, and admin actions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold ${
                verification.valid
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {verification.valid ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" />
              )}
              {verification.valid
                ? `Chain Verified (${verification.checked} entries)`
                : `Integrity Warning at #${(verification.brokenAtIndex ?? 0) + 1}`}
            </span>
            <button
              type="button"
              onClick={() => {
                setEvents(getAuditEvents());
                onNotify?.('Re-verified audit hash chain');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
            >
              <RefreshCcw className="w-3.5 h-3.5" />
              Verify
            </button>
            <button
              type="button"
              onClick={exportAuditCsv}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Security Guardrails Status Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          {[
            { label: 'CSP & Safe Headers', status: 'Active', desc: 'nosniff, strict referrer, object-src none' },
            { label: 'CSV Formula Guard', status: 'Active', desc: 'Neutralizes = + - @ formula prefixes' },
            { label: 'Upload & URL Filter', status: 'Active', desc: 'Blocks SVG uploads, javascript: & data: HTML' },
            { label: 'Admin Idle Lock', status: '30 min', desc: 'Sliding session expiry + event logging' },
          ].map((g) => (
            <div key={g.label} className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold text-slate-900">{g.label}</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                  {g.status}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 mt-1">{g.desc}</div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'security', 'export', 'workflow', 'issue', 'settings', 'safe'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold capitalize ${
                    categoryFilter === cat
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {cat}
                </button>
              )
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter actions or actors..."
              className="px-2.5 py-1 text-xs border border-slate-300 rounded-md bg-white w-52"
            />
            <button
              type="button"
              onClick={() => {
                setEvents(resetAuditLog());
                onNotify?.('Reset local audit log to genesis entry');
              }}
              className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-[11px] text-slate-500 hover:text-rose-700 hover:border-rose-200"
            >
              Reset
            </button>
          </div>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[760px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold w-40">Timestamp</th>
                  <th className="px-3 py-2 font-semibold w-24">Category</th>
                  <th className="px-3 py-2 font-semibold w-40">Action</th>
                  <th className="px-3 py-2 font-semibold">Detail</th>
                  <th className="px-3 py-2 font-semibold w-32">Actor</th>
                  <th className="px-3 py-2 font-semibold w-36 text-right">Chain Hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-mono text-[10.5px] text-slate-500">
                      {ev.timestamp.replace('T', ' ').slice(0, 19)}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                          ev.severity === 'warning'
                            ? 'bg-amber-100 text-amber-800'
                            : ev.severity === 'critical'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {ev.category}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] font-semibold text-slate-900">
                      {ev.action}
                    </td>
                    <td className="px-3 py-2 text-slate-600">{ev.detail}</td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-700 truncate">
                      {ev.actor}
                    </td>
                    <td
                      className="px-3 py-2 text-right font-mono text-[10px] text-emerald-700"
                      title={`prev: ${ev.prevHash}`}
                    >
                      {ev.hash}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
