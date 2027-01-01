import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FlaskConical,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ProjectState } from '../types/agile';
import {
  appendAuditEvent,
  neutralizeCsvCell,
  safeJsonParse,
  sanitizeFilename,
  sanitizePlainText,
} from '../utils/security';

export interface TestSuiteMetric {
  id: string;
  name: string;
  category: 'Unit' | 'Integration' | 'E2E' | 'Security';
  passed: number;
  failed: number;
  skipped: number;
  flaky: number;
  coveragePct: number;
  durationSec: number;
}

export interface TestRunSnapshot {
  id: string;
  label: string;
  passRatePct: number;
  coveragePct: number;
}

interface TestQualityState {
  targetCoveragePct: number;
  targetPassRatePct: number;
  suites: TestSuiteMetric[];
  history: TestRunSnapshot[];
}

const STORAGE_KEY = 'agile-test-quality-metrics-v1';

const DEFAULT_SUITES: TestSuiteMetric[] = [
  {
    id: 'suite-unit',
    name: 'Core Logic & Utils',
    category: 'Unit',
    passed: 184,
    failed: 2,
    skipped: 4,
    flaky: 1,
    coveragePct: 88,
    durationSec: 12,
  },
  {
    id: 'suite-integration',
    name: 'State & Persistence',
    category: 'Integration',
    passed: 76,
    failed: 1,
    skipped: 2,
    flaky: 1,
    coveragePct: 82,
    durationSec: 34,
  },
  {
    id: 'suite-e2e',
    name: 'Kanban & Sprint Flows',
    category: 'E2E',
    passed: 42,
    failed: 2,
    skipped: 3,
    flaky: 2,
    coveragePct: 74,
    durationSec: 96,
  },
  {
    id: 'suite-security',
    name: 'Sanitization & Export Guards',
    category: 'Security',
    passed: 38,
    failed: 0,
    skipped: 0,
    flaky: 0,
    coveragePct: 91,
    durationSec: 18,
  },
];

const DEFAULT_HISTORY: TestRunSnapshot[] = [
  { id: 'run-1', label: 'D1', passRatePct: 94.2, coveragePct: 78.4 },
  { id: 'run-2', label: 'D2', passRatePct: 95.8, coveragePct: 79.8 },
  { id: 'run-3', label: 'D3', passRatePct: 93.6, coveragePct: 80.5 },
  { id: 'run-4', label: 'D4', passRatePct: 96.4, coveragePct: 82.1 },
  { id: 'run-5', label: 'D5', passRatePct: 97.9, coveragePct: 83.2 },
  { id: 'run-6', label: 'D6', passRatePct: 98.5, coveragePct: 84.1 },
];

function createDefaultState(): TestQualityState {
  return {
    targetCoveragePct: 80,
    targetPassRatePct: 95,
    suites: DEFAULT_SUITES.map((s) => ({ ...s })),
    history: DEFAULT_HISTORY.map((h) => ({ ...h })),
  };
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function loadState(): TestQualityState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = safeJsonParse<Partial<TestQualityState>>(raw, {});
    if (!Array.isArray(parsed.suites) || parsed.suites.length === 0) {
      return createDefaultState();
    }
    return {
      targetCoveragePct: clamp(Number(parsed.targetCoveragePct ?? 80), 50, 100),
      targetPassRatePct: clamp(Number(parsed.targetPassRatePct ?? 95), 50, 100),
      suites: parsed.suites.map((s, i) => ({
        id: typeof s.id === 'string' && s.id ? s.id : `suite-${i}`,
        name: sanitizePlainText(String(s.name ?? 'Test Suite'), 48),
        category:
          s.category === 'Unit' ||
          s.category === 'Integration' ||
          s.category === 'E2E' ||
          s.category === 'Security'
            ? s.category
            : 'Unit',
        passed: Math.max(0, Math.round(Number(s.passed ?? 0))),
        failed: Math.max(0, Math.round(Number(s.failed ?? 0))),
        skipped: Math.max(0, Math.round(Number(s.skipped ?? 0))),
        flaky: Math.max(0, Math.round(Number(s.flaky ?? 0))),
        coveragePct: clamp(Number(s.coveragePct ?? 0), 0, 100),
        durationSec: Math.max(0, Math.round(Number(s.durationSec ?? 0))),
      })),
      history:
        Array.isArray(parsed.history) && parsed.history.length > 0
          ? parsed.history.slice(-10).map((h, i) => ({
              id: typeof h.id === 'string' && h.id ? h.id : `run-${i}`,
              label: sanitizePlainText(String(h.label ?? `R${i + 1}`), 12),
              passRatePct: clamp(Number(h.passRatePct ?? 0), 0, 100),
              coveragePct: clamp(Number(h.coveragePct ?? 0), 0, 100),
            }))
          : DEFAULT_HISTORY.map((h) => ({ ...h })),
    };
  } catch {
    return createDefaultState();
  }
}

interface RingProps {
  value: number;
  label: string;
  sublabel: string;
  stroke: string;
  textClass: string;
  size?: number;
}

const MetricRing: React.FC<RingProps> = ({
  value,
  label,
  sublabel,
  stroke,
  textClass,
  size = 76,
}) => {
  const r = 30;
  const circ = 2 * Math.PI * r;
  const pct = clamp(value, 0, 100);
  const offset = circ * (1 - pct / 100);
  return (
    <div className="flex items-center gap-3">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 76 76" className="w-full h-full -rotate-90">
          <circle
            cx="38"
            cy="38"
            r={r}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="7"
          />
          <circle
            cx="38"
            cy="38"
            r={r}
            fill="none"
            stroke={stroke}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            className="transition-all duration-300"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={`font-mono text-xs font-bold tabular-nums ${textClass}`}>
            {pct.toFixed(1)}%
          </span>
        </div>
      </div>
      <div className="min-w-0">
        <div className="text-xs font-semibold text-slate-900">{label}</div>
        <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">{sublabel}</div>
      </div>
    </div>
  );
};

interface TestCoverageWidgetProps {
  project: ProjectState;
  currentDay: number;
  expanded?: boolean;
  onExpand?: () => void;
}

export const TestCoverageWidget: React.FC<TestCoverageWidgetProps> = ({
  project,
  currentDay,
  expanded = false,
  onExpand,
}) => {
  const [state, setState] = useState<TestQualityState>(loadState);
  const [newSuiteName, setNewSuiteName] = useState('');
  const [newSuiteCategory, setNewSuiteCategory] =
    useState<TestSuiteMetric['category']>('Unit');
  const [hoveredRunId, setHoveredRunId] = useState<string | null>(null);
  const [runLoggedPulse, setRunLoggedPulse] = useState(false);
  const runLoggedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (runLoggedTimerRef.current !== null) {
        window.clearTimeout(runLoggedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  const metrics = useMemo(() => {
    const totalPassed = state.suites.reduce((s, x) => s + x.passed, 0);
    const totalFailed = state.suites.reduce((s, x) => s + x.failed, 0);
    const totalSkipped = state.suites.reduce((s, x) => s + x.skipped, 0);
    const totalFlaky = state.suites.reduce((s, x) => s + x.flaky, 0);
    const totalDuration = state.suites.reduce((s, x) => s + x.durationSec, 0);
    const executed = totalPassed + totalFailed;
    const passRatePct = executed > 0 ? Math.round((totalPassed / executed) * 1000) / 10 : 100;

    // Weighted average coverage by suite test volume (falls back to simple average)
    const volumeSum = state.suites.reduce((s, x) => s + x.passed + x.failed + x.skipped, 0);
    const coveragePct =
      volumeSum > 0
        ? Math.round(
            (state.suites.reduce(
              (s, x) => s + x.coveragePct * (x.passed + x.failed + x.skipped),
              0
            ) /
              volumeSum) *
              10
          ) / 10
        : state.suites.length > 0
          ? Math.round(
              (state.suites.reduce((s, x) => s + x.coveragePct, 0) / state.suites.length) * 10
            ) / 10
          : 0;

    // Live Acceptance Criteria (Gherkin) coverage across Done & Review/QA stories
    const verifiedScope = project.stories.filter(
      (s) => s.column === 'done' || s.column === 'review-qa'
    );
    const gherkinVerified = verifiedScope.filter((s) =>
      s.acceptanceCriteria?.some(
        (ac) => ac.given.trim() && ac.when.trim() && ac.then.trim()
      )
    ).length;
    const gherkinPct =
      verifiedScope.length > 0
        ? Math.round((gherkinVerified / verifiedScope.length) * 100)
        : 100;

    const covPass = coveragePct >= state.targetCoveragePct;
    const passPass = passRatePct >= state.targetPassRatePct;
    const gateStatus: 'Passing' | 'Watch' | 'Failing' =
      covPass && passPass && totalFailed <= 2
        ? 'Passing'
        : totalFailed >= 8 || passRatePct < state.targetPassRatePct - 8 || coveragePct < state.targetCoveragePct - 10
          ? 'Failing'
          : 'Watch';

    return {
      totalPassed,
      totalFailed,
      totalSkipped,
      totalFlaky,
      executed,
      totalDuration,
      passRatePct,
      coveragePct,
      gherkinVerified,
      gherkinTotal: verifiedScope.length,
      gherkinPct,
      covPass,
      passPass,
      gateStatus,
    };
  }, [state, project.stories]);

  const handleLogRun = () => {
    const label = `D${currentDay}`;
    setState((prev) => ({
      ...prev,
      history: [
        ...prev.history.slice(-9),
        {
          id: `run-${Date.now()}`,
          label,
          passRatePct: metrics.passRatePct,
          coveragePct: metrics.coveragePct,
        },
      ],
    }));
    setRunLoggedPulse(true);
    if (runLoggedTimerRef.current !== null) {
      window.clearTimeout(runLoggedTimerRef.current);
    }
    runLoggedTimerRef.current = window.setTimeout(() => {
      setRunLoggedPulse(false);
      runLoggedTimerRef.current = null;
    }, 1400);
  };

  const handleAddSuite = () => {
    const clean = sanitizePlainText(newSuiteName, 48).trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      suites: [
        ...prev.suites,
        {
          id: `suite-${Date.now()}`,
          name: clean,
          category: newSuiteCategory,
          passed: 12,
          failed: 0,
          skipped: 0,
          flaky: 0,
          coveragePct: 80,
          durationSec: 10,
        },
      ],
    }));
    setNewSuiteName('');
  };

  const updateSuite = (id: string, patch: Partial<Omit<TestSuiteMetric, 'id'>>) => {
    setState((prev) => ({
      ...prev,
      suites: prev.suites.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const handleExportCsv = () => {
    const header = [
      'Sprint',
      'Suite',
      'Category',
      'Passed',
      'Failed',
      'Skipped',
      'Flaky',
      'Pass Rate %',
      'Coverage %',
      'Duration (s)',
    ];
    const rows = [
      header.map(neutralizeCsvCell).join(','),
      ...state.suites.map((s) => {
        const ex = s.passed + s.failed;
        const pr = ex > 0 ? ((s.passed / ex) * 100).toFixed(1) : '100.0';
        return [
          project.sprint.title,
          s.name,
          s.category,
          s.passed,
          s.failed,
          s.skipped,
          s.flaky,
          pr,
          s.coveragePct,
          s.durationSec,
        ]
          .map(neutralizeCsvCell)
          .join(',');
      }),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${sanitizeFilename(`${project.sprint.title}-test-coverage`, 'test-coverage')}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    appendAuditEvent({
      actor: project.displayName,
      category: 'export',
      action: 'Exported Test Coverage CSV',
      detail: `${project.sprint.title} · ${metrics.passRatePct}% pass rate · ${metrics.coveragePct}% coverage`,
      severity: 'info',
    });
  };

  const gateTone =
    metrics.gateStatus === 'Passing'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : metrics.gateStatus === 'Watch'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-rose-50 text-rose-800 border-rose-200';

  const covStroke =
    metrics.coveragePct >= state.targetCoveragePct
      ? '#059669'
      : metrics.coveragePct >= state.targetCoveragePct - 10
        ? '#D97706'
        : '#E11D48';

  const passStroke =
    metrics.passRatePct >= state.targetPassRatePct
      ? '#059669'
      : metrics.passRatePct >= state.targetPassRatePct - 8
        ? '#D97706'
        : '#E11D48';

  // Sparkline geometry
  const spW = 240;
  const spH = 68;
  const spPad = 10;
  const hist = state.history;
  const spMin = 60;
  const spMax = 100;
  const xFor = (i: number) =>
    hist.length > 1 ? spPad + (i / (hist.length - 1)) * (spW - spPad * 2) : spW / 2;
  const yFor = (v: number) =>
    spPad + (1 - (clamp(v, spMin, spMax) - spMin) / (spMax - spMin)) * (spH - spPad * 2);

  const passPath = hist
    .map((h, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(h.passRatePct).toFixed(1)}`)
    .join(' ');
  const covPath = hist
    .map((h, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(h.coveragePct).toFixed(1)}`)
    .join(' ');

  return (
    <section
      aria-label="Test coverage and automated test pass rate"
      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <FlaskConical className="w-4 h-4 text-blue-700 shrink-0" />
            <h3 className="text-sm font-bold text-slate-900">
              Test Coverage &amp; Automated Pass Rate
            </h3>
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold ${gateTone}`}>
              {metrics.gateStatus === 'Passing' ? (
                <ShieldCheck className="w-3 h-3" />
              ) : (
                <AlertTriangle className="w-3 h-3" />
              )}
              Quality Gate: {metrics.gateStatus}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Local sprint QA metrics across Unit, Integration, E2E, and Security suites · {metrics.executed} executed ({metrics.totalDuration}s total).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleLogRun}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-50"
            title="Append current snapshot to the trend chart"
          >
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            {runLoggedPulse ? 'Run Logged' : 'Log Run'}
          </button>
          {expanded && (
            <>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="w-3 h-3" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => setState(createDefaultState())}
                title="Reset test suite metrics to defaults"
                className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:bg-slate-50"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </>
          )}
          {!expanded && onExpand && (
            <button
              type="button"
              onClick={onExpand}
              className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-50"
            >
              Manage Suites
            </button>
          )}
        </div>
      </div>

      {/* Primary KPI Rings + Trend Sparkline */}
      <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-center">
        <MetricRing
          value={metrics.passRatePct}
          label="Automated Pass Rate"
          sublabel={`${metrics.totalPassed} pass · ${metrics.totalFailed} fail · ${metrics.totalFlaky} flaky`}
          stroke={passStroke}
          textClass={metrics.passPass ? 'text-emerald-700' : 'text-amber-700'}
        />

        <MetricRing
          value={metrics.coveragePct}
          label="Code Coverage"
          sublabel={`Target ≥ ${state.targetCoveragePct}% · ${metrics.totalSkipped} skipped`}
          stroke={covStroke}
          textClass={metrics.covPass ? 'text-emerald-700' : 'text-amber-700'}
        />

        {/* Gherkin Acceptance Criteria Verification (Live from Project Stories) */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-700">Gherkin AC Verified</span>
            <span className="font-mono font-bold text-slate-900 tabular-nums">
              {metrics.gherkinPct}%
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                metrics.gherkinPct >= 80 ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
              style={{ width: `${metrics.gherkinPct}%` }}
            />
          </div>
          <div className="text-[10.5px] text-slate-500 tabular-nums">
            {metrics.gherkinVerified}/{metrics.gherkinTotal} Review/Done stories with Given/When/Then
          </div>
        </div>

        {/* Interactive SVG Trend Sparkline */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 space-y-1">
          {(() => {
            const activeRun =
              hoveredRunId !== null
                ? hist.find((h) => h.id === hoveredRunId) ?? null
                : null;
            return (
              <>
                <div className="flex items-center justify-between text-[10.5px] gap-1">
                  <span className="font-semibold text-slate-700 truncate">
                    {activeRun
                      ? `${activeRun.label}: ${activeRun.passRatePct.toFixed(1)}% · ${activeRun.coveragePct.toFixed(1)}%`
                      : `Trend (${hist.length} runs)`}
                  </span>
                  <span className="inline-flex items-center gap-2 text-slate-500 font-mono shrink-0">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-0.5 bg-emerald-600 inline-block" />
                      Pass
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-0.5 bg-blue-600 inline-block" />
                      Cov
                    </span>
                  </span>
                </div>
                <svg
                  viewBox={`0 0 ${spW} ${spH}`}
                  className="w-full h-[54px]"
                  role="img"
                  aria-label="Automated pass rate and code coverage trend"
                  onMouseLeave={() => setHoveredRunId(null)}
                >
                  {/* Target coverage reference */}
                  <line
                    x1={spPad}
                    y1={yFor(state.targetCoveragePct)}
                    x2={spW - spPad}
                    y2={yFor(state.targetCoveragePct)}
                    stroke="#94A3B8"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                  <path d={covPath} fill="none" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" />
                  <path d={passPath} fill="none" stroke="#059669" strokeWidth="2" strokeLinecap="round" />
                  {hist.map((run, i) => {
                    const x = xFor(i);
                    const isActive =
                      hoveredRunId === run.id ||
                      (hoveredRunId === null && i === hist.length - 1);
                    return (
                      <g
                        key={run.id}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredRunId(run.id)}
                      >
                        <rect
                          x={x - 10}
                          y={0}
                          width={20}
                          height={spH}
                          fill="transparent"
                        />
                        {hoveredRunId === run.id && (
                          <line
                            x1={x}
                            y1={spPad}
                            x2={x}
                            y2={spH - spPad}
                            stroke="#94A3B8"
                            strokeOpacity="0.4"
                            strokeWidth="1"
                          />
                        )}
                        <circle
                          cx={x}
                          cy={yFor(run.coveragePct)}
                          r={isActive ? 3.5 : 2}
                          fill="#2563EB"
                          stroke="#FFFFFF"
                          strokeWidth="1"
                        />
                        <circle
                          cx={x}
                          cy={yFor(run.passRatePct)}
                          r={isActive ? 3.5 : 2}
                          fill="#059669"
                          stroke="#FFFFFF"
                          strokeWidth="1"
                        />
                      </g>
                    );
                  })}
                </svg>
              </>
            );
          })()}
        </div>
      </div>

      {/* Test Execution Outcome Stacked Bar */}
      {(() => {
        const totalAll = Math.max(
          1,
          metrics.totalPassed + metrics.totalFailed + metrics.totalSkipped
        );
        const passPctBar = (metrics.totalPassed / totalAll) * 100;
        const failPctBar = (metrics.totalFailed / totalAll) * 100;
        const skipPctBar = (metrics.totalSkipped / totalAll) * 100;
        return (
          <div className="px-4 pb-3 space-y-1.5">
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden flex">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${passPctBar}%` }}
                title={`${metrics.totalPassed} passed (${passPctBar.toFixed(1)}%)`}
              />
              <div
                className="h-full bg-rose-500 transition-all duration-300"
                style={{ width: `${failPctBar}%` }}
                title={`${metrics.totalFailed} failed (${failPctBar.toFixed(1)}%)`}
              />
              <div
                className="h-full bg-slate-300 transition-all duration-300"
                style={{ width: `${skipPctBar}%` }}
                title={`${metrics.totalSkipped} skipped (${skipPctBar.toFixed(1)}%)`}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono text-slate-500 tabular-nums">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  {metrics.totalPassed} passed
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  {metrics.totalFailed} failed
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-slate-300" />
                  {metrics.totalSkipped} skipped
                </span>
                {metrics.totalFlaky > 0 && (
                  <span className="text-amber-700 font-semibold">
                    {metrics.totalFlaky} flaky flagged
                  </span>
                )}
              </div>
              <span>{metrics.totalPassed + metrics.totalFailed + metrics.totalSkipped} total specs</span>
            </div>
          </div>
        );
      })()}

      {/* Compact Suite Chips (Overview mode) */}
      {!expanded && (
        <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/50 flex flex-wrap items-center gap-2 text-[11px]">
          {state.suites.map((s) => {
            const ex = s.passed + s.failed;
            const pr = ex > 0 ? Math.round((s.passed / ex) * 100) : 100;
            return (
              <span
                key={s.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 bg-white font-mono tabular-nums text-slate-700"
              >
                <span className="font-sans font-semibold text-slate-900">
                  {s.category}
                </span>
                <span className={s.failed > 0 ? 'text-amber-700 font-semibold' : 'text-emerald-700 font-semibold'}>
                  {pr}% pass
                </span>
                <span className="text-slate-300">·</span>
                <span className="text-blue-700">{s.coveragePct}% cov</span>
              </span>
            );
          })}
        </div>
      )}

      {/* Full Editable Suites Table (Expanded mode) */}
      {expanded && (
        <>
          {/* Gate Target Controls */}
          <div className="px-4 py-2.5 border-t border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="font-medium">Pass Rate Gate ≥</span>
              <input
                type="number"
                min={50}
                max={100}
                value={state.targetPassRatePct}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    targetPassRatePct: clamp(Number(e.target.value) || 95, 50, 100),
                  }))
                }
                className="w-14 px-1.5 py-0.5 text-center font-mono border border-slate-200 rounded bg-white"
              />
              <span>%</span>
            </label>
            <label className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="font-medium">Coverage Gate ≥</span>
              <input
                type="number"
                min={50}
                max={100}
                value={state.targetCoveragePct}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    targetCoveragePct: clamp(Number(e.target.value) || 80, 50, 100),
                  }))
                }
                className="w-14 px-1.5 py-0.5 text-center font-mono border border-slate-200 rounded bg-white"
              />
              <span>%</span>
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[740px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2 font-semibold">Test Suite</th>
                  <th className="px-2 py-2 font-semibold w-28">Type</th>
                  <th className="px-2 py-2 font-semibold text-center w-20">Passed</th>
                  <th className="px-2 py-2 font-semibold text-center w-20">Failed</th>
                  <th className="px-2 py-2 font-semibold text-center w-20">Skipped</th>
                  <th className="px-2 py-2 font-semibold text-center w-20">Flaky</th>
                  <th className="px-2 py-2 font-semibold text-center w-24">Coverage %</th>
                  <th className="px-2 py-2 font-semibold text-center w-20">Time (s)</th>
                  <th className="px-3 py-2 font-semibold text-right w-24">Pass Rate</th>
                  <th className="px-2 py-2 w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.suites.map((s) => {
                  const ex = s.passed + s.failed;
                  const pr = ex > 0 ? Math.round((s.passed / ex) * 1000) / 10 : 100;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2 font-semibold text-slate-900">{s.name}</td>
                      <td className="px-2 py-2">
                        <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10.5px] font-semibold text-slate-700">
                          {s.category}
                        </span>
                      </td>
                      <td className="px-2 py-2 text-center">
                        <input
                          type="number"
                          min={0}
                          value={s.passed}
                          onChange={(e) =>
                            updateSuite(s.id, { passed: Math.max(0, Math.round(Number(e.target.value) || 0)) })
                          }
                          className="w-16 px-1.5 py-1 text-center font-mono border border-slate-200 rounded bg-white"
                        />
                      </td>
                      <td className="px-2 py-2 text-center">
                        <input
                          type="number"
                          min={0}
                          value={s.failed}
                          onChange={(e) =>
                            updateSuite(s.id, { failed: Math.max(0, Math.round(Number(e.target.value) || 0)) })
                          }
                          className="w-16 px-1.5 py-1 text-center font-mono border border-slate-200 rounded bg-white"
                        />
                      </td>
                      <td className="px-2 py-2 text-center">
                        <input
                          type="number"
                          min={0}
                          value={s.skipped}
                          onChange={(e) =>
                            updateSuite(s.id, { skipped: Math.max(0, Math.round(Number(e.target.value) || 0)) })
                          }
                          className="w-16 px-1.5 py-1 text-center font-mono border border-slate-200 rounded bg-white"
                        />
                      </td>
                      <td className="px-2 py-2 text-center">
                        <input
                          type="number"
                          min={0}
                          value={s.flaky}
                          onChange={(e) =>
                            updateSuite(s.id, { flaky: Math.max(0, Math.round(Number(e.target.value) || 0)) })
                          }
                          className="w-16 px-1.5 py-1 text-center font-mono border border-slate-200 rounded bg-white"
                        />
                      </td>
                      <td className="px-2 py-2 text-center">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={s.coveragePct ?? 0}
                          onChange={(e) =>
                            updateSuite(s.id, {
                              coveragePct: clamp(Number(e.target.value) || 0, 0, 100),
                            })
                          }
                          className="w-16 px-1.5 py-1 text-center font-mono border border-slate-200 rounded bg-white"
                        />
                      </td>
                      <td className="px-2 py-2 text-center">
                        <input
                          type="number"
                          min={0}
                          value={s.durationSec ?? 0}
                          onChange={(e) =>
                            updateSuite(s.id, {
                              durationSec: Math.max(0, Math.round(Number(e.target.value) || 0)),
                            })
                          }
                          aria-label={`Duration in seconds for ${s.name}`}
                          className="w-14 px-1.5 py-1 text-center font-mono border border-slate-200 rounded bg-white"
                        />
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold tabular-nums">
                        <span
                          className={
                            pr >= state.targetPassRatePct
                              ? 'text-emerald-700'
                              : pr >= state.targetPassRatePct - 8
                                ? 'text-amber-700'
                                : 'text-rose-700'
                          }
                        >
                          {pr.toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-2 py-2 text-right">
                        {state.suites.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setState((prev) => ({
                                ...prev,
                                suites: prev.suites.filter((x) => x.id !== s.id),
                              }))
                            }
                            aria-label={`Remove ${s.name}`}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/50 flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newSuiteName}
              onChange={(e) => setNewSuiteName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddSuite();
              }}
              placeholder="Add test suite name..."
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white flex-1 min-w-[160px]"
            />
            <select
              value={newSuiteCategory}
              onChange={(e) =>
                setNewSuiteCategory(e.target.value as TestSuiteMetric['category'])
              }
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
            >
              <option value="Unit">Unit</option>
              <option value="Integration">Integration</option>
              <option value="E2E">E2E</option>
              <option value="Security">Security</option>
            </select>
            <button
              type="button"
              onClick={handleAddSuite}
              disabled={!newSuiteName.trim()}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Suite
            </button>
          </div>
        </>
      )}
    </section>
  );
};
