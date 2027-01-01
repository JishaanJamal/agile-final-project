# Changelog

All notable updates to **Agile Kanban Submission Studio (`agile-final-project`)**.

## Latest — End-to-End Production Readiness & Security Audit Fixes
- **Hardened CSV Export & Filenames (`src/components/IssuesNavigatorView.tsx`, `src/components/AdminDocsVaultView.tsx`):** Applied `neutralizeCsvCell()` to every header and cell in the Issues Navigator CSV export, sanitized downloaded filenames via `sanitizeFilename()`, and ensured temporary anchor nodes are appended and removed cleanly.
- **External Link & URL Path Hardening (`src/components/TemplateStudio.tsx`, `src/components/SubmissionAuditView.tsx`):** Wrapped all dynamic external GitHub links in `sanitizeExternalUrl()` and URL-encoded repository owner, name, and branch segments.
- **Safe Storage Parsing Across All Modules (`App.tsx`, `AdminDocsVaultView.tsx`, `JiraExtendedViews.tsx`, `JiraSoftwareHub.tsx`, `JiraWebhookSimulator.tsx`, `RoadmapView.tsx`, `projectExport.ts`):** Replaced all remaining raw `JSON.parse()` calls with `safeJsonParse()` (recursive prototype-key stripping) plus `Array.isArray()` / object-shape guards and `sanitizePlainText()` on saved feedback notes.
- **Root Error Boundary (`src/components/ErrorBoundary.tsx`, `src/main.tsx`):** Wrapped `<App />` in a resilient fallback boundary with **Try again** and **Reload workspace** actions without exposing internal stack traces.
- **Timer Cleanup & Badge Padding Fixes:** Cancelled pending `setTimeout` timers on unmount/re-trigger across 9 components (`TestCoverageWidget`, `AdminDocsVaultView`, `TemplateStudio`, `SubmissionAuditView`, `RetrospectiveView`, `SprintCapacityCalculator`, `JiraWebhookSimulator`, `DailyStandupTimer`, `JiraSoftwareHub`) and fixed 12 invalid `py-0.2` Tailwind classes to `py-0.5`.

## Previous — Test Coverage Widget Enhancements & Controlled-Input Hardening
- **Test Coverage & Automated Pass Rate Enhancements (`src/components/TestCoverageWidget.tsx`):** Added a stacked execution outcome bar (passed/failed/skipped proportions + flaky badge), interactive run-trend sparkline dots with hover readout, **Run Logged** confirmation feedback, and inline suite runtime (`Time (s)`) editing inside **Sprint Analytics → Quality & Tests**.
- **Controlled Input Safety (`JiraProModules.tsx`, `SafeEnterpriseModules.tsx`, `SafePiPlanningView.tsx`, `PrivacyComplianceView.tsx`, `TestCoverageWidget.tsx`):** Added explicit defined fallback values (`?? ''`, `?? 0`, `?? 1`, `?? 'O'`, `Boolean(...)`) on `localStorage`-backed form controls so stale saved records never flip controlled inputs to uncontrolled.

## Previous — Burndown Chart Vertical Milestone Line Markers
- **Vertical Milestone Line Markers & Custom Checkpoints (`src/components/BurndownView.tsx`):** Upgraded the Burndown Chart vertical milestone markers with color-coded full-height lines, collision-free staggered top pill badges (`shortLabel · D{day}`), diamond guideline anchors, baseline ticks, and click-to-pin vertical highlight bands synced across the chart, timeline strip, and breakdown table. Added an inline **Add Checkpoint** builder (with quick presets, day/date selector, accent colors, audit logging, and persistence under `agile-burndown-custom-milestones-v1`).

## Previous — Test Coverage & Automated Test Pass Rate Widget
- **Test Coverage & Automated Pass Rate (`src/components/TestCoverageWidget.tsx`, `src/components/SprintAnalyticsView.tsx`):** Added a local QA quality widget in **Sprint Analytics → Overview** and a full editable **Quality & Tests** tab tracking Unit, Integration, E2E, and Security suites (`passed`, `failed`, `skipped`, `flaky`, `coverage %`), live **Gherkin AC Verified %**, SVG donut rings and multi-run trend sparkline, configurable quality-gate thresholds, **Log Run** snapshots, and formula-safe CSV export (`agile-test-quality-metrics-v1`).

## Previous — Enhanced Kanban Spring Settle Physics & Insertion Slot
- **True Under-Damped Drop Spring & Insertion Preview (`src/components/KanbanBoard.tsx`):** Removed competing `AnimatePresence` exit wrappers around `layoutId` cards so cross-column FLIP glides run unimpeded. Replaced the fixed-duration drop keyframe tween with a true impulse-released under-damped spring (`CARD_DROP_SETTLE_SPRING`: natural overshoot, directional tilt, and column-aware **emerald** glow on **Done** / **blue** glow elsewhere), plus a dynamic in-column insertion slot that parts neighboring cards as you hover between them.

## Previous — AI Sprint Completion Forecast Badge
- **AI Sprint Completion Forecast Badge (`src/components/SprintCompletionForecastBadge.tsx`, `src/components/BurndownView.tsx`):** Added an interactive forecast badge in the Burndown Chart header that blends recency-weighted historical completion rates with live sprint burn pace (dynamically shifting weight toward live pace as the sprint progresses) to estimate final velocity, ±1σ confidence range, carryover points, on-time finish probability, and an actionable recommendation inside an expandable popover.

## Previous — Daily Standup Countdown Timer & Random Speaker Selector
- **Daily Standup Timer (`src/components/DailyStandupTimer.tsx`):** Added an interactive **Daily Standup** view under **Agile Ceremonies** featuring a 15-minute SVG countdown ring (`10m` / `15m` / `20m` presets, `-1m` / `+1m` adjusters, per-speaker timebox), Web Audio API sound notifications (1-minute warning, speaker handoff chime, completion triad, mute & test chime controls), roulette-animated random speaker selector (absent toggle, spoken-duration tracking, auto-loaded team roster), live board blockers panel, and copyable Parking Lot notes.

## Previous — Dedicated Sprint Capacity Calculator
- **Dedicated Sprint Capacity Calculator (`src/components/SprintCapacityCalculator.tsx`):** Added a standalone **Capacity Calculator** sidebar view and a dedicated **Capacity** tab inside **Sprint Analytics** to estimate realistic team availability after deducting company/public holidays (with per-member exemption), vacations/PTO with dates/notes, toggleable Scrum ceremonies and custom meetings (daily standups auto-skip vacation/holiday days), personal extra meetings, focus factor %, and contingency buffer %. Includes a stacked gross-hour allocation bar, committed-vs-capacity gauge, Slack-ready summary copy, formula-safe CSV export, and automatic migration from `agile-sprint-capacity-v1`.

## Previous — Framer Motion Kanban Spring Physics & Micro-Interactions
- **Motion Spring Card Flight & Drop Micro-Interactions (`src/components/KanbanBoard.tsx`, `src/index.css`):** Upgraded Kanban drag-and-drop, keyboard moves, and quick-move buttons to `motion/react` (Framer Motion) springs wrapped in `<MotionConfig reducedMotion="user">` and `<LayoutGroup>`. Added `layoutId` cross-column card glide, directional settle tilt and glow ring, magnetic sliding top drop accent bar, elastic `<AnimatePresence>` drop slot previewing issue key & story points, animated story/point counter ticks, fleeting `+pts` arrival badge, tactile quick-move button springs, and removed conflicting CSS transform transitions for smooth 60fps motion.

## Previous — Full Delivery Cockpit Upgrade
- **Automated Sprint Health Insights (`src/components/SprintHealthInsights.tsx`):** Live 0–100 health score flagging pace carryover gaps, WIP breaches, blocked items, missing estimates, active high/critical SAFe risks, and low historical predictability with one-click navigation.
- **Leave-Adjusted Sprint Capacity Planner (`src/components/SprintCapacityPlanner.tsx`):** Editable team roster comparing effective capacity (`Hrs/Day`, `Leave`, `Focus %`, `Hrs/Pt`) against committed sprint scope (`Overcommitted` / `Balanced` / `Buffer Available`).
- **Unified Sprint Velocity Chart (`src/components/SprintVelocityChart.tsx`):** Consolidated duplicate velocity SVG in `BurndownView` so **Sprint Analytics**, **Burndown Chart**, and **Reports** all share one dedicated component comparing committed vs completed story points.
- **Kanban Power-User UX (`src/components/KanbanBoard.tsx`):** Added keyboard shortcuts (`/` search, `N` new story, `←`/`→` or `[`/`]` move focused card with spring physics, `Enter` open, `?` shortcuts guide) plus hover/focus quick-move buttons (`‹` / `›`).
- **Sanitized CSV Issue Import & Backup Reminders (`src/utils/projectExport.ts`, `src/components/WorkspaceSettingsModal.tsx`):** Added formula-safe CSV issue importer (2 MB / 200 row cap, audit-logged) and live backup status reminder (`Backed up today` / `Backup overdue >7d`).
- **Dark Mode Contrast Polish (`src/index.css`):** Improved contrast across emerald, amber, rose, blue, violet tinted badges, borders, and `<kbd>` hints in dark mode.

## Previous — Sprint Velocity Chart, Executive PDF, Live Countdown & Drag Physics
- **Dedicated Sprint Velocity Chart Component (`src/components/SprintVelocityChart.tsx`):** Built a reusable grouped SVG bar chart comparing **Committed** vs **Completed** story points across past historical sprints, with optional **+ Active Sprint** toggle, KPI summary strip (Avg Completed, Avg Predictability, Delivery Range, Total Carryover), toggleable Avg & 3-Sprint Rolling Average lines, interactive hover/focus detail readout, and formula-safe CSV export. Embedded in both **Sprint Analytics** and **Reports**.
- **One-Click Executive Summary PDF Generator (`src/utils/executivePdf.ts`):** Added a global **Exec PDF** button in the top bar (plus Workspace Settings and `⌘K` Command Palette) using `jspdf` to download a 2-page vector PDF consolidating sprint KPIs, OKR goals, SAFe PI objectives, a vector burndown chart with forecast, historical velocity, 5×5 qualitative risk matrix, prioritized ROAM register, open blockers/incidents/security checks, Kanban distribution, and Pre-PI readiness.
- **Live Sprint Time Remaining Countdown Widget (`src/components/SprintCountdownWidget.tsx`):** Added a live 1-second ticking timer to the Kanban board header with urgency tinting, bottom progress underline, segmented Days/Hrs/Min/Sec popover, **Day Pace** vs **End Date** toggle, Pause/Resume control, and Edit Sprint Dates shortcut.
- **Smooth Kanban Drag-and-Drop Animation Physics (`src/index.css`, `src/components/KanbanBoard.tsx`):** Added GPU-accelerated card lift & tilt, flicker-free drag depth tracking, animated cross-column drop placeholder, spring settle on drop, destination column landing pulse, and `@media (prefers-reduced-motion: reduce)` support.
- **Complete Markdown Documentation Sync:** Updated `README.md`, every file in `docs/*.md`, and the in-app **Admin Docs (`.md`)** vault to reflect every implemented capability.

## Security, Compliance & Webhook Automation
- **Simulated Jira Webhook Event Triggers (`src/components/JiraWebhookSimulator.tsx`):** Added a **Webhooks & Notify** tab inside **Jira Automation** to test issue-transition webhooks with Slack Block Kit & Email previews, `X-Hub-Signature-256` payload preview, HTTPS/SSRF validation, simulated `200`/`429`/`500` responses, and delivery log with one-click Retry.
- **DPDP Act 2023 & International Security Compliance Hub (`src/components/PrivacyComplianceView.tsx`):** Added **Privacy & Acts** view covering DPDP Act 2023 (India), GDPR, UK GDPR, CCPA/CPRA, ISO/IEC 27001:2022 & 27701, SOC 2 Type II, NIST CSF 2.0, HIPAA, PDPA/PIPEDA/LGPD, and PCI DSS v4.0, plus DSAR & Grievance Register, Breach Tracker, DPO card (`Jamal Ahmed`), browser storage inventory, JSON portability export, and two-step erasure reset.
- **Top-Tier Application Security Hardening (`src/utils/security.ts`, `index.html`, `src/utils/projectExport.ts`):** Added CSP/Referrer/`nosniff` meta tags, prototype-pollution stripping (`stripDangerousKeys`), safe URL/image sanitization, raster image upload validation (max 5 MB), formula-safe CSV neutralization, filename sanitization, 5 MB JSON import cap, sandboxed print `<iframe>`, 30-minute sliding idle-timeout admin session, and tamper-evident SHA-256 hash-chained Audit Log.

## SAFe 6.0, Jira Pro & Predictive Forecasting
- **Qualitative 5×5 Risk Assessment Matrix (`src/components/SafeRiskMatrix.tsx`):** Added Likelihood × Impact heat map synced live with the ROAM Risk Register inside SAFe PI Planning (**All Sections**, **ROAM & Vote**, and dedicated **Risk Matrix** tab), featuring inline re-scoring, click-cell quick add, active exposure score, and Hide Resolved toggle.
- **Remaining Jira Software Pro Modules (`src/components/JiraProModules.tsx`):** Added **Goals & OKRs**, **Workflow Editor**, **Time Tracking & Worklogs**, and **Hash-Chained Audit Log**.
- **SAFe 6.0 Enterprise Modules (`src/components/SafeEnterpriseModules.tsx`):** Added **Program Board**, **PI Objectives & ART Predictability Measure**, **WSJF Prioritizer**, and **Portfolio Kanban**.
- **Predictive Monte Carlo Velocity Forecast (`src/components/MonteCarloForecastWidget.tsx`):** Integrated 1,000–10,000 seeded simulations into **Sprint Analytics** (**Overview** and dedicated **Monte Carlo** tab) with P50/P70/P85/P95 cards, SVG histogram + cumulative S-curve, scope presets, scope-creep slider, recency weighting, and deadline odds checker.
- **Admin Profile Photo Everywhere:** Set Jamal Ahmed's uploaded photo (`/assets/aistudio/image_7436bd35.png`) consistently across the header, screenshot mode, Backlog, Kanban, Roadmap, Admin Docs Vault, Workspace Settings, and Burndown exports (admin-only upload/remove).
- **SAFe PI Planning Tab (`src/components/SafePiPlanningView.tsx`):** Added dedicated SAFe PI Planning view reproducing the full cheat sheet, reference poster (`/assets/aistudio/image_91d9cb09.png`), Pre-PI checklist, Day 1/Day 2 agendas, live ROAM risk register, and 1–5 Confidence Vote.

## Earlier Milestones
- Added **Admin Docs (`.md`)** vault with browser-local admin lock for `jamal.ahmed2@gmail.com` (Firebase setup was declined).
- Reorganized left sidebar into 4 collapsible groups with icon-only rail toggle, **⌘K / Ctrl+K** Command Palette, and **Dark Mode** toggle.
- Added **JSON Backup & Restore**, **Stories CSV Export**, and **Printable Executive Report**.
- Added inline editing and bulk actions to **Jira List** view and wired **Jira Automation** rules to execute against live stories.
- Added **Sprint Analytics** tab (Velocity Trends, CFD, Cycle & WIP, Sprint Replay Simulator), **Product Discovery**, **PM vs PO & History**, **Product Triads**, **Confluence Whiteboard**, **Sprint Planning**, **Retrospective**, and **9-Task Submission Audit**.

---

@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).
