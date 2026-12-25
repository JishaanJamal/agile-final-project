import { jsPDF } from 'jspdf';
import {
  DEFAULT_HISTORICAL_SPRINTS,
  DEFAULT_INCIDENTS,
  DEFAULT_SECURITY_ITEMS,
  KANBAN_COLUMNS,
} from '../data/defaultProject';
import { ProjectState, TaskAuditResult } from '../types/agile';
import { computeBurndownSeries } from './rubricAudit';
import {
  appendAuditEvent,
  safeJsonParse,
  sanitizeFilename,
} from './security';

interface GoalKeyResult {
  id: string;
  label: string;
  current: number;
  target: number;
  unit: string;
}

interface GoalRecord {
  id: string;
  title: string;
  owner: string;
  quarter: string;
  status: 'on-track' | 'at-risk' | 'behind';
  keyResults: GoalKeyResult[];
}

interface PiObjectiveRecord {
  id: string;
  team: string;
  title: string;
  committed: boolean;
  planValue: number;
  actualValue: number;
}

type RoamCategory = 'R' | 'O' | 'A' | 'M';

interface SafeRiskRecord {
  id: string;
  title: string;
  category: RoamCategory;
  owner: string;
  likelihood?: number;
  impact?: number;
}

interface SafePersistedRecord {
  prePiChecks?: Record<string, boolean>;
  risks?: SafeRiskRecord[];
  votes?: Record<number, number>;
}

const DEFAULT_GOALS_FALLBACK: GoalRecord[] = [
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

const DEFAULT_OBJECTIVES_FALLBACK: PiObjectiveRecord[] = [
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

const DEFAULT_SAFE_FALLBACK: Required<SafePersistedRecord> = {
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

const ROAM_LABELS: Record<RoamCategory, string> = {
  R: 'Resolved',
  O: 'Owned',
  A: 'Accepted',
  M: 'Mitigated',
};

type Rgb = [number, number, number];

const COLORS = {
  navy: [15, 23, 42] as Rgb,
  slate900: [15, 23, 42] as Rgb,
  slate700: [51, 65, 85] as Rgb,
  slate600: [71, 85, 105] as Rgb,
  slate500: [100, 116, 139] as Rgb,
  slate400: [148, 163, 184] as Rgb,
  slate300: [203, 213, 225] as Rgb,
  slate200: [226, 232, 240] as Rgb,
  slate100: [241, 245, 249] as Rgb,
  slate50: [248, 250, 252] as Rgb,
  white: [255, 255, 255] as Rgb,
  blue700: [29, 78, 216] as Rgb,
  blue600: [37, 99, 235] as Rgb,
  blue100: [219, 234, 254] as Rgb,
  emerald700: [4, 120, 87] as Rgb,
  emerald600: [5, 150, 105] as Rgb,
  emerald100: [209, 250, 229] as Rgb,
  amber700: [180, 83, 9] as Rgb,
  amber600: [217, 119, 6] as Rgb,
  amber100: [254, 243, 199] as Rgb,
  orange600: [234, 88, 12] as Rgb,
  orange100: [255, 237, 213] as Rgb,
  rose700: [190, 18, 60] as Rgb,
  rose600: [225, 29, 72] as Rgb,
  rose100: [255, 228, 230] as Rgb,
};

function getScoreStyle(score: number): {
  level: 'Low' | 'Medium' | 'High' | 'Critical';
  bg: Rgb;
  fg: Rgb;
  cellBg: Rgb;
} {
  if (score >= 16) {
    return {
      level: 'Critical',
      bg: COLORS.rose700,
      fg: COLORS.white,
      cellBg: [254, 205, 211],
    };
  }
  if (score >= 10) {
    return {
      level: 'High',
      bg: COLORS.orange600,
      fg: COLORS.white,
      cellBg: [254, 215, 170],
    };
  }
  if (score >= 5) {
    return {
      level: 'Medium',
      bg: COLORS.amber600,
      fg: COLORS.white,
      cellBg: [253, 230, 138],
    };
  }
  return {
    level: 'Low',
    bg: COLORS.emerald700,
    fg: COLORS.white,
    cellBg: [167, 243, 208],
  };
}

function pdfSafeText(value: unknown): string {
  return String(value ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

function truncateText(doc: jsPDF, text: string, maxWidth: number): string {
  const clean = pdfSafeText(text);
  if (doc.getTextWidth(clean) <= maxWidth) return clean;
  let trimmed = clean;
  while (trimmed.length > 1 && doc.getTextWidth(`${trimmed}...`) > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}...`;
}

function loadLiveGoals(): GoalRecord[] {
  try {
    const parsed = safeJsonParse<GoalRecord[]>(
      localStorage.getItem('jira-pro-goals-v1'),
      DEFAULT_GOALS_FALLBACK
    );
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : DEFAULT_GOALS_FALLBACK;
  } catch {
    return DEFAULT_GOALS_FALLBACK;
  }
}

function loadLiveObjectives(): PiObjectiveRecord[] {
  try {
    const parsed = safeJsonParse<PiObjectiveRecord[]>(
      localStorage.getItem('safe-pi-objectives-v1'),
      DEFAULT_OBJECTIVES_FALLBACK
    );
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : DEFAULT_OBJECTIVES_FALLBACK;
  } catch {
    return DEFAULT_OBJECTIVES_FALLBACK;
  }
}

function loadLiveSafeState(): Required<SafePersistedRecord> {
  try {
    const parsed = safeJsonParse<SafePersistedRecord | null>(
      localStorage.getItem('safe-pi-planning-state-v1'),
      null
    );
    if (!parsed || typeof parsed !== 'object') return DEFAULT_SAFE_FALLBACK;
    const defaultScores: Record<string, { likelihood: number; impact: number }> = {
      'risk-1': { likelihood: 4, impact: 4 },
      'risk-2': { likelihood: 4, impact: 3 },
      'risk-3': { likelihood: 2, impact: 3 },
      'risk-4': { likelihood: 1, impact: 2 },
    };
    const risks = Array.isArray(parsed.risks)
      ? parsed.risks.map((r) => ({
          ...r,
          likelihood: Math.min(5, Math.max(1, r.likelihood ?? defaultScores[r.id]?.likelihood ?? 3)),
          impact: Math.min(5, Math.max(1, r.impact ?? defaultScores[r.id]?.impact ?? 3)),
        }))
      : DEFAULT_SAFE_FALLBACK.risks;
    return {
      prePiChecks: parsed.prePiChecks ?? DEFAULT_SAFE_FALLBACK.prePiChecks,
      risks,
      votes: parsed.votes ?? DEFAULT_SAFE_FALLBACK.votes,
    };
  } catch {
    return DEFAULT_SAFE_FALLBACK;
  }
}

function drawSectionHeading(
  doc: jsPDF,
  title: string,
  subtitle: string | undefined,
  x: number,
  y: number,
  width: number
): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLORS.slate900);
  doc.text(pdfSafeText(title.toUpperCase()), x, y);

  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.slate500);
    doc.text(pdfSafeText(subtitle), x + width, y, { align: 'right' });
  }

  doc.setDrawColor(...COLORS.slate300);
  doc.setLineWidth(0.35);
  doc.line(x, y + 2, x + width, y + 2);
  return y + 7;
}

function computeGoalProgress(goal: GoalRecord): number {
  if (!goal.keyResults || goal.keyResults.length === 0) return 0;
  const total = goal.keyResults.reduce((acc, kr) => {
    const ratio = kr.target > 0 ? (kr.current / kr.target) * 100 : 0;
    return acc + Math.min(100, Math.max(0, ratio));
  }, 0);
  return Math.round(total / goal.keyResults.length);
}

export function downloadExecutiveSummaryPdf(
  project: ProjectState,
  audit: {
    earnedPoints: number;
    totalPoints: number;
    passedTasks: number;
    tasks: TaskAuditResult[];
  }
): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const margin = 14;
  const contentW = pageW - margin * 2;

  const burndown = computeBurndownSeries(project);
  const goals = loadLiveGoals();
  const objectives = loadLiveObjectives();
  const safeState = loadLiveSafeState();
  const historical = project.historicalSprints ?? DEFAULT_HISTORICAL_SPRINTS;
  const securityItems = project.securityItems ?? DEFAULT_SECURITY_ITEMS;
  const incidents = project.incidents ?? DEFAULT_INCIDENTS;

  const completionPct =
    burndown.totalPoints > 0
      ? Math.round((burndown.completedPoints / burndown.totalPoints) * 100)
      : 0;

  // Risk metrics
  const scoredRisks = safeState.risks
    .map((r) => {
      const likelihood = Math.min(5, Math.max(1, r.likelihood ?? 3));
      const impact = Math.min(5, Math.max(1, r.impact ?? 3));
      return { ...r, likelihood, impact, score: likelihood * impact };
    })
    .sort((a, b) => b.score - a.score);

  const activeRisks = scoredRisks.filter((r) => r.category !== 'R');
  const totalExposure = activeRisks.reduce((sum, r) => sum + r.score, 0);
  const highCriticalCount = activeRisks.filter((r) => r.score >= 10).length;

  const voteEntries = [1, 2, 3, 4, 5].map((v) => ({
    score: v,
    count: safeState.votes[v] ?? 0,
  }));
  const totalVotes = voteEntries.reduce((sum, e) => sum + e.count, 0);
  const avgConfidence =
    totalVotes > 0
      ? (voteEntries.reduce((sum, e) => sum + e.score * e.count, 0) / totalVotes).toFixed(1)
      : '0.0';

  const avgPredictability =
    historical.length > 0
      ? Math.round(
          historical.reduce(
            (sum, h) =>
              sum +
              (h.committedPoints > 0
                ? (h.completedPoints / h.committedPoints) * 100
                : 0),
            0
          ) / historical.length
        )
      : 0;

  const committedObjPlan = objectives
    .filter((o) => o.committed)
    .reduce((sum, o) => sum + o.planValue, 0);
  const totalObjActual = objectives.reduce((sum, o) => sum + o.actualValue, 0);
  const artPredictability =
    committedObjPlan > 0 ? Math.round((totalObjActual / committedObjPlan) * 100) : 0;

  const paceLabel =
    burndown.remainingPoints === 0
      ? 'Complete'
      : burndown.projectedEndRemaining === 0 && burndown.projectedFinishDay !== null
        ? 'On Track'
        : burndown.projectedFinishDay !== null
          ? 'At Risk'
          : 'No Velocity';

  const paceColor: Rgb =
    paceLabel === 'Complete' || paceLabel === 'On Track'
      ? COLORS.emerald700
      : COLORS.amber700;

  const dateStamp = new Date().toISOString().slice(0, 10);
  const generatedLabel = new Date().toLocaleString();

  // ======================== PAGE 1 ========================
  // Top executive navy banner
  doc.setFillColor(...COLORS.navy);
  doc.rect(0, 0, pageW, 34, 'F');
  doc.setFillColor(...COLORS.blue600);
  doc.rect(0, 34, pageW, 1.3, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(147, 197, 253);
  doc.text('EXECUTIVE SUMMARY REPORT  |  SPRINT, BURNDOWN & RISK CONSOLIDATION', margin, 11.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...COLORS.white);
  doc.text(truncateText(doc, project.sprint.title || 'Active Sprint', 135), margin, 20.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    pdfSafeText(
      `Repository: ${project.githubUsername}/${project.repoName}   |   Window: ${project.sprint.startDate} to ${project.sprint.endDate}   |   Day ${project.sprint.currentDay} of ${project.sprint.durationDays}`
    ),
    margin,
    27.5
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.white);
  doc.text(pdfSafeText(project.displayName), pageW - margin, 18.5, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(148, 163, 184);
  doc.text(pdfSafeText(`Generated ${generatedLabel}`), pageW - margin, 23.5, {
    align: 'right',
  });

  // 4 Executive KPI Cards
  let y = 42;
  const kpiGap = 3.5;
  const kpiW = (contentW - kpiGap * 3) / 4;
  const kpiH = 22;

  const kpis: {
    label: string;
    value: string;
    sub: string;
    accent: Rgb;
  }[] = [
    {
      label: 'SPRINT COMPLETION',
      value: `${completionPct}%`,
      sub: `${burndown.completedPoints} / ${burndown.totalPoints} pts done`,
      accent: completionPct >= 70 ? COLORS.emerald600 : COLORS.blue600,
    },
    {
      label: 'DELIVERY PACE',
      value: paceLabel,
      sub:
        burndown.projectedFinishDay !== null
          ? `Est. Day ${burndown.projectedFinishDay} (${burndown.avgDailyVelocity} pts/d)`
          : `${burndown.requiredDailyRate} pts/d needed`,
      accent: paceColor,
    },
    {
      label: 'ACTIVE RISK EXPOSURE',
      value: String(totalExposure),
      sub: `${highCriticalCount} high/critical  |  ${activeRisks.length} open`,
      accent: highCriticalCount > 0 ? COLORS.orange600 : COLORS.emerald600,
    },
    {
      label: 'RUBRIC & QUALITY',
      value: `${audit.earnedPoints}/${audit.totalPoints} pts`,
      sub: `${audit.passedTasks}/9 tasks  |  Vote ${avgConfidence}/5`,
      accent: audit.passedTasks === 9 ? COLORS.emerald600 : COLORS.blue700,
    },
  ];

  kpis.forEach((kpi, idx) => {
    const cx = margin + idx * (kpiW + kpiGap);
    doc.setFillColor(...COLORS.slate50);
    doc.setDrawColor(...COLORS.slate200);
    doc.setLineWidth(0.3);
    doc.roundedRect(cx, y, kpiW, kpiH, 1.5, 1.5, 'FD');

    doc.setFillColor(...kpi.accent);
    doc.rect(cx, y, kpiW, 1.2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...COLORS.slate500);
    doc.text(kpi.label, cx + 3, y + 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...COLORS.slate900);
    doc.text(pdfSafeText(kpi.value), cx + 3, y + 13.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...COLORS.slate600);
    doc.text(truncateText(doc, kpi.sub, kpiW - 5), cx + 3, y + 18.8);
  });

  y += kpiH + 9;

  // ---------- SECTION 1: SPRINT GOALS & PI OBJECTIVES ----------
  y = drawSectionHeading(
    doc,
    '1. Sprint Goals & PI Objectives',
    `ART Predictability: ${artPredictability}%  |  ${goals.length} OKRs  |  ${objectives.length} Objectives`,
    margin,
    y,
    contentW
  );

  // OKR Goal Cards (up to 4)
  goals.slice(0, 4).forEach((goal) => {
    const pct = computeGoalProgress(goal);
    const barColor: Rgb =
      goal.status === 'on-track'
        ? COLORS.emerald600
        : goal.status === 'at-risk'
          ? COLORS.amber600
          : COLORS.rose600;
    const statusBg: Rgb =
      goal.status === 'on-track'
        ? COLORS.emerald100
        : goal.status === 'at-risk'
          ? COLORS.amber100
          : COLORS.rose100;
    const statusFg: Rgb =
      goal.status === 'on-track'
        ? COLORS.emerald700
        : goal.status === 'at-risk'
          ? COLORS.amber700
          : COLORS.rose700;
    const statusText =
      goal.status === 'on-track'
        ? 'ON TRACK'
        : goal.status === 'at-risk'
          ? 'AT RISK'
          : 'BEHIND';

    const cardH = 17.5;
    doc.setFillColor(...COLORS.white);
    doc.setDrawColor(...COLORS.slate200);
    doc.setLineWidth(0.28);
    doc.roundedRect(margin, y, contentW, cardH, 1.4, 1.4, 'FD');

    // Status pill
    doc.setFillColor(...statusBg);
    doc.roundedRect(margin + contentW - 22, y + 2.8, 19, 4.8, 1, 1, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    doc.setTextColor(...statusFg);
    doc.text(statusText, margin + contentW - 12.5, y + 6.1, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.slate900);
    doc.text(truncateText(doc, goal.title, contentW - 28), margin + 3.5, y + 6.4);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...COLORS.slate500);
    const krSummary = goal.keyResults
      .slice(0, 3)
      .map((kr) => `${kr.label} (${kr.current}/${kr.target}${kr.unit})`)
      .join('  |  ');
    doc.text(
      truncateText(doc, `${goal.quarter}  |  Owner: ${goal.owner}  |  ${krSummary}`, contentW - 26),
      margin + 3.5,
      y + 10.9
    );

    // Progress bar
    const barX = margin + 3.5;
    const barW = contentW - 20;
    doc.setFillColor(...COLORS.slate100);
    doc.roundedRect(barX, y + 13.1, barW, 2.3, 1, 1, 'F');
    if (pct > 0) {
      doc.setFillColor(...barColor);
      doc.roundedRect(barX, y + 13.1, (barW * pct) / 100, 2.3, 1, 1, 'F');
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.slate700);
    doc.text(`${pct}%`, margin + contentW - 3.5, y + 15.1, { align: 'right' });

    y += cardH + 2.8;
  });

  // Compact PI Objectives Table
  y += 2;
  const objCols = [margin, margin + 38, margin + 128, margin + 154, margin + 168];
  doc.setFillColor(...COLORS.slate100);
  doc.rect(margin, y, contentW, 6.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...COLORS.slate700);
  doc.text('TEAM', objCols[0] + 2, y + 4.1);
  doc.text('SAFe PI OBJECTIVE', objCols[1] + 2, y + 4.1);
  doc.text('COMMITMENT', objCols[2] + 2, y + 4.1);
  doc.text('PLAN', objCols[3] + 5, y + 4.1, { align: 'center' });
  doc.text('ACTUAL', objCols[4] + 7, y + 4.1, { align: 'center' });
  y += 6.2;

  objectives.slice(0, 5).forEach((obj, idx) => {
    const rowH = 6.1;
    if (idx % 2 === 1) {
      doc.setFillColor(...COLORS.slate50);
      doc.rect(margin, y, contentW, rowH, 'F');
    }
    doc.setDrawColor(...COLORS.slate200);
    doc.setLineWidth(0.2);
    doc.line(margin, y + rowH, margin + contentW, y + rowH);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    doc.setTextColor(...COLORS.slate600);
    doc.text(truncateText(doc, obj.team, 35), objCols[0] + 2, y + 4.1);

    doc.setTextColor(...COLORS.slate900);
    doc.text(truncateText(doc, obj.title, 86), objCols[1] + 2, y + 4.1);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.4);
    doc.setTextColor(...(obj.committed ? COLORS.blue700 : COLORS.slate500));
    doc.text(obj.committed ? 'Committed' : 'Uncommitted', objCols[2] + 2, y + 4.1);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(...COLORS.slate700);
    doc.text(String(obj.planValue), objCols[3] + 5, y + 4.1, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(
      ...(obj.actualValue >= obj.planValue ? COLORS.emerald700 : COLORS.amber700)
    );
    doc.text(String(obj.actualValue), objCols[4] + 7, y + 4.1, { align: 'center' });
    y += rowH;
  });

  y += 9;

  // ---------- SECTION 2: BURNDOWN METRICS & VECTOR CHART ----------
  y = drawSectionHeading(
    doc,
    '2. Sprint Burndown Metrics & Forecast',
    `${burndown.completedPoints} of ${burndown.totalPoints} pts burned  |  ${burndown.remainingPoints} pts remaining`,
    margin,
    y,
    contentW
  );

  const chartBoxW = 122;
  const chartBoxH = 66;
  const metricsBoxX = margin + chartBoxW + 4;
  const metricsBoxW = contentW - chartBoxW - 4;

  // Chart container
  doc.setFillColor(...COLORS.white);
  doc.setDrawColor(...COLORS.slate200);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, chartBoxW, chartBoxH, 1.5, 1.5, 'FD');

  // Plot geometry
  const pLeft = margin + 12;
  const pTop = y + 10;
  const pWidth = chartBoxW - 18;
  const pHeight = chartBoxH - 22;
  const maxY = Math.max(10, Math.ceil(burndown.totalPoints / 5) * 5);
  const totalDays = Math.max(2, burndown.series.length);

  const xForDay = (day: number) =>
    pLeft + ((day - 1) / (totalDays - 1)) * pWidth;
  const yForPts = (pts: number) => pTop + pHeight - (pts / maxY) * pHeight;

  // Legend
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...COLORS.slate600);
  doc.setDrawColor(...COLORS.slate400);
  doc.setLineDashPattern([1.2, 1], 0);
  doc.setLineWidth(0.45);
  doc.line(pLeft, y + 5.2, pLeft + 6, y + 5.2);
  doc.text('Ideal', pLeft + 7.5, y + 6.1);

  doc.setLineDashPattern([], 0);
  doc.setDrawColor(...COLORS.blue600);
  doc.setLineWidth(0.75);
  doc.line(pLeft + 21, y + 5.2, pLeft + 27, y + 5.2);
  doc.text('Actual Remaining', pLeft + 28.5, y + 6.1);

  doc.setLineDashPattern([0.8, 0.8], 0);
  doc.setDrawColor(...COLORS.amber600);
  doc.setLineWidth(0.6);
  doc.line(pLeft + 56, y + 5.2, pLeft + 62, y + 5.2);
  doc.text('Forecast', pLeft + 63.5, y + 6.1);
  doc.setLineDashPattern([], 0);

  // Grid lines & Y ticks
  const ySteps = 4;
  for (let i = 0; i <= ySteps; i++) {
    const val = Math.round((maxY / ySteps) * i);
    const gy = yForPts(val);
    doc.setDrawColor(...COLORS.slate200);
    doc.setLineWidth(0.2);
    doc.line(pLeft, gy, pLeft + pWidth, gy);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(...COLORS.slate500);
    doc.text(String(val), pLeft - 2, gy + 1.1, { align: 'right' });
  }

  // X ticks
  burndown.series.forEach((pt, idx) => {
    const showLabel =
      totalDays <= 12 || idx === 0 || idx === totalDays - 1 || idx % 2 === 0;
    const gx = xForDay(pt.day);
    if (showLabel) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.2);
      doc.setTextColor(...COLORS.slate500);
      doc.text(`D${pt.day}`, gx, pTop + pHeight + 4.3, { align: 'center' });
    }
    if (pt.day === Math.min(totalDays, Math.max(1, project.sprint.currentDay))) {
      doc.setDrawColor(191, 219, 254);
      doc.setLineWidth(0.45);
      doc.line(gx, pTop, gx, pTop + pHeight);
    }
  });

  // Ideal dashed line
  doc.setDrawColor(...COLORS.slate400);
  doc.setLineDashPattern([1.6, 1.2], 0);
  doc.setLineWidth(0.45);
  for (let i = 1; i < burndown.series.length; i++) {
    const a = burndown.series[i - 1];
    const b = burndown.series[i];
    doc.line(xForDay(a.day), yForPts(a.idealRemaining), xForDay(b.day), yForPts(b.idealRemaining));
  }

  // Forecast dotted line
  doc.setDrawColor(...COLORS.amber600);
  doc.setLineDashPattern([0.9, 0.9], 0);
  doc.setLineWidth(0.55);
  const forecastPts = burndown.series.filter((p) => p.projectedRemaining !== null);
  for (let i = 1; i < forecastPts.length; i++) {
    const a = forecastPts[i - 1];
    const b = forecastPts[i];
    doc.line(
      xForDay(a.day),
      yForPts(a.projectedRemaining ?? 0),
      xForDay(b.day),
      yForPts(b.projectedRemaining ?? 0)
    );
  }
  doc.setLineDashPattern([], 0);

  // Actual solid line + nodes
  const actualPts = burndown.series.filter((p) => p.actualRemaining !== null);
  doc.setDrawColor(...COLORS.blue600);
  doc.setLineWidth(0.8);
  for (let i = 1; i < actualPts.length; i++) {
    const a = actualPts[i - 1];
    const b = actualPts[i];
    doc.line(
      xForDay(a.day),
      yForPts(a.actualRemaining ?? 0),
      xForDay(b.day),
      yForPts(b.actualRemaining ?? 0)
    );
  }
  actualPts.forEach((pt, idx) => {
    const cx = xForDay(pt.day);
    const cy = yForPts(pt.actualRemaining ?? 0);
    const isLast = idx === actualPts.length - 1;
    doc.setFillColor(...(isLast ? COLORS.blue700 : COLORS.white));
    doc.setDrawColor(...COLORS.blue600);
    doc.setLineWidth(0.45);
    doc.circle(cx, cy, isLast ? 1.45 : 0.95, 'FD');
  });

  // Chart axis caption
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.2);
  doc.setTextColor(...COLORS.slate400);
  doc.text('Story Points Remaining by Sprint Day (current day shaded)', pLeft + pWidth / 2, y + chartBoxH - 2.6, {
    align: 'center',
  });

  // Metrics summary panel next to chart
  doc.setFillColor(...COLORS.slate50);
  doc.setDrawColor(...COLORS.slate200);
  doc.setLineWidth(0.3);
  doc.roundedRect(metricsBoxX, y, metricsBoxW, chartBoxH, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.slate900);
  doc.text('KEY BURNDOWN METRICS', metricsBoxX + 3.5, y + 6.5);

  const metricRows: [string, string, Rgb?][] = [
    ['Committed Scope', `${burndown.totalPoints} pts`],
    ['Completed Work', `${burndown.completedPoints} pts`, COLORS.emerald700],
    ['Remaining Work', `${burndown.remainingPoints} pts`, burndown.remainingPoints > 0 ? COLORS.blue700 : COLORS.emerald700],
    ['Avg Burn Velocity', `${burndown.avgDailyVelocity} pts/day`],
    ['Required Pace', `${burndown.requiredDailyRate} pts/day`],
    ['Projected End Rem.', `${burndown.projectedEndRemaining} pts`, burndown.projectedEndRemaining === 0 ? COLORS.emerald700 : COLORS.amber700],
    [
      'Est. Finish Day',
      burndown.projectedFinishDay !== null ? `Day ${burndown.projectedFinishDay}` : 'TBD',
    ],
    ['Hist. Predictability', `${avgPredictability}%`, avgPredictability >= 80 ? COLORS.emerald700 : COLORS.amber700],
  ];

  let my = y + 12.2;
  metricRows.forEach(([label, val, color], idx) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...COLORS.slate600);
    doc.text(label, metricsBoxX + 3.5, my);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...(color ?? COLORS.slate900));
    doc.text(val, metricsBoxX + metricsBoxW - 3.5, my, { align: 'right' });
    if (idx < metricRows.length - 1) {
      doc.setDrawColor(...COLORS.slate200);
      doc.setLineWidth(0.18);
      doc.line(metricsBoxX + 3.5, my + 2.1, metricsBoxX + metricsBoxW - 3.5, my + 2.1);
    }
    my += 6.5;
  });

  y += chartBoxH + 8;

  // Compact historical velocity strip
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLORS.slate700);
  doc.text('HISTORICAL VELOCITY TREND', margin, y);
  y += 3;

  const hCols = [margin, margin + 88, margin + 120, margin + 152];
  doc.setFillColor(...COLORS.slate100);
  doc.rect(margin, y, contentW, 5.8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.setTextColor(...COLORS.slate700);
  doc.text('SPRINT', hCols[0] + 2, y + 3.9);
  doc.text('COMMITTED', hCols[1] + 15, y + 3.9, { align: 'center' });
  doc.text('COMPLETED', hCols[2] + 15, y + 3.9, { align: 'center' });
  doc.text('PREDICTABILITY', hCols[3] + 15, y + 3.9, { align: 'center' });
  y += 5.8;

  historical.slice(-4).forEach((h, idx) => {
    const rowH = 5.6;
    const pred =
      h.committedPoints > 0
        ? Math.round((h.completedPoints / h.committedPoints) * 100)
        : 0;
    if (idx % 2 === 1) {
      doc.setFillColor(...COLORS.slate50);
      doc.rect(margin, y, contentW, rowH, 'F');
    }
    doc.setDrawColor(...COLORS.slate200);
    doc.setLineWidth(0.18);
    doc.line(margin, y + rowH, margin + contentW, y + rowH);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    doc.setTextColor(...COLORS.slate900);
    doc.text(truncateText(doc, h.title, 82), hCols[0] + 2, y + 3.8);
    doc.setTextColor(...COLORS.slate700);
    doc.text(`${h.committedPoints} pts`, hCols[1] + 15, y + 3.8, { align: 'center' });
    doc.text(`${h.completedPoints} pts`, hCols[2] + 15, y + 3.8, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...(pred >= 85 ? COLORS.emerald700 : COLORS.amber700));
    doc.text(`${pred}%`, hCols[3] + 15, y + 3.8, { align: 'center' });
    y += rowH;
  });

  // ======================== PAGE 2 ========================
  doc.addPage();

  // Slim Page 2 Header
  doc.setFillColor(...COLORS.navy);
  doc.rect(0, 0, pageW, 18, 'F');
  doc.setFillColor(...COLORS.blue600);
  doc.rect(0, 18, pageW, 1, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLORS.white);
  doc.text('RISK ASSESSMENTS, BLOCKERS & DELIVERY POSTURE', margin, 11.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(203, 213, 225);
  doc.text(
    pdfSafeText(`${project.sprint.title}  |  ${project.repoName}`),
    pageW - margin,
    11.2,
    { align: 'right' }
  );

  y = 26;

  // ---------- SECTION 3: 5x5 QUALITATIVE RISK MATRIX ----------
  y = drawSectionHeading(
    doc,
    '3. Qualitative Risk Assessment Matrix (Likelihood vs Impact)',
    `Active Exposure Score: ${totalExposure}  |  Confidence Vote: ${avgConfidence}/5 (${totalVotes} votes)`,
    margin,
    y,
    contentW
  );

  const cellW = 19.5;
  const cellH = 10.5;
  const axisLabelW = 22;
  const matrixX = margin + axisLabelW;
  const matrixY = y + 1;

  const impactNames = ['Minimal', 'Minor', 'Moderate', 'Major', 'Severe'];
  const likelihoodNames = ['Rare (1)', 'Unlikely (2)', 'Possible (3)', 'Likely (4)', 'Certain (5)'];

  for (let row = 0; row < 5; row++) {
    const likelihood = 5 - row;
    const ry = matrixY + row * cellH;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...COLORS.slate600);
    doc.text(likelihoodNames[likelihood - 1], matrixX - 2, ry + cellH / 2 + 1, {
      align: 'right',
    });

    for (let col = 0; col < 5; col++) {
      const impact = col + 1;
      const score = likelihood * impact;
      const style = getScoreStyle(score);
      const cx = matrixX + col * cellW;

      doc.setFillColor(...style.cellBg);
      doc.setDrawColor(...COLORS.white);
      doc.setLineWidth(0.6);
      doc.rect(cx, ry, cellW, cellH, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.8);
      doc.setTextColor(...COLORS.slate600);
      doc.text(String(score), cx + 1.5, ry + 3.2);

      const cellRisks = scoredRisks.filter(
        (r) => r.likelihood === likelihood && r.impact === impact
      );
      if (cellRisks.length > 0) {
        const badgeText =
          cellRisks.length === 1
            ? `${cellRisks[0].category}`
            : `${cellRisks.length} risks`;
        doc.setFillColor(...style.bg);
        doc.roundedRect(cx + cellW / 2 - 5.2, ry + 3.6, 10.4, 4.9, 1, 1, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.3);
        doc.setTextColor(...COLORS.white);
        doc.text(badgeText, cx + cellW / 2, ry + 7.1, { align: 'center' });
      }
    }
  }

  // Impact X labels
  for (let col = 0; col < 5; col++) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.4);
    doc.setTextColor(...COLORS.slate600);
    doc.text(
      `${impactNames[col]} (${col + 1})`,
      matrixX + col * cellW + cellW / 2,
      matrixY + cellH * 5 + 4,
      { align: 'center' }
    );
  }

  // Summary card right of 5x5 matrix
  const sideX = matrixX + cellW * 5 + 5;
  const sideW = margin + contentW - sideX;
  const sideH = cellH * 5;
  doc.setFillColor(...COLORS.slate50);
  doc.setDrawColor(...COLORS.slate200);
  doc.setLineWidth(0.3);
  doc.roundedRect(sideX, matrixY, sideW, sideH, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...COLORS.slate900);
  doc.text('ROAM BREAKDOWN', sideX + 3.5, matrixY + 6.2);

  const roamCounts: Record<RoamCategory, number> = { R: 0, O: 0, A: 0, M: 0 };
  scoredRisks.forEach((r) => {
    roamCounts[r.category] = (roamCounts[r.category] ?? 0) + 1;
  });

  const roamMeta: { cat: RoamCategory; color: Rgb }[] = [
    { cat: 'M', color: COLORS.orange600 },
    { cat: 'O', color: COLORS.blue700 },
    { cat: 'A', color: COLORS.amber600 },
    { cat: 'R', color: COLORS.emerald700 },
  ];
  let rmy = matrixY + 12;
  roamMeta.forEach(({ cat, color }) => {
    doc.setFillColor(...color);
    doc.roundedRect(sideX + 3.5, rmy - 3.2, 5.2, 4.3, 0.8, 0.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(...COLORS.white);
    doc.text(cat, sideX + 6.1, rmy, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(...COLORS.slate700);
    doc.text(ROAM_LABELS[cat], sideX + 10.5, rmy);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.slate900);
    doc.text(String(roamCounts[cat]), sideX + sideW - 3.5, rmy, { align: 'right' });
    rmy += 6.2;
  });

  doc.setDrawColor(...COLORS.slate200);
  doc.line(sideX + 3.5, rmy - 1.5, sideX + sideW - 3.5, rmy - 1.5);
  rmy += 3.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...COLORS.slate900);
  doc.text('PI CONFIDENCE VOTE', sideX + 3.5, rmy);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...COLORS.blue700);
  doc.text(`${avgConfidence} / 5.0`, sideX + 3.5, rmy + 7);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.7);
  doc.setTextColor(...COLORS.slate500);
  doc.text(`${totalVotes} team responses`, sideX + 3.5, rmy + 11.2);

  y = matrixY + sideH + 10;

  // ---------- SECTION 4: ROAM RISK REGISTER ----------
  y = drawSectionHeading(
    doc,
    '4. Prioritized ROAM Risk Register',
    `Sorted by L x I severity score (${scoredRisks.length} tracked)`,
    margin,
    y,
    contentW
  );

  const rCols = [margin, margin + 88, margin + 112, margin + 144, margin + 160];
  doc.setFillColor(...COLORS.slate100);
  doc.rect(margin, y, contentW, 6.1, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.7);
  doc.setTextColor(...COLORS.slate700);
  doc.text('RISK DESCRIPTION', rCols[0] + 2, y + 4.1);
  doc.text('ROAM', rCols[1] + 2, y + 4.1);
  doc.text('OWNER', rCols[2] + 2, y + 4.1);
  doc.text('L x I', rCols[3] + 7, y + 4.1, { align: 'center' });
  doc.text('SEVERITY', rCols[4] + 10, y + 4.1, { align: 'center' });
  y += 6.1;

  scoredRisks.slice(0, 8).forEach((risk, idx) => {
    const rowH = 6.6;
    const style = getScoreStyle(risk.score);
    if (idx % 2 === 1) {
      doc.setFillColor(...COLORS.slate50);
      doc.rect(margin, y, contentW, rowH, 'F');
    }
    doc.setDrawColor(...COLORS.slate200);
    doc.setLineWidth(0.18);
    doc.line(margin, y + rowH, margin + contentW, y + rowH);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    doc.setTextColor(...COLORS.slate900);
    doc.text(truncateText(doc, risk.title, 83), rCols[0] + 2, y + 4.3);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.7);
    doc.setTextColor(...COLORS.slate700);
    doc.text(`${risk.category} - ${ROAM_LABELS[risk.category]}`, rCols[1] + 2, y + 4.3);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.slate600);
    doc.text(truncateText(doc, risk.owner, 29), rCols[2] + 2, y + 4.3);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.slate900);
    doc.text(`${risk.likelihood}x${risk.impact}`, rCols[3] + 7, y + 4.3, { align: 'center' });

    doc.setFillColor(...style.bg);
    doc.roundedRect(rCols[4] + 1, y + 1.1, 18, 4.4, 0.9, 0.9, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.9);
    doc.setTextColor(...COLORS.white);
    doc.text(`${style.level} (${risk.score})`, rCols[4] + 10, y + 4.1, {
      align: 'center',
    });
    y += rowH;
  });

  y += 9;

  // ---------- SECTION 5: OPERATIONAL BLOCKERS, SECURITY & BOARD FLOW ----------
  y = drawSectionHeading(
    doc,
    '5. Operational Risks, Security Posture & Board Flow',
    `${project.stories.length} total issues`,
    margin,
    y,
    contentW
  );

  // Two-column layout: Left = Security + Incidents + Flagged, Right = Kanban Flow Bar Chart
  const leftW = 92;
  const rightX = margin + leftW + 6;
  const rightW = contentW - leftW - 6;

  const openSecurity = securityItems.filter((s) => s.status !== 'resolved');
  const openIncidents = incidents.filter((i) => i.status !== 'resolved');
  const flaggedStories = project.stories.filter((s) => s.flagged);

  doc.setFillColor(...COLORS.slate50);
  doc.setDrawColor(...COLORS.slate200);
  doc.roundedRect(margin, y, leftW, 56, 1.5, 1.5, 'FD');

  let ly = y + 6.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...COLORS.slate900);
  doc.text('OPEN SECURITY, INCIDENTS & BLOCKERS', margin + 3.5, ly);
  ly += 5;

  const bulletItems: { tag: string; color: Rgb; text: string }[] = [];
  flaggedStories.slice(0, 2).forEach((s) => {
    bulletItems.push({
      tag: 'BLOCKED',
      color: COLORS.amber700,
      text: `#${s.number} ${s.title}`,
    });
  });
  openSecurity.slice(0, 3).forEach((sec) => {
    bulletItems.push({
      tag: sec.severity.toUpperCase(),
      color: sec.severity === 'high' ? COLORS.rose700 : COLORS.orange600,
      text: sec.title,
    });
  });
  openIncidents.slice(0, 2).forEach((inc) => {
    bulletItems.push({
      tag: inc.severity.toUpperCase(),
      color: inc.severity === 'sev-1' ? COLORS.rose700 : COLORS.blue700,
      text: `${inc.key}: ${inc.title}`,
    });
  });

  if (bulletItems.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(...COLORS.emerald700);
    doc.text('No open blockers, incidents, or unresolved security items.', margin + 3.5, ly + 4);
  } else {
    bulletItems.slice(0, 7).forEach((item) => {
      doc.setFillColor(...item.color);
      doc.roundedRect(margin + 3.5, ly - 2.9, 14.5, 4.1, 0.7, 0.7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.5);
      doc.setTextColor(...COLORS.white);
      doc.text(item.tag, margin + 10.75, ly + 0.1, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.9);
      doc.setTextColor(...COLORS.slate700);
      doc.text(truncateText(doc, item.text, leftW - 22), margin + 20, ly + 0.1);
      ly += 6.2;
    });
  }

  // Right: Kanban Work Distribution Horizontal Bar Chart
  doc.setFillColor(...COLORS.slate50);
  doc.setDrawColor(...COLORS.slate200);
  doc.roundedRect(rightX, y, rightW, 56, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...COLORS.slate900);
  doc.text('KANBAN BOARD DISTRIBUTION', rightX + 3.5, y + 6.5);

  const colStats = KANBAN_COLUMNS.map((col) => {
    const items = project.stories.filter((s) => s.column === col.id);
    return {
      title: col.title,
      count: items.length,
      points: items.reduce((sum, s) => sum + (s.estimate ?? 0), 0),
    };
  });
  const maxColPts = Math.max(1, ...colStats.map((c) => c.points));
  const barColors: Rgb[] = [
    COLORS.slate400,
    COLORS.blue600,
    COLORS.amber600,
    COLORS.orange600,
    COLORS.emerald600,
  ];

  let by = y + 13.5;
  colStats.forEach((col, idx) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.slate700);
    doc.text(truncateText(doc, col.title, 32), rightX + 3.5, by);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...COLORS.slate600);
    doc.text(`${col.count} (${col.points} pts)`, rightX + rightW - 3.5, by, {
      align: 'right',
    });

    const bx = rightX + 3.5;
    const bw = rightW - 7;
    doc.setFillColor(...COLORS.slate200);
    doc.roundedRect(bx, by + 1.6, bw, 2.7, 1, 1, 'F');
    if (col.points > 0) {
      doc.setFillColor(...barColors[idx % barColors.length]);
      doc.roundedRect(bx, by + 1.6, Math.max(2, (bw * col.points) / maxColPts), 2.7, 1, 1, 'F');
    }
    by += 8.6;
  });

  // Add Pre-PI Readiness bar below
  const prePiEntries = Object.values(safeState.prePiChecks);
  const prePiDone = prePiEntries.filter(Boolean).length;
  const prePiTotal = prePiEntries.length;
  const prePiPct = prePiTotal > 0 ? Math.round((prePiDone / prePiTotal) * 100) : 0;

  y += 62;
  doc.setFillColor(...COLORS.white);
  doc.setDrawColor(...COLORS.slate200);
  doc.roundedRect(margin, y, contentW, 13, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.slate900);
  doc.text('PRE-PI PLANNING READINESS & GOVERNANCE', margin + 3.5, y + 5.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...COLORS.slate600);
  doc.text(
    pdfSafeText(
      `Pre-PI Checklist: ${prePiDone}/${prePiTotal} complete (${prePiPct}%)   |   Open Security Checks: ${openSecurity.length}   |   Active Incidents: ${openIncidents.length}   |   Flagged Blockers: ${flaggedStories.length}`
    ),
    margin + 3.5,
    y + 9.8
  );

  // Executive sign-off footer on all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...COLORS.slate200);
    doc.setLineWidth(0.25);
    doc.line(margin, pageH - 11.5, pageW - margin, pageH - 11.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.slate500);
    doc.text(
      '@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).',
      margin,
      pageH - 7
    );
    doc.text(`Page ${p} of ${totalPages}`, pageW - margin, pageH - 7, {
      align: 'right',
    });
  }

  const filename = `${sanitizeFilename(project.repoName, 'project')}-executive-summary-${dateStamp}.pdf`;
  doc.save(filename);

  appendAuditEvent({
    category: 'export',
    action: 'executive_pdf_generated',
    actor: project.displayName,
    detail: `Downloaded executive summary PDF ${filename} (${goals.length} goals, ${burndown.totalPoints} pts burndown, ${scoredRisks.length} risks).`,
  });

  return filename;
}
