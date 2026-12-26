import React, { useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Flame,
  Info,
  ShieldAlert,
} from 'lucide-react';
import { DEFAULT_HISTORICAL_SPRINTS, DEFAULT_WIP_LIMITS, KANBAN_COLUMNS } from '../data/defaultProject';
import { ProjectState, WorkspaceView } from '../types/agile';
import { computeBurndownSeries } from '../utils/rubricAudit';
import { safeJsonParse } from '../utils/security';

interface SprintHealthInsightsProps {
  project: ProjectState;
  currentDay?: number;
  onNavigateView?: (view: WorkspaceView) => void;
  compact?: boolean;
}

interface HealthAlert {
  id: string;
  severity: 'critical' | 'warning' | 'info' | 'good';
  title: string;
  detail: string;
  targetView?: WorkspaceView;
  ctaLabel?: string;
}

interface SafeStoredRisk {
  id: string;
  title: string;
  category: 'R' | 'O' | 'A' | 'M';
  likelihood?: number;
  impact?: number;
}

export const SprintHealthInsights: React.FC<SprintHealthInsightsProps> = ({
  project,
  currentDay,
  onNavigateView,
  compact = false,
}) => {
  const analysis = useMemo(() => {
    const effectiveProject: ProjectState =
      currentDay != null
        ? { ...project, sprint: { ...project.sprint, currentDay } }
        : project;

    const burndown = computeBurndownSeries(effectiveProject);
    const wipLimits = project.wipLimits ?? DEFAULT_WIP_LIMITS;
    const historical = project.historicalSprints ?? DEFAULT_HISTORICAL_SPRINTS;
    const alerts: HealthAlert[] = [];
    let score = 100;

    // 1. Pace & Burn Forecast
    if (burndown.remainingPoints === 0) {
      alerts.push({
        id: 'pace-complete',
        severity: 'good',
        title: 'All sprint scope delivered',
        detail: `${burndown.completedPoints}/${burndown.totalPoints} pts completed.`,
        targetView: 'burndown',
        ctaLabel: 'View Burndown',
      });
    } else if (burndown.projectedEndRemaining > 0) {
      const gap = burndown.projectedEndRemaining;
      const severe = gap >= Math.max(8, burndown.totalPoints * 0.25);
      score -= severe ? 24 : 14;
      alerts.push({
        id: 'pace-behind',
        severity: severe ? 'critical' : 'warning',
        title: `Projected carryover of ${gap} pts`,
        detail: `Burning ${burndown.avgDailyVelocity} pts/day; need ${burndown.requiredDailyRate} pts/day to finish on Day ${effectiveProject.sprint.durationDays}.`,
        targetView: 'burndown',
        ctaLabel: 'Inspect Burndown',
      });
    } else {
      alerts.push({
        id: 'pace-ok',
        severity: 'good',
        title: 'Sprint pace is on track',
        detail: `Burning ${burndown.avgDailyVelocity} pts/day (target ${burndown.requiredDailyRate} pts/day). Est. finish Day ${burndown.projectedFinishDay ?? effectiveProject.sprint.currentDay}.`,
      });
    }

    // 2. WIP Limit Breaches
    const breachedCols = KANBAN_COLUMNS.map((col) => {
      const limit = wipLimits[col.id];
      const count = project.stories.filter((s) => s.column === col.id).length;
      return { col, limit, count, over: Boolean(limit && limit > 0 && count > limit) };
    }).filter((c) => c.over);

    if (breachedCols.length > 0) {
      score -= Math.min(20, breachedCols.length * 10);
      alerts.push({
        id: 'wip-breach',
        severity: 'warning',
        title: `${breachedCols.length} column(s) exceed WIP limits`,
        detail: breachedCols
          .map((c) => `${c.col.title} (${c.count}/${c.limit})`)
          .join(', '),
        targetView: 'board',
        ctaLabel: 'Open Board',
      });
    }

    // 3. Flagged / Blocked Stories
    const flagged = project.stories.filter((s) => s.flagged);
    if (flagged.length > 0) {
      const blockedPts = flagged.reduce((sum, s) => sum + (s.estimate ?? 0), 0);
      score -= Math.min(20, flagged.length * 8);
      alerts.push({
        id: 'flagged-blockers',
        severity: flagged.length >= 2 ? 'critical' : 'warning',
        title: `${flagged.length} blocked/flagged item(s) (${blockedPts} pts)`,
        detail: flagged
          .slice(0, 3)
          .map((s) => `#${s.number} ${s.title}`)
          .join(' · '),
        targetView: 'board',
        ctaLabel: 'Unblock on Board',
      });
    }

    // 4. Missing Estimates in Active Sprint Columns
    const unestimatedActive = project.stories.filter(
      (s) =>
        (s.column === 'sprint-backlog' ||
          s.column === 'in-progress' ||
          s.column === 'review-qa') &&
        (!s.estimate || s.estimate <= 0)
    );
    if (unestimatedActive.length > 0) {
      score -= 8;
      alerts.push({
        id: 'missing-estimates',
        severity: 'info',
        title: `${unestimatedActive.length} active item(s) missing story points`,
        detail: 'Unestimated work reduces forecast and velocity accuracy.',
        targetView: 'board',
        ctaLabel: 'Estimate Stories',
      });
    }

    // 5. High / Critical SAFe Program Risks
    try {
      const parsed = safeJsonParse<{ risks?: SafeStoredRisk[] } | null>(
        localStorage.getItem('safe-pi-planning-state-v1'),
        null
      );
      const activeHighRisks = (parsed?.risks ?? []).filter(
        (r) =>
          r.category !== 'R' &&
          (r.likelihood ?? 3) * (r.impact ?? 3) >= 10
      );
      if (activeHighRisks.length > 0) {
        score -= Math.min(18, activeHighRisks.length * 7);
        alerts.push({
          id: 'safe-high-risks',
          severity: activeHighRisks.some(
            (r) => (r.likelihood ?? 3) * (r.impact ?? 3) >= 16
          )
            ? 'critical'
            : 'warning',
          title: `${activeHighRisks.length} high/critical SAFe risk(s) active`,
          detail: activeHighRisks
            .slice(0, 2)
            .map((r) => `${r.title} (${(r.likelihood ?? 3) * (r.impact ?? 3)})`)
            .join(' · '),
          targetView: 'safe',
          ctaLabel: 'Open Risk Matrix',
        });
      }
    } catch {
      // ignore storage errors
    }

    // 6. Historical Predictability Check
    if (historical.length > 0) {
      const avgPred = Math.round(
        historical.reduce(
          (sum, h) =>
            sum +
            (h.committedPoints > 0
              ? (h.completedPoints / h.committedPoints) * 100
              : 0),
          0
        ) / historical.length
      );
      if (avgPred < 75) {
        score -= 10;
        alerts.push({
          id: 'low-predictability',
          severity: 'warning',
          title: `Historical predictability is low (${avgPred}%)`,
          detail: 'Consider reducing sprint commitment closer to average completed velocity.',
        });
      }
    }

    score = Math.max(0, Math.min(100, score));
    const status =
      score >= 82 ? 'Healthy' : score >= 60 ? 'Watch' : 'At Risk';

    return { score, status, alerts };
  }, [project, currentDay]);

  const statusStyle =
    analysis.status === 'Healthy'
      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
      : analysis.status === 'Watch'
        ? 'bg-amber-50 border-amber-200 text-amber-900'
        : 'bg-rose-50 border-rose-200 text-rose-800';

  const ringColor =
    analysis.status === 'Healthy'
      ? '#059669'
      : analysis.status === 'Watch'
        ? '#D97706'
        : '#E11D48';

  const visibleAlerts = compact ? analysis.alerts.slice(0, 4) : analysis.alerts;

  return (
    <section
      aria-label="Automated sprint health insights and risk alerts"
      className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-3">
          <div className="relative w-11 h-11 shrink-0">
            <svg viewBox="0 0 36 36" className="w-11 h-11 -rotate-90">
              <circle
                cx="18"
                cy="18"
                r="15"
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="3.5"
              />
              <circle
                cx="18"
                cy="18"
                r="15"
                fill="none"
                stroke={ringColor}
                strokeWidth="3.5"
                strokeDasharray={`${(analysis.score / 100) * 94.2} 94.2`}
                strokeLinecap="round"
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center font-mono text-[11px] font-bold text-slate-900 tabular-nums">
              {analysis.score}
            </span>
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-blue-700" />
              Automated Sprint Health Insights
            </h2>
            <p className="text-[11.5px] text-slate-500">
              Live signals across burndown pace, WIP limits, blockers, estimates, and SAFe risks.
            </p>
          </div>
        </div>

        <span
          className={`px-2.5 py-1 rounded-md border text-[11px] font-bold uppercase tracking-wide ${statusStyle}`}
        >
          {analysis.status}
        </span>
      </div>

      <div className={`grid gap-2 ${compact ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
        {visibleAlerts.map((alert) => {
          const cardTone =
            alert.severity === 'critical'
              ? 'bg-rose-50/70 border-rose-200 text-rose-950'
              : alert.severity === 'warning'
                ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                : alert.severity === 'info'
                  ? 'bg-blue-50/60 border-blue-200 text-blue-950'
                  : 'bg-emerald-50/60 border-emerald-200 text-emerald-950';
          const Icon =
            alert.severity === 'critical'
              ? Flame
              : alert.severity === 'warning'
                ? AlertTriangle
                : alert.severity === 'info'
                  ? Info
                  : CheckCircle2;
          const iconTone =
            alert.severity === 'critical'
              ? 'text-rose-600'
              : alert.severity === 'warning'
                ? 'text-amber-600'
                : alert.severity === 'info'
                  ? 'text-blue-600'
                  : 'text-emerald-600';

          return (
            <div
              key={alert.id}
              className={`rounded-lg border px-3 py-2.5 flex items-start justify-between gap-2.5 ${cardTone}`}
            >
              <div className="flex items-start gap-2 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconTone}`} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold leading-snug">
                    {alert.title}
                  </div>
                  <p className="text-[11px] opacity-80 leading-snug mt-0.5 truncate sm:whitespace-normal">
                    {alert.detail}
                  </p>
                </div>
              </div>
              {alert.targetView && alert.ctaLabel && onNavigateView && (
                <button
                  type="button"
                  onClick={() => onNavigateView(alert.targetView!)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-semibold rounded bg-white/80 hover:bg-white border border-current/15 shrink-0 transition-colors whitespace-nowrap"
                >
                  {alert.ctaLabel}
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {analysis.alerts.some((a) => a.severity === 'critical') && (
        <div className="flex items-center gap-1.5 text-[11px] text-rose-700 font-medium">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          Review critical alerts before sprint commitment or executive PDF distribution.
        </div>
      )}
    </section>
  );
};
