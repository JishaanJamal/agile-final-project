# API & Data Model

All primary domain types live in [`src/types/agile.ts`](../src/types/agile.ts).

## Core Entities

### `ProjectState`
Root workspace state persisted in `localStorage` under `agile-kanban-submission-studio-v1` and exportable/restorable via validated JSON backup.

Key fields:
- `repoName`, `githubUsername`, `displayName`, `avatarUrl` (defaults to `/assets/aistudio/image_7436bd35.png`), `submittedRepoUrl`
- `sprint: SprintConfig` (`title`, `startDate`, `endDate`, `durationDays`, `currentDay`)
- `stories: UserStory[]`
- `epics: Epic[]`
- `historicalSprints: HistoricalSprint[]`
- `roadmapIdeas: RoadmapIdea[]`
- `releaseVersions: ReleaseVersion[]`
- `jiraComponents`, `deployments`, `incidents`, `securityItems`
- `confluenceNotes`, `retrospectiveItems`, `wipLimits`, `customLabels`

### `UserStory`
- `id`, `number`, `title`, `column` (`ColumnId`)
- `labels: StoryLabel[]`, `estimate: number | null`, `sprint: string | null`
- `assignee: string | null`, `issueType`, `priority`, `epicId`, `componentId`, `version`
- `flagged?: boolean`, `completedDay?: number`, `timeLoggedHours?: number`
- `role`, `need`, `benefit`, `acceptanceCriteria` (Gherkin `given` / `when` / `then`)

### `RoadmapIdea`
- `id`, `title`, `horizon` (`now` | `next` | `later` | `no-value`)
- `priorityScore`, `goal` (`increase-csat` | `differentiate` | `improve-conversion`)
- `impact`, `effort`, `confidence`, `reach`, `notes`, `bet`, `triaged`, `archived`

### `SafeRiskItem` & `SafePersistedState`
Stored under `safe-pi-planning-state-v1` and surfaced in both **SAFe PI Planning** and the **Executive Summary PDF**:
- `prePiChecks: Record<string, boolean>`
- `risks: { id, title, category: 'R' | 'O' | 'A' | 'M', owner, likelihood: 1..5, impact: 1..5 }[]`
- `votes: Record<1 | 2 | 3 | 4 | 5, number>`

### `AuditEventRecord` (Hash-Chained Audit Log)
Tamper-evident client audit events managed in `src/utils/security.ts`:
- `id`, `timestamp`, `category` (`auth` | `export` | `security` | `compliance` | `settings` | `workflow`)
- `action`, `actor`, `detail`
- `prevHash`, `hash` (chained digest verified via `verifyAuditChain()`)

## Complete Browser `localStorage` Key Inventory

| Key | Purpose |
| :--- | :--- |
| `agile-kanban-submission-studio-v1` | Core `ProjectState` (stories, sprint, epics, history, security, incidents) |
| `agile-admin-avatar-migrated-v1` | One-time migration flag ensuring Jamal Ahmed's profile photo propagates |
| `agile-admin-markdown-docs-v1` | Managed `.md` files in the Admin Docs Vault |
| `agile-admin-markdown-docs-version` | Built-in docs sync version (preserves `Custom` user docs on refresh) |
| `agile-theme-dark` | Workspace light/dark preference |
| `agile-sidebar-collapsed` | Sidebar expanded/rail toggle |
| `kanban-board-starred-v1` / `kanban-board-dark-v1` | Kanban board star and dark surface preferences |
| `jira-automation-rules-v1` | Live `WHEN / IF / THEN` automation rules |
| `jira-webhook-endpoints-v1` / `jira-webhook-logs-v1` | Simulated Slack/Email webhook endpoints & delivery logs |
| `jira-pro-goals-v1` | Jira Goals & OKRs (consolidated into **Executive Summary PDF**) |
| `jira-pro-workflow-v1` | Custom workflow transition rules |
| `jira-pro-worklogs-v1` | Time tracking & worklog entries |
| `safe-pi-planning-state-v1` | Pre-PI checklist, ROAM risks (`L×I`), and 1–5 Confidence Votes |
| `safe-pi-objectives-v1` | PI Objectives & ART Predictability (consolidated into **Executive Summary PDF**) |
| `safe-wsjf-items-v1` | WSJF prioritization items |
| `safe-portfolio-epics-v1` | SAFe Portfolio Kanban epics |
| `safe-program-board-features-v1` | Program Board features & iteration dependencies |
| `privacy-compliance-state-v1` | DPDP/GDPR/ISO/SOC 2 control checklists, DSARs & breach register |
| `agile-security-audit-log-v1` | Tamper-evident SHA-256 hash-chained Audit Log |
| `agile-sprint-capacity-v1` | Legacy leave-adjusted capacity roster (auto-migrated into calculator) |
| `agile-sprint-capacity-calc-v1` | Full Sprint Capacity Calculator state (`members`, `holidays`, `meetings`, `bufferPct`, `hoursPerPoint`) |
| `agile-daily-standup-v1` | Daily Standup Timer duration, sound preference, speaker mode, roster & parking lot |
| `agile-test-quality-metrics-v1` | Test Coverage & Automated Pass Rate suites, quality gate targets & run history |
| `agile-burndown-custom-milestones-v1` | Custom Burndown Chart vertical checkpoint milestones (`day`, `label`, `shortLabel`, `description`, `color`) |
| `agile-last-backup-at-v1` | ISO timestamp for scheduled backup reminder status (> 7 days) |

## Backup JSON Schema (`v1`)

Validated on import via `parseProjectJsonBackup()` in `src/utils/projectExport.ts` (max 5 MB, prototype-pollution keys stripped, `avatarUrl` sanitized):

```json
{
  "schemaVersion": 1,
  "exportedAt": "2026-12-25T00:00:00.000Z",
  "project": { "...ProjectState" },
  "automationRules": [ "...AutomationRule[]" ]
}
```

## Simulated Webhook Payload Format

Issue-transition payloads previewed in `JiraWebhookSimulator.tsx` include an HMAC `X-Hub-Signature-256` header preview alongside Slack Block Kit and Email formatting for safe testing without external network calls.

---

@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).
