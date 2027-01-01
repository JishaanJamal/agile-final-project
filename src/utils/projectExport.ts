import {
  DEFAULT_EPICS,
  DEFAULT_RELEASE_VERSIONS,
  DEFAULT_ROADMAP_IDEAS,
  KANBAN_COLUMNS,
} from '../data/defaultProject';
import {
  ColumnId,
  IssueType,
  ProjectState,
  StoryPriority,
  TaskAuditResult,
  UserStory,
} from '../types/agile';
import {
  appendAuditEvent,
  neutralizeCsvCell,
  safeJsonParse,
  sanitizeFilename,
  sanitizeImageUrl,
  sanitizePlainText,
  stripDangerousKeys,
} from './security';

const LAST_BACKUP_KEY = 'agile-last-backup-at-v1';

function recordBackupTimestamp() {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, new Date().toISOString());
  } catch {
    // ignore storage errors
  }
}

export function getLastBackupInfo(): {
  iso: string | null;
  daysAgo: number | null;
  isOverdue: boolean;
} {
  try {
    const iso = localStorage.getItem(LAST_BACKUP_KEY);
    if (!iso) return { iso: null, daysAgo: null, isOverdue: true };
    const ts = Date.parse(iso);
    if (Number.isNaN(ts)) return { iso: null, daysAgo: null, isOverdue: true };
    const daysAgo = Math.max(0, Math.floor((Date.now() - ts) / 86400_000));
    return { iso, daysAgo, isOverdue: daysAgo >= 7 };
  } catch {
    return { iso: null, daysAgo: null, isOverdue: false };
  }
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function unescapeFormulaGuard(val: string): string {
  const trimmed = val.trim();
  if (/^'[=+\-@\t\r]/.test(trimmed)) return trimmed.slice(1);
  return trimmed;
}

export function parseStoriesCsvImport(
  rawText: string,
  existingStories: UserStory[],
  defaultSprint: string,
  defaultAssignee: string
): UserStory[] {
  if (rawText.length > 2 * 1024 * 1024) {
    throw new Error('CSV file exceeds the 2 MB safety limit.');
  }
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) {
    throw new Error('CSV file must include a header row and at least one issue row.');
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idxOf = (candidates: string[]) =>
    headers.findIndex((h) => candidates.some((c) => h.includes(c)));

  const titleIdx = idxOf(['title', 'summary', 'name']);
  if (titleIdx === -1) {
    throw new Error('CSV must include a "Title" or "Summary" column.');
  }
  const typeIdx = idxOf(['type']);
  const statusIdx = idxOf(['status', 'column', 'stage']);
  const priorityIdx = idxOf(['priority']);
  const pointsIdx = idxOf(['points', 'estimate', 'story point']);
  const sprintIdx = idxOf(['sprint']);
  const assigneeIdx = idxOf(['assignee', 'owner']);
  const labelsIdx = idxOf(['label', 'tag']);
  const flagIdx = idxOf(['flag', 'blocked']);

  const mapColumn = (raw: string): ColumnId => {
    const v = raw.toLowerCase();
    if (v.includes('done') || v.includes('complete') || v.includes('closed')) return 'done';
    if (v.includes('review') || v.includes('qa') || v.includes('test')) return 'review-qa';
    if (v.includes('progress') || v.includes('doing') || v.includes('active')) return 'in-progress';
    if (v.includes('sprint')) return 'sprint-backlog';
    return 'product-backlog';
  };
  const mapType = (raw: string): IssueType => {
    const v = raw.toLowerCase();
    if (v.includes('bug')) return 'bug';
    if (v.includes('task')) return 'task';
    if (v.includes('spike')) return 'spike';
    return 'story';
  };
  const mapPriority = (raw: string): StoryPriority => {
    const v = raw.toLowerCase();
    if (v.includes('highest') || v.includes('critical') || v.includes('p0')) return 'highest';
    if (v.includes('high') || v.includes('p1')) return 'high';
    if (v.includes('low') || v.includes('p3')) return 'low';
    return 'medium';
  };

  let nextNumber = existingStories.reduce((max, s) => Math.max(max, s.number), 0) + 1;
  const imported: UserStory[] = [];
  const now = Date.now();

  for (let i = 1; i < lines.length && imported.length < 200; i++) {
    const cols = splitCsvLine(lines[i]).map(unescapeFormulaGuard);
    const title = sanitizePlainText(cols[titleIdx] ?? '', 120).trim();
    if (!title) continue;

    const rawPts = pointsIdx >= 0 ? cols[pointsIdx] : '';
    const parsedPts = rawPts ? Number(rawPts) : 3;
    const estimate =
      Number.isFinite(parsedPts) && parsedPts >= 0 && parsedPts <= 100
        ? parsedPts
        : 3;

    const rawLabels = labelsIdx >= 0 ? cols[labelsIdx] : '';
    const labels = rawLabels
      ? rawLabels
          .split(/[;|]/)
          .map((x) => sanitizePlainText(x, 30).trim().toLowerCase())
          .filter(Boolean)
          .slice(0, 5)
      : ['enhancement'];

    imported.push({
      id: `story-csv-${now}-${i}`,
      number: nextNumber++,
      title,
      column: statusIdx >= 0 ? mapColumn(cols[statusIdx] ?? '') : 'product-backlog',
      labels: labels.length > 0 ? labels : ['enhancement'],
      estimate,
      sprint:
        sprintIdx >= 0 && cols[sprintIdx]?.trim()
          ? sanitizePlainText(cols[sprintIdx], 60).trim()
          : defaultSprint,
      assignee:
        assigneeIdx >= 0 && cols[assigneeIdx]?.trim()
          ? sanitizePlainText(cols[assigneeIdx].replace(/^@/, ''), 40).trim()
          : defaultAssignee,
      issueType: typeIdx >= 0 ? mapType(cols[typeIdx] ?? '') : 'story',
      priority: priorityIdx >= 0 ? mapPriority(cols[priorityIdx] ?? '') : 'medium',
      flagged:
        flagIdx >= 0
          ? ['yes', 'true', '1', 'blocked'].includes((cols[flagIdx] ?? '').toLowerCase())
          : false,
      role: 'user',
      need: title,
      benefit: 'the team tracks imported backlog scope consistently',
      acceptanceCriteria: [
        {
          given: 'the imported issue is active in the board',
          when: 'the work is completed and reviewed',
          then: 'it satisfies the team definition of done',
        },
      ],
    });
  }

  if (imported.length === 0) {
    throw new Error('No valid issue rows were found in the CSV file.');
  }

  appendAuditEvent({
    category: 'workflow',
    action: 'csv_stories_imported',
    actor: defaultAssignee || 'admin',
    detail: `Imported ${imported.length} sanitized issue(s) from CSV.`,
  });

  return imported;
}

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function escapeCsvCell(value: unknown): string {
  return neutralizeCsvCell(value);
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function downloadProjectJson(project: ProjectState) {
  let automationRules: unknown[] = [];
  try {
    const raw = localStorage.getItem('jira-automation-rules-v1');
    const parsed = safeJsonParse<unknown>(raw, []);
    automationRules = Array.isArray(parsed) ? parsed : [];
  } catch {
    automationRules = [];
  }

  const payload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    project,
    automationRules,
  };
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeName = `${sanitizeFilename(project.repoName, 'project')}-backup-${dateStamp}.json`;
  triggerDownload(
    JSON.stringify(payload, null, 2),
    safeName,
    'application/json'
  );
  recordBackupTimestamp();
  appendAuditEvent({
    category: 'export',
    action: 'json_backup_exported',
    actor: project.displayName,
    detail: `Exported backup ${safeName} (${project.stories.length} stories).`,
  });
}

export function parseProjectJsonBackup(rawText: string): {
  project: ProjectState;
  automationRules?: unknown[];
} {
  if (rawText.length > 5 * 1024 * 1024) {
    throw new Error('Backup file exceeds the 5 MB safety limit.');
  }
  const parsed = safeJsonParse<Record<string, unknown> | null>(rawText, null);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid JSON backup file.');
  }
  const candidate = stripDangerousKeys(
    (parsed.project ?? parsed) as ProjectState
  );
  if (
    !candidate ||
    typeof candidate !== 'object' ||
    !Array.isArray(candidate.stories) ||
    !candidate.sprint ||
    typeof candidate.sprint.title !== 'string'
  ) {
    throw new Error('Invalid backup format: missing stories or sprint data.');
  }
  candidate.avatarUrl = sanitizeImageUrl(candidate.avatarUrl);
  appendAuditEvent({
    category: 'security',
    action: 'json_backup_validated',
    actor: candidate.displayName || 'admin',
    detail: `Validated and sanitized imported backup (${candidate.stories.length} stories).`,
  });
  return {
    project: candidate,
    automationRules: Array.isArray(parsed.automationRules)
      ? (stripDangerousKeys(parsed.automationRules) as unknown[])
      : undefined,
  };
}

export function downloadStoriesCsv(project: ProjectState) {
  const epics = project.epics ?? DEFAULT_EPICS;
  const colTitle = (id: string) =>
    KANBAN_COLUMNS.find((c) => c.id === id)?.title ?? id;

  const headers = [
    'Number',
    'Title',
    'Type',
    'Status',
    'Priority',
    'Points',
    'Sprint',
    'Assignee',
    'Epic',
    'Version',
    'Labels',
    'Flagged',
    'Completed Day',
  ];

  const rows = project.stories.map((s) => {
    const epicKey = epics.find((e) => e.id === s.epicId)?.key ?? '';
    return [
      s.number,
      s.title,
      s.issueType ?? 'story',
      colTitle(s.column),
      s.priority ?? 'medium',
      s.estimate ?? '',
      s.sprint ?? '',
      s.assignee ?? '',
      epicKey,
      s.version ?? '',
      s.labels.join('; '),
      s.flagged ? 'Yes' : 'No',
      s.completedDay ?? '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csv = [headers.join(','), ...rows].join('\n');
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeName = `${sanitizeFilename(project.repoName, 'project')}-stories-${dateStamp}.csv`;
  triggerDownload(csv, safeName, 'text/csv;charset=utf-8');
  recordBackupTimestamp();
  appendAuditEvent({
    category: 'export',
    action: 'csv_stories_exported',
    actor: project.displayName,
    detail: `Exported formula-safe CSV ${safeName} (${project.stories.length} rows).`,
  });
}

export function printFullProjectReport(
  project: ProjectState,
  audit: {
    earnedPoints: number;
    totalPoints: number;
    passedTasks: number;
    tasks: TaskAuditResult[];
  }
) {
  const epics = project.epics ?? DEFAULT_EPICS;
  const releases = project.releaseVersions ?? DEFAULT_RELEASE_VERSIONS;
  const ideas = project.roadmapIdeas ?? DEFAULT_ROADMAP_IDEAS;
  const historical = project.historicalSprints ?? [];
  const colTitle = (id: string) =>
    KANBAN_COLUMNS.find((c) => c.id === id)?.title ?? id;

  const totalPts = project.stories.reduce((s, x) => s + (x.estimate ?? 0), 0);
  const donePts = project.stories
    .filter((x) => x.column === 'done')
    .reduce((s, x) => s + (x.estimate ?? 0), 0);
  const completionPct = totalPts > 0 ? Math.round((donePts / totalPts) * 100) : 0;

  const storyRows = project.stories
    .map((s) => {
      const epic = epics.find((e) => e.id === s.epicId)?.key ?? '—';
      return `<tr>
        <td>#${escapeHtml(s.number)}</td>
        <td><strong>${escapeHtml(s.title)}</strong></td>
        <td>${escapeHtml(s.issueType ?? 'story')}</td>
        <td>${escapeHtml(colTitle(s.column))}</td>
        <td>${escapeHtml(s.priority ?? 'medium')}</td>
        <td style="text-align:right">${escapeHtml(s.estimate ?? '–')}</td>
        <td>${escapeHtml(epic)}</td>
        <td>${escapeHtml(s.assignee ? `@${s.assignee}` : 'Unassigned')}</td>
      </tr>`;
    })
    .join('');

  const taskRows = audit.tasks
    .map(
      (t) => `<tr>
        <td>Task ${escapeHtml(t.taskNumber)}</td>
        <td>${escapeHtml(t.title)}</td>
        <td>${t.passed ? '<span style="color:#047857;font-weight:700">PASS</span>' : '<span style="color:#b45309;font-weight:700">NEEDS WORK</span>'}</td>
        <td style="text-align:right">${escapeHtml(t.pointsEarned)} / ${escapeHtml(t.pointsPossible)}</td>
      </tr>`
    )
    .join('');

  const velocityRows = historical
    .map(
      (h) => `<tr>
        <td>${escapeHtml(h.title)}</td>
        <td style="text-align:right">${escapeHtml(h.committedPoints)}</td>
        <td style="text-align:right">${escapeHtml(h.completedPoints)}</td>
        <td style="text-align:right">${h.committedPoints > 0 ? Math.round((h.completedPoints / h.committedPoints) * 100) : 0}%</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(project.repoName)} - Executive Project Report</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; margin: 32px; font-size: 12px; line-height: 1.5; }
    h1 { font-size: 22px; margin: 0 0 4px; }
    h2 { font-size: 14px; margin: 22px 0 8px; padding-bottom: 4px; border-bottom: 1.5px solid #cbd5e1; color: #1e293b; text-transform: uppercase; letter-spacing: 0.04em; }
    .meta { color: #64748b; font-size: 11px; margin-bottom: 18px; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 18px; }
    .kpi { border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; background: #f8fafc; }
    .kpi-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; }
    .kpi-value { font-size: 18px; font-weight: 700; margin-top: 2px; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 11px; }
    th, td { border: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; }
    th { background: #f1f5f9; font-weight: 600; color: #334155; }
    .footer { margin-top: 28px; padding-top: 10px; border-top: 1px solid #e2e8f0; color: #64748b; font-size: 10px; text-align: center; }
    @media print { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>${escapeHtml(project.repoName)} — Executive Project Report</h1>
  <div class="meta">Owner: ${escapeHtml(project.displayName)} (@${escapeHtml(project.githubUsername)}) · Sprint: ${escapeHtml(project.sprint.title)} (${escapeHtml(project.sprint.startDate)} to ${escapeHtml(project.sprint.endDate)}, Day ${escapeHtml(project.sprint.currentDay)}/${escapeHtml(project.sprint.durationDays)}) · Generated ${escapeHtml(new Date().toLocaleString())}</div>

  <div class="kpis">
    <div class="kpi"><div class="kpi-label">Rubric Score</div><div class="kpi-value">${escapeHtml(audit.earnedPoints)} / ${escapeHtml(audit.totalPoints)} pts</div></div>
    <div class="kpi"><div class="kpi-label">Story Completion</div><div class="kpi-value">${completionPct}% (${escapeHtml(donePts)}/${escapeHtml(totalPts)} pts)</div></div>
    <div class="kpi"><div class="kpi-label">Total Issues</div><div class="kpi-value">${escapeHtml(project.stories.length)} items</div></div>
    <div class="kpi"><div class="kpi-label">Epics / Releases / Ideas</div><div class="kpi-value">${escapeHtml(epics.length)} / ${escapeHtml(releases.length)} / ${escapeHtml(ideas.length)}</div></div>
  </div>

  <h2>Rubric & Submission Audit (${escapeHtml(audit.passedTasks)} / 9 Passing)</h2>
  <table>
    <thead><tr><th>Task</th><th>Requirement</th><th>Status</th><th style="text-align:right">Points</th></tr></thead>
    <tbody>${taskRows}</tbody>
  </table>

  <h2>Historical Velocity</h2>
  <table>
    <thead><tr><th>Sprint</th><th style="text-align:right">Committed (pts)</th><th style="text-align:right">Completed (pts)</th><th style="text-align:right">Predictability</th></tr></thead>
    <tbody>${velocityRows || '<tr><td colspan="4">No historical sprints logged.</td></tr>'}</tbody>
  </table>

  <h2>Product Backlog & Sprint Issues</h2>
  <table>
    <thead><tr><th>#</th><th>Summary</th><th>Type</th><th>Status</th><th>Priority</th><th style="text-align:right">Pts</th><th>Epic</th><th>Assignee</th></tr></thead>
    <tbody>${storyRows}</tbody>
  </table>

  <div class="footer">@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).</div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('sandbox', 'allow-same-origin allow-modals');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  appendAuditEvent({
    category: 'export',
    action: 'report_printed',
    actor: project.displayName,
    detail: `Generated sandboxed executive report for ${project.repoName}.`,
  });

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1000);
  }, 250);
}
