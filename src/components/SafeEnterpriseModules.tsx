import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Kanban,
  LayoutGrid,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import { ProjectState } from '../types/agile';
import {
  appendAuditEvent,
  safeJsonParse,
  sanitizePlainText,
} from '../utils/security';

// ---------- 1. ART Program Board (Teams × Iterations + Dependencies) ----------

interface ArtFeature {
  id: string;
  team: string;
  iteration: string;
  title: string;
  type: 'feature' | 'enabler' | 'milestone';
  dependsOnId?: string;
}

const ART_TEAMS = ['Team Alpha (API)', 'Team Beta (Web)', 'Team Gamma (Platform)'];
const ART_ITERATIONS = ['I1', 'I2', 'I3', 'I4', 'IP (Innovation)'];
const BOARD_STORAGE_KEY = 'safe-art-program-board-v1';

const DEFAULT_ART_FEATURES: ArtFeature[] = [
  {
    id: 'af-1',
    team: ART_TEAMS[0],
    iteration: 'I1',
    title: 'Counter Storage API v2',
    type: 'feature',
  },
  {
    id: 'af-2',
    team: ART_TEAMS[2],
    iteration: 'I1',
    title: 'Zero-Downtime CI Pipeline',
    type: 'enabler',
  },
  {
    id: 'af-3',
    team: ART_TEAMS[1],
    iteration: 'I2',
    title: 'Live Counter Dashboard UI',
    type: 'feature',
    dependsOnId: 'af-1',
  },
  {
    id: 'af-4',
    team: ART_TEAMS[0],
    iteration: 'I3',
    title: 'Rate-Limit & Security Guard',
    type: 'enabler',
  },
  {
    id: 'af-5',
    team: ART_TEAMS[1],
    iteration: 'I4',
    title: 'Executive PI Release Milestone',
    type: 'milestone',
    dependsOnId: 'af-3',
  },
  {
    id: 'af-6',
    team: ART_TEAMS[2],
    iteration: 'IP (Innovation)',
    title: 'I&A Workshop & Spike Day',
    type: 'enabler',
  },
];

export const SafeProgramBoardView: React.FC<{ project: ProjectState }> = ({
  project,
}) => {
  const [features, setFeatures] = useState<ArtFeature[]>(() =>
    safeJsonParse(localStorage.getItem(BOARD_STORAGE_KEY), DEFAULT_ART_FEATURES)
  );
  const [title, setTitle] = useState('');
  const [team, setTeam] = useState(ART_TEAMS[0]);
  const [iteration, setIteration] = useState(ART_ITERATIONS[0]);
  const [type, setType] = useState<ArtFeature['type']>('feature');
  const [dependsOnId, setDependsOnId] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(features));
    } catch {
      // ignore
    }
  }, [features]);

  const addFeature = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizePlainText(title.trim(), 90);
    if (!clean) return;
    const item: ArtFeature = {
      id: `af-${Date.now()}`,
      team,
      iteration,
      title: clean,
      type,
      dependsOnId: dependsOnId || undefined,
    };
    setFeatures((prev) => [...prev, item]);
    setTitle('');
    setDependsOnId('');
    appendAuditEvent({
      category: 'safe',
      action: 'art_feature_scheduled',
      actor: project.displayName,
      detail: `Scheduled "${clean}" on ${team} (${iteration}).`,
    });
  };

  const getDependencyRisk = (f: ArtFeature): boolean => {
    if (!f.dependsOnId) return false;
    const dep = features.find((x) => x.id === f.dependsOnId);
    if (!dep) return false;
    return (
      ART_ITERATIONS.indexOf(dep.iteration) >= ART_ITERATIONS.indexOf(f.iteration)
    );
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <LayoutGrid className="w-4 h-4 text-blue-700" />
            ART Program Board (Teams × Iterations)
          </h2>
          <p className="text-[11px] text-slate-500">
            Visualizes Features (blue), Architectural Enablers (violet), Milestones (emerald), and cross-team dependency risks (red border).
          </p>
        </div>
        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
          {features.length} items ·{' '}
          {features.filter((f) => f.dependsOnId).length} deps
        </span>
      </div>

      <form
        onSubmit={addFeature}
        className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 flex flex-wrap items-center gap-2 text-xs"
      >
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add Feature / Enabler / Milestone..."
          className="flex-1 min-w-[180px] px-2.5 py-1 border border-slate-300 rounded bg-white"
        />
        <select
          value={team}
          onChange={(e) => setTeam(e.target.value)}
          className="px-2 py-1 border border-slate-300 rounded bg-white"
        >
          {ART_TEAMS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          value={iteration}
          onChange={(e) => setIteration(e.target.value)}
          className="px-2 py-1 border border-slate-300 rounded bg-white"
        >
          {ART_ITERATIONS.map((it) => (
            <option key={it} value={it}>
              {it}
            </option>
          ))}
        </select>
        <select
          value={type}
          onChange={(e) => setType(e.target.value as ArtFeature['type'])}
          className="px-2 py-1 border border-slate-300 rounded bg-white"
        >
          <option value="feature">Feature</option>
          <option value="enabler">Enabler</option>
          <option value="milestone">Milestone</option>
        </select>
        <select
          value={dependsOnId}
          onChange={(e) => setDependsOnId(e.target.value)}
          className="px-2 py-1 border border-slate-300 rounded bg-white max-w-[170px]"
        >
          <option value="">No dependency</option>
          {features.map((f) => (
            <option key={f.id} value={f.id}>
              Depends on: {f.title}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-700 hover:bg-blue-800 text-white font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          Schedule
        </button>
      </form>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs min-w-[780px]">
          <thead>
            <tr>
              <th className="p-2 bg-slate-900 text-white text-left font-semibold rounded-tl-lg w-44">
                Agile Team
              </th>
              {ART_ITERATIONS.map((it, idx) => (
                <th
                  key={it}
                  className={`p-2 text-center font-semibold border-l border-slate-700 ${
                    idx === ART_ITERATIONS.length - 1
                      ? 'bg-violet-900 text-white rounded-tr-lg'
                      : 'bg-slate-800 text-white'
                  }`}
                >
                  {it}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ART_TEAMS.map((tName) => (
              <tr key={tName} className="border-b border-slate-200">
                <td className="p-2.5 bg-slate-50 font-semibold text-slate-800 align-top">
                  {tName}
                </td>
                {ART_ITERATIONS.map((it) => {
                  const cellItems = features.filter(
                    (f) => f.team === tName && f.iteration === it
                  );
                  return (
                    <td
                      key={it}
                      className={`p-2 border-l border-slate-200 align-top min-w-[140px] ${
                        it.startsWith('IP') ? 'bg-violet-50/40' : 'bg-white'
                      }`}
                    >
                      <div className="space-y-1.5">
                        {cellItems.map((f) => {
                          const dep = f.dependsOnId
                            ? features.find((x) => x.id === f.dependsOnId)
                            : undefined;
                          const risky = getDependencyRisk(f);
                          const tone =
                            f.type === 'milestone'
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                              : f.type === 'enabler'
                                ? 'bg-violet-50 border-violet-300 text-violet-950'
                                : 'bg-blue-50 border-blue-300 text-blue-950';
                          return (
                            <div
                              key={f.id}
                              className={`rounded-md border p-2 text-[11px] space-y-1 ${tone} ${
                                risky ? 'ring-2 ring-rose-500' : ''
                              }`}
                            >
                              <div className="flex items-start justify-between gap-1">
                                <span className="font-semibold leading-tight">
                                  {f.title}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setFeatures((prev) =>
                                      prev.filter((x) => x.id !== f.id)
                                    )
                                  }
                                  className="opacity-50 hover:opacity-100 hover:text-rose-700 shrink-0"
                                  aria-label={`Remove ${f.title}`}
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                              <div className="flex items-center justify-between text-[9.5px] uppercase font-bold opacity-75">
                                <span>{f.type}</span>
                                {dep && (
                                  <span className="inline-flex items-center gap-0.5 text-rose-700 normal-case">
                                    {risky && <AlertTriangle className="w-2.5 h-2.5" />}
                                    ← {dep.iteration}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

// ---------- 2. PI Objectives & ART Predictability Measure ----------

interface PiObjective {
  id: string;
  team: string;
  title: string;
  committed: boolean;
  planValue: number; // 1..10
  actualValue: number; // 0..10
}

const OBJECTIVES_KEY = 'safe-pi-objectives-v1';

const DEFAULT_OBJECTIVES: PiObjective[] = [
  {
    id: 'obj-1',
    team: 'Team Alpha (API)',
    title: 'Deliver persistent counter CRUD endpoints with automated smoke tests',
    committed: true,
    planValue: 10,
    actualValue: 10,
  },
  {
    id: 'obj-2',
    team: 'Team Beta (Web)',
    title: 'Ship real-time Kanban + SAFe PI Planning dashboard',
    committed: true,
    planValue: 9,
    actualValue: 8,
  },
  {
    id: 'obj-3',
    team: 'Team Gamma (Platform)',
    title: 'Enforce CSP, CSV formula neutralization, and audit trail chaining',
    committed: true,
    planValue: 8,
    actualValue: 8,
  },
  {
    id: 'obj-4',
    team: 'Team Beta (Web)',
    title: 'Prototype automated Monte Carlo Slack digest',
    committed: false,
    planValue: 5,
    actualValue: 3,
  },
];

export const SafePiObjectivesView: React.FC<{ project: ProjectState }> = ({
  project,
}) => {
  const [objectives, setObjectives] = useState<PiObjective[]>(() =>
    safeJsonParse(localStorage.getItem(OBJECTIVES_KEY), DEFAULT_OBJECTIVES)
  );
  const [title, setTitle] = useState('');
  const [team, setTeam] = useState(ART_TEAMS[0]);
  const [committed, setCommitted] = useState(true);
  const [planValue, setPlanValue] = useState(8);

  useEffect(() => {
    try {
      localStorage.setItem(OBJECTIVES_KEY, JSON.stringify(objectives));
    } catch {
      // ignore
    }
  }, [objectives]);

  const metrics = useMemo(() => {
    const committedPlanned = objectives
      .filter((o) => o.committed)
      .reduce((s, o) => s + o.planValue, 0);
    const totalActual = objectives.reduce((s, o) => s + o.actualValue, 0);
    const predictability =
      committedPlanned > 0
        ? Math.round((totalActual / committedPlanned) * 100)
        : 0;
    const inTargetBand = predictability >= 80 && predictability <= 100;
    return { committedPlanned, totalActual, predictability, inTargetBand };
  }, [objectives]);

  const addObjective = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizePlainText(title.trim(), 140);
    if (!clean) return;
    setObjectives((prev) => [
      ...prev,
      {
        id: `obj-${Date.now()}`,
        team,
        title: clean,
        committed,
        planValue: Math.min(10, Math.max(1, planValue)),
        actualValue: 0,
      },
    ]);
    setTitle('');
    appendAuditEvent({
      category: 'safe',
      action: 'pi_objective_added',
      actor: project.displayName,
      detail: `Added ${committed ? 'Committed' : 'Uncommitted'} PI Objective: ${clean}`,
    });
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Target className="w-4 h-4 text-emerald-700" />
            PI Objectives &amp; ART Predictability Measure
          </h2>
          <p className="text-[11px] text-slate-500">
            Business Owners score Plan vs. Actual Business Value (1–10). SAFe healthy predictability band: <strong>80%–100%</strong>.
          </p>
        </div>
        <div
          className={`px-3 py-1.5 rounded-lg border font-mono text-xs font-bold flex items-center gap-1.5 ${
            metrics.inTargetBand
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-amber-50 border-amber-300 text-amber-900'
          }`}
        >
          {metrics.inTargetBand ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          )}
          Predictability: {metrics.predictability}% ({metrics.totalActual}/
          {metrics.committedPlanned})
        </div>
      </div>

      <form
        onSubmit={addObjective}
        className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 flex flex-wrap items-center gap-2 text-xs"
      >
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Describe measurable PI Objective..."
          className="flex-1 min-w-[200px] px-2.5 py-1 border border-slate-300 rounded bg-white"
        />
        <select
          value={team}
          onChange={(e) => setTeam(e.target.value)}
          className="px-2 py-1 border border-slate-300 rounded bg-white"
        >
          {ART_TEAMS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <label className="inline-flex items-center gap-1 text-slate-700">
          <input
            type="checkbox"
            checked={committed}
            onChange={(e) => setCommitted(e.target.checked)}
            className="accent-emerald-600"
          />
          Committed
        </label>
        <label className="inline-flex items-center gap-1 text-slate-700">
          Plan BV:
          <input
            type="number"
            min={1}
            max={10}
            value={planValue}
            onChange={(e) => setPlanValue(Number(e.target.value) || 1)}
            className="w-12 px-1.5 py-1 border border-slate-300 rounded bg-white font-mono"
          />
        </label>
        <button
          type="submit"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          Add
        </button>
      </form>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs min-w-[680px]">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-3 py-2 font-semibold w-40">Team</th>
              <th className="px-3 py-2 font-semibold">Objective</th>
              <th className="px-3 py-2 font-semibold w-28">Type</th>
              <th className="px-3 py-2 font-semibold w-24 text-center">Plan BV</th>
              <th className="px-3 py-2 font-semibold w-28 text-center">Actual BV</th>
              <th className="px-3 py-2 font-semibold w-12 text-right" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {objectives.map((o) => (
              <tr key={o.id} className="hover:bg-slate-50/70">
                <td className="px-3 py-2 font-medium text-slate-700">{o.team}</td>
                <td className="px-3 py-2 text-slate-900">{o.title}</td>
                <td className="px-3 py-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      o.committed
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {o.committed ? 'Committed' : 'Uncommitted'}
                  </span>
                </td>
                <td className="px-3 py-2 text-center font-mono font-bold text-slate-900">
                  {o.planValue}
                </td>
                <td className="px-3 py-2 text-center">
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={o.actualValue ?? 0}
                    onChange={(e) => {
                      const val = Math.min(10, Math.max(0, Number(e.target.value) || 0));
                      setObjectives((prev) =>
                        prev.map((x) =>
                          x.id === o.id ? { ...x, actualValue: val } : x
                        )
                      );
                    }}
                    aria-label={`Actual business value for ${o.title}`}
                    className="w-14 px-1.5 py-0.5 border border-slate-300 rounded font-mono text-center bg-white"
                  />
                </td>
                <td className="px-3 py-2 text-right">
                  <button
                    type="button"
                    onClick={() =>
                      setObjectives((prev) => prev.filter((x) => x.id !== o.id))
                    }
                    className="text-slate-400 hover:text-rose-600"
                    aria-label="Delete objective"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

// ---------- 3. WSJF Prioritizer (Weighted Shortest Job First) ----------

interface WsjfItem {
  id: string;
  title: string;
  businessValue: number;
  timeCriticality: number;
  rrOe: number;
  jobSize: number;
}

const FIB = [1, 2, 3, 5, 8, 13, 20];
const WSJF_KEY = 'safe-wsjf-items-v1';

const DEFAULT_WSJF: WsjfItem[] = [
  {
    id: 'w-1',
    title: 'Security Hardening & Tamper-Evident Audit Log',
    businessValue: 20,
    timeCriticality: 13,
    rrOe: 20,
    jobSize: 5,
  },
  {
    id: 'w-2',
    title: 'Monte Carlo Completion Forecasting',
    businessValue: 13,
    timeCriticality: 8,
    rrOe: 8,
    jobSize: 3,
  },
  {
    id: 'w-3',
    title: 'Multi-Region Cloud Failover Spike',
    businessValue: 13,
    timeCriticality: 5,
    rrOe: 13,
    jobSize: 13,
  },
];

export const SafeWsjfPrioritizerView: React.FC = () => {
  const [items, setItems] = useState<WsjfItem[]>(() =>
    safeJsonParse(localStorage.getItem(WSJF_KEY), DEFAULT_WSJF)
  );
  const [title, setTitle] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(WSJF_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items]);

  const ranked = useMemo(() => {
    return [...items]
      .map((item) => {
        const cod = item.businessValue + item.timeCriticality + item.rrOe;
        const score = item.jobSize > 0 ? cod / item.jobSize : cod;
        return { ...item, cod, score };
      })
      .sort((a, b) => b.score - a.score);
  }, [items]);

  const updateFib = (
    id: string,
    field: 'businessValue' | 'timeCriticality' | 'rrOe' | 'jobSize',
    value: number
  ) => {
    setItems((prev) =>
      prev.map((x) => (x.id === id ? { ...x, [field]: value } : x))
    );
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Calculator className="w-4 h-4 text-indigo-600" />
            WSJF Prioritizer (Weighted Shortest Job First)
          </h2>
          <p className="text-[11px] text-slate-500">
            Formula: <strong>(User-Business Value + Time Criticality + Risk Reduction / Opportunity) ÷ Job Size</strong>. Automatically ranks highest economic return first.
          </p>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const clean = sanitizePlainText(title.trim(), 110);
          if (!clean) return;
          setItems((prev) => [
            ...prev,
            {
              id: `w-${Date.now()}`,
              title: clean,
              businessValue: 8,
              timeCriticality: 5,
              rrOe: 5,
              jobSize: 5,
            },
          ]);
          setTitle('');
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add Feature or Enabler to rank with WSJF..."
          className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Feature
        </button>
      </form>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs min-w-[740px]">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-3 py-2 font-semibold w-12">Rank</th>
              <th className="px-3 py-2 font-semibold">Feature / Capability</th>
              <th className="px-2 py-2 font-semibold text-center">UBV</th>
              <th className="px-2 py-2 font-semibold text-center">Time Crit</th>
              <th className="px-2 py-2 font-semibold text-center">RR | OE</th>
              <th className="px-2 py-2 font-semibold text-center">CoD</th>
              <th className="px-2 py-2 font-semibold text-center">Job Size</th>
              <th className="px-3 py-2 font-semibold text-right">WSJF Score</th>
              <th className="px-2 py-2 w-10" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ranked.map((item, idx) => (
              <tr key={item.id} className="hover:bg-slate-50/70">
                <td className="px-3 py-2 font-mono font-bold text-slate-500">
                  #{idx + 1}
                </td>
                <td className="px-3 py-2 font-semibold text-slate-900">
                  {item.title}
                </td>
                {(['businessValue', 'timeCriticality', 'rrOe'] as const).map(
                  (field) => (
                    <td key={field} className="px-2 py-2 text-center">
                      <select
                        value={item[field] ?? 1}
                        onChange={(e) =>
                          updateFib(item.id, field, Number(e.target.value))
                        }
                        className="px-1.5 py-0.5 rounded border border-slate-300 bg-white font-mono text-[11px]"
                      >
                        {FIB.map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </td>
                  )
                )}
                <td className="px-2 py-2 text-center font-mono font-bold text-slate-700">
                  {item.cod}
                </td>
                <td className="px-2 py-2 text-center">
                  <select
                    value={item.jobSize ?? 1}
                    onChange={(e) =>
                      updateFib(item.id, 'jobSize', Number(e.target.value))
                    }
                    className="px-1.5 py-0.5 rounded border border-slate-300 bg-white font-mono text-[11px]"
                  >
                    {FIB.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-3 py-2 text-right font-mono font-extrabold text-indigo-700 text-sm">
                  {item.score.toFixed(2)}
                </td>
                <td className="px-2 py-2 text-right">
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) => prev.filter((x) => x.id !== item.id))
                    }
                    className="text-slate-400 hover:text-rose-600"
                    aria-label="Delete WSJF item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

// ---------- 4. SAFe Portfolio Kanban ----------

type PortfolioStage =
  | 'funnel'
  | 'reviewing'
  | 'analyzing'
  | 'backlog'
  | 'implementing'
  | 'done';

interface PortfolioEpic {
  id: string;
  title: string;
  type: 'business' | 'enabler';
  stage: PortfolioStage;
  hypothesis: string;
}

const PORTFOLIO_STAGES: { id: PortfolioStage; label: string }[] = [
  { id: 'funnel', label: 'Funnel' },
  { id: 'reviewing', label: 'Reviewing' },
  { id: 'analyzing', label: 'Analyzing' },
  { id: 'backlog', label: 'Portfolio Backlog' },
  { id: 'implementing', label: 'Implementing' },
  { id: 'done', label: 'Done' },
];

const PORTFOLIO_KEY = 'safe-portfolio-kanban-v1';

const DEFAULT_PORTFOLIO_EPICS: PortfolioEpic[] = [
  {
    id: 'pe-1',
    title: 'Enterprise Agile Analytics Suite',
    type: 'business',
    stage: 'implementing',
    hypothesis: 'Adding Monte Carlo & CFD forecasting raises release predictability to 85%+.',
  },
  {
    id: 'pe-2',
    title: 'Zero-Trust Security Baseline',
    type: 'enabler',
    stage: 'done',
    hypothesis: 'Hardening headers, CSV export, and audit chains prevents client-side tampering.',
  },
  {
    id: 'pe-3',
    title: 'Cross-ART Dependency Visualizer',
    type: 'business',
    stage: 'backlog',
    hypothesis: 'Visual dependency tracking cuts unplanned carryover by 25%.',
  },
];

export const SafePortfolioKanbanView: React.FC = () => {
  const [epics, setEpics] = useState<PortfolioEpic[]>(() =>
    safeJsonParse(localStorage.getItem(PORTFOLIO_KEY), DEFAULT_PORTFOLIO_EPICS)
  );
  const [title, setTitle] = useState('');
  const [type, setType] = useState<PortfolioEpic['type']>('business');

  useEffect(() => {
    try {
      localStorage.setItem(PORTFOLIO_KEY, JSON.stringify(epics));
    } catch {
      // ignore
    }
  }, [epics]);

  const moveEpic = (id: string, dir: -1 | 1) => {
    setEpics((prev) =>
      prev.map((ep) => {
        if (ep.id !== id) return ep;
        const idx = PORTFOLIO_STAGES.findIndex((s) => s.id === ep.stage);
        const nextIdx = Math.min(PORTFOLIO_STAGES.length - 1, Math.max(0, idx + dir));
        return { ...ep, stage: PORTFOLIO_STAGES[nextIdx].id };
      })
    );
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5">
      <div>
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
          <Kanban className="w-4 h-4 text-violet-700" />
          Portfolio Kanban (Strategic &amp; Enabler Epics)
        </h2>
        <p className="text-[11px] text-slate-500">
          Governs value stream flow from Funnel through MVP implementation with Lean budget guardrails.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const clean = sanitizePlainText(title.trim(), 100);
          if (!clean) return;
          setEpics((prev) => [
            ...prev,
            {
              id: `pe-${Date.now()}`,
              title: clean,
              type,
              stage: 'funnel',
              hypothesis: 'Define measurable leading indicator and MVP outcome.',
            },
          ]);
          setTitle('');
        }}
        className="flex flex-wrap gap-2 text-xs"
      >
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New Portfolio Epic..."
          className="flex-1 min-w-[200px] px-2.5 py-1.5 border border-slate-300 rounded-md"
        />
        <select
          value={type}
          onChange={(e) => setType(e.target.value as PortfolioEpic['type'])}
          className="px-2 py-1.5 border border-slate-300 rounded-md bg-white"
        >
          <option value="business">Business Epic</option>
          <option value="enabler">Enabler Epic</option>
        </select>
        <button
          type="submit"
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-violet-700 hover:bg-violet-800 text-white font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Epic
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
        {PORTFOLIO_STAGES.map((stage) => {
          const stageEpics = epics.filter((ep) => ep.stage === stage.id);
          return (
            <div
              key={stage.id}
              className="rounded-lg border border-slate-200 bg-slate-50/80 p-2 space-y-2 min-h-[160px]"
            >
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-800 border-b border-slate-200 pb-1">
                <span>{stage.label}</span>
                <span className="font-mono text-slate-500">{stageEpics.length}</span>
              </div>
              {stageEpics.map((ep) => (
                <div
                  key={ep.id}
                  className={`rounded-md border p-2 text-[11px] bg-white space-y-1.5 ${
                    ep.type === 'enabler' ? 'border-violet-300' : 'border-blue-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <span className="font-semibold text-slate-900 leading-tight">
                      {ep.title}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setEpics((prev) => prev.filter((x) => x.id !== ep.id))
                      }
                      className="text-slate-300 hover:text-rose-600 shrink-0"
                      aria-label="Delete epic"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-500 leading-snug">
                    {ep.hypothesis}
                  </p>
                  <div className="flex items-center justify-between pt-0.5">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                        ep.type === 'enabler'
                          ? 'bg-violet-50 text-violet-700'
                          : 'bg-blue-50 text-blue-700'
                      }`}
                    >
                      {ep.type}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveEpic(ep.id, -1)}
                        disabled={stage.id === 'funnel'}
                        className="px-1.5 py-0.5 rounded border border-slate-200 text-[10px] disabled:opacity-30 hover:bg-slate-100"
                        title="Move left"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        onClick={() => moveEpic(ep.id, 1)}
                        disabled={stage.id === 'done'}
                        className="px-1.5 py-0.5 rounded border border-slate-200 text-[10px] disabled:opacity-30 hover:bg-slate-100"
                        title="Move right"
                      >
                        <ArrowRight className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
};
