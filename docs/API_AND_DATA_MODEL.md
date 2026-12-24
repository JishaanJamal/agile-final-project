# API & Data Model

All primary domain types live in [`src/types/agile.ts`](../src/types/agile.ts).

## Core Entities

### `ProjectState`
Root workspace state persisted in `localStorage` under `agile-kanban-submission-studio-v1` and exportable/restorable via JSON backup.

Key fields:
- `repoName`, `githubUsername`, `displayName`, `submittedRepoUrl`
- `sprint: SprintConfig` (`title`, `startDate`, `endDate`, `durationDays`, `currentDay`)
- `stories: UserStory[]`
- `epics: Epic[]`
- `historicalSprints: HistoricalSprint[]`
- `roadmapIdeas: RoadmapIdea[]`
- `releaseVersions: ReleaseVersion[]`
- `jiraComponents`, `deployments`, `incidents`, `securityItems`
- `confluenceNotes`, `retrospectiveItems`, `wipLimits`

### `UserStory`
- `id`, `number`, `title`, `column` (`ColumnId`)
- `labels: StoryLabel[]`, `estimate: number | null`, `sprint: string | null`
- `assignee: string | null`, `issueType`, `priority`, `epicId`, `componentId`, `version`
- `flagged?: boolean`, `completedDay?: number`
- `role`, `need`, `benefit`, `acceptanceCriteria` (Gherkin `given` / `when` / `then`)

### `RoadmapIdea`
- `id`, `title`, `horizon` (`now` | `next` | `later` | `no-value`)
- `priorityScore`, `goal` (`increase-csat` | `differentiate` | `improve-conversion`)
- `impact`, `effort`, `confidence`, `reach`, `notes`, `bet`, `triaged`, `archived`

### `AutomationRule`
Stored in `jira-automation-rules-v1` and executed live against matching `UserStory` entries:
- `id`, `name`, `trigger`, `condition`, `action`, `enabled`, `runs`

### `AdminMarkdownDoc` (Firestore Collection: `adminDocs`)
Protected Markdown document managed inside the **Admin Docs (`.md`)** vault:
- `id` — Firestore document ID
- `path` — Normalized relative path (e.g., `README.md`, `docs/ARCHITECTURE.md`)
- `title` — Human-readable title
- `category` — `Root` | `Docs` | `Templates` | `Custom`
- `content` — Full Markdown text (bounded for Firestore 1 MiB document limits)
- `updatedAt` — ISO timestamp
- `updatedBy` — Verified admin email (`jamal.ahmed2@gmail.com`)

## Backup JSON Schema (`v1`)

```json
{
  "schemaVersion": 1,
  "exportedAt": "2026-12-24T00:00:00.000Z",
  "project": { "...ProjectState" },
  "automationRules": [ "...AutomationRule[]" ]
}
```

---

@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).
