# Jira Software Suite Guide

The **Jira Software** tab hosts a self-contained Jira Software, Product Discovery, Pro Modules, and Automation suite mirroring enterprise agile workflows without cluttering the outer workspace.

## Navigation Sections

### 1. Product Discovery (`VIEWS`)
- **All ideas** — Triaged ideas table with bets, impact/effort dots, insights, and impact score.
- **Impact assessment** — Structured scoring matrix across impact, effort, confidence, and reach.
- **Roadmap** — Horizon columns (`Now`, `Next`, `Later`, `No value`) with priority badges, goals, and delivery progress.
- **Impact vs Effort** — Interactive scatter matrix for quick prioritization.
- **Timeline roadmap** — Visual schedule across delivery horizons.
- **Idea intake** — Untriaged stakeholder submissions awaiting triage.
- **Opportunity tree** — Hierarchical mapping from outcome to opportunity to solution.
- **Archive & Custom views** — Create and persist custom filtered discovery views.

### 2. Planning
- **Summary** — High-level project snapshot and delivery metrics.
- **Backlog** — Epic filtering, sprint commitment, and backlog grooming.
- **Sprint Planning** — Inputs, planning loop (`What`, `How`, `Who`), and outputs checklist.
- **Board** — 5-column Kanban board synced with workspace stories, WIP limits, `motion/react` (Framer Motion) spring physics & drop micro-interactions, keyboard shortcuts, and live sprint countdown.
- **List (Inline & Bulk Editing)** — Select rows via checkboxes for bulk status transitions, priority updates, assign-to-me, flag/unflag, or delete. Edit priority, story points, and flags directly inline.
- **Calendar** — Monthly schedule overlaying sprint window and release dates.
- **Reports** — Dedicated **Sprint Velocity Chart** (`SprintVelocityChart.tsx` comparing historical committed vs completed story points with CSV export), Cumulative Flow Diagram, workload distribution, time tracking, and status breakdowns.
- **Burndown & Velocity** — Ideal vs actual burndown and editable historical sprints.
- **Sprint Analytics** — Dedicated Velocity Trends, **Capacity Calculator** (vacations, holidays, meetings & buffer), **Quality & Tests** (code coverage, pass rate & Gherkin AC gate), Cumulative Flow Diagram, Cycle/WIP health, day-by-day Sprint Replay Simulator, and **Monte Carlo Velocity Forecast**.

### 3. Issues & Work
- **Issues** — Filterable navigator with issue type icons, priority indicators, and status transitions.
- **Forms** — Intake forms that create real backlog `UserStory` items or `RoadmapIdea` entries.
- **Components** — Architectural component catalog mapped to stories.

### 4. Development & Ops
- **Code** — Branch/commit view linked to tracked issue keys.
- **Security** — Vulnerability and compliance check tracker.
- **Releases** — Version management (`unreleased`, `released`, `archived`).
- **Deployments** — Environment deployment log (`dev`, `staging`, `prod`).
- **Incidents & On-call** — Severity-tracked operational incident board (`SEV-1` to `SEV-3`).
- **Automation & Webhooks** —
  - Live `WHEN / IF / THEN` rule builder. Clicking **Run Now** executes the rule against matching stories in `project.stories` (auto-assign, flag, add `technical debt` label, or record `completedDay`).
  - **Webhooks & Notify Simulator (`JiraWebhookSimulator.tsx`):** Test automated **Slack Block Kit** and **Email** notification triggers on issue transitions. Includes HTTPS/SSRF endpoint validation, HMAC **`X-Hub-Signature-256`** payload preview, simulated `200 OK` / `429 Rate Limit` / `500 Server Error` delivery responses, and a persisted delivery log with one-click **Retry**.

### 5. Jira Pro Modules (`src/components/JiraProModules.tsx`)
- **Goals & OKRs** — Track quarterly objectives and measurable key results with live completion progress bars and `on-track` / `at-risk` / `behind` status indicators. Data feeds directly into the one-click **Executive Summary PDF**.
- **Workflow Editor** — Customize and toggle workflow transition guards and status rules across the 5 Kanban columns.
- **Time Tracking & Worklogs** — Log engineering hours against individual stories, track totals per issue/team, and manage worklog entries.
- **Security Audit Log** — Inspect the tamper-evident SHA-256 hash-chained activity log covering logins/unlocks, exports, security checks, and compliance updates, with one-click chain integrity verification and formula-safe CSV export.

### 6. Knowledge & Admin
- **Project pages** — Embedded Confluence-style whiteboard and sticky notes.
- **People & Teams** — Team directory and role overview.
- **Apps** — Integrations marketplace view.
- **Project settings** — Sprint configuration, keys, admin profile photo, backups, and one-click Executive Summary PDF export.

---

@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).
