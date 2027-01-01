# Architecture Overview

**Project:** `agile-final-project` (Agile Kanban Submission Studio)  
**Owner:** Jamal Ahmed (`jamal.ahmed2@gmail.com`)

## High-Level Stack

- **UI Framework:** React 19 + TypeScript (functional components & hooks)
- **Build Tool:** Vite 8 (`npm run dev` on port `3000`, `npm run build` for production bundle)
- **Styling:** Tailwind CSS v4 (`@import "tailwindcss";` in `src/index.css`) with root `.dark` overrides
- **Motion & Physics:** `motion/react` (Framer Motion v12) `<MotionConfig reducedMotion="user">`, `<LayoutGroup>`, `layoutId` cross-column card flight, magnetic drop accent bar, and `<AnimatePresence>` micro-interactions on the Kanban board
- **Icons:** `lucide-react`
- **Charts & Visualizations:** Hand-crafted responsive SVGs (Velocity Trends, Cumulative Flow Diagram, Burndown Chart, Monte Carlo Histogram & S-Curve, Qualitative 5×5 Risk Matrix, Agile Reports)
- **PDF Generation:** `jspdf` (`src/utils/executivePdf.ts`) generating true downloadable 2-page vector executive PDF reports
- **Client Persistence:** Browser `localStorage` (workspace state, SAFe PI planning/objectives/WSJF/portfolio, Jira Pro goals/workflows/worklogs, automation rules, simulated webhooks & logs, compliance tracker, admin docs vault, hash-chained audit log, and UI preferences). *Note: Firebase setup was declined; all state runs locally in the browser with no external backend required.*

## Directory Structure

```text
.
├── .github/
│   └── ISSUE_TEMPLATE/
│       └── user-story.md             # Standardized Gherkin user story template (Task 3)
├── public/assets/aistudio/
│   ├── image_7436bd35.png            # Admin profile photo (Jamal Ahmed)
│   └── image_91d9cb09.png            # SAFe PI Planning cheat-sheet reference poster
├── docs/                             # Complete project Markdown documentation
│   ├── ARCHITECTURE.md
│   ├── JIRA_SOFTWARE_GUIDE.md
│   ├── AGILE_WORKFLOW.md
│   ├── PRODUCT_MANAGEMENT.md
│   ├── API_AND_DATA_MODEL.md
│   ├── SECURITY.md
│   ├── CONTRIBUTING.md
│   ├── CHANGELOG.md
│   └── SETUP_AND_DOWNLOAD.md
├── index.html                        # CSP, Referrer & nosniff security meta tags
├── src/
│   ├── App.tsx                       # Workspace shell, grouped sidebar, Cmd+K, Exec PDF button, footer
│   ├── index.css                     # Tailwind v4 entry, dark mode overrides & Kanban drag spring CSS
│   ├── types/
│   │   └── agile.ts                  # Shared TypeScript interfaces & WorkspaceView union
│   ├── data/
│   │   ├── defaultProject.ts         # Default avatar, columns, epics, stories, roadmap & history
│   │   └── markdownDocs.ts           # Raw imports of all .md files & download script builders
│   ├── utils/
│   │   ├── security.ts               # Sanitization, validation, admin session timeout & hash-chained Audit Log
│   │   ├── executivePdf.ts           # One-click 2-page vector Executive Summary PDF generator (jsPDF)
│   │   ├── projectExport.ts          # JSON backup/restore, formula-safe CSV export & sandboxed print iframe
│   │   ├── rubricAudit.ts            # 9-task submission auditor & computeBurndownSeries()
│   │   └── exportScreenshots.ts      # High-res PNG/JPEG board & burndown exporter
│   └── components/
│       ├── ErrorBoundary.tsx         # Root React error boundary with safe recovery UI
│       ├── KanbanBoard.tsx           # 5-column board with spring drag-and-drop & header countdown
│       ├── SprintCountdownWidget.tsx # Live 1s ticking sprint timer (Day Pace & End Date modes)
│       ├── SprintVelocityChart.tsx   # Unified Committed vs Completed velocity chart (Analytics, Burndown & Reports)
│       ├── SprintHealthInsights.tsx  # Automated 0-100 sprint health score & live risk alerts
│       ├── SprintCapacityCalculator.tsx # Dedicated PTO, holidays & meetings capacity calculator
│       ├── SprintCapacityPlanner.tsx # Backwards-compatible wrapper for SprintCapacityCalculator
│       ├── DailyStandupTimer.tsx     # 15m standup countdown ring, Web Audio chimes & random speaker picker
│       ├── MonteCarloForecastWidget.tsx # Seeded Monte Carlo velocity simulation & S-curve
│       ├── SprintAnalyticsView.tsx   # Velocity, Capacity, Quality & Tests, CFD, Cycle/WIP, Replay & Monte Carlo
│       ├── TestCoverageWidget.tsx    # Code coverage, automated test pass rate & Gherkin AC quality gate
│       ├── ReportsView.tsx           # Reports with SprintVelocityChart, CFD & breakdowns
│       ├── BurndownView.tsx          # Sprint burndown chart, milestones & PNG/JPEG export
│       ├── SprintCompletionForecastBadge.tsx # Real-time final velocity & completion forecast badge
│       ├── JiraSoftwareHub.tsx       # Nested Jira Software, Product Discovery & Pro suite
│       ├── JiraExtendedViews.tsx     # List (inline/bulk), Calendar, Forms, Automation, People, Apps, Settings
│       ├── JiraWebhookSimulator.tsx  # Simulated webhook triggers for Slack & Email notifications
│       ├── JiraProModules.tsx        # Goals/OKRs, Workflow Editor, Time Tracking & Audit Log UI
│       ├── JiraDevOpsViews.tsx       # Summary, Components, Code, Security, Deployments, Incidents
│       ├── SafePiPlanningView.tsx    # SAFe PI Planning cheat sheet, Pre-PI, ROAM, Vote & Poster
│       ├── SafeRiskMatrix.tsx        # 5x5 Likelihood x Impact qualitative risk matrix synced with ROAM
│       ├── SafeEnterpriseModules.tsx # Program Board, PI Objectives, WSJF & Portfolio Kanban
│       ├── PrivacyComplianceView.tsx # DPDP Act 2023 & International Security Compliance Hub
│       ├── AdminDocsVaultView.tsx    # Admin-only .md vault with pure-JSX renderer & script export
│       ├── CommandPalette.tsx        # Global Ctrl/Cmd+K quick jump palette (includes Exec PDF)
│       ├── WorkspaceSettingsModal.tsx# Profile photo, sprint config, backups & Exec PDF export
│       └── ...                       # Ceremonies, Product Strategy, Audit & Modals
└── README.md
```

## Shell & Layout Design

- **Grouped Collapsible Sidebar:** Organized into *Workspace & Delivery*, *Agile Ceremonies*, *Product & Strategy* (including *SAFe PI Planning*), and *Quality & Submission* (including *Privacy & Acts* and *Admin Docs (.md)*), with an icon-only rail collapse toggle (`w-64` ↔ `w-16`).
- **Global Top Bar:** Breadcrumb navigation, persistent owner label and photo (`Jamal Ahmed`), `⌘K` Quick Jump trigger, one-click **Exec PDF** button, Print Report button, Dark/Light mode toggle, and Review & Export shortcut.
- **Persistent Footer:** `@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).`
- **Clean Screenshot Mode:** Hides chrome while keeping the centered Jamal Ahmed identity header and live countdown readout clean for submission captures.

## Verification Commands

```bash
npm run lint     # TypeScript strict check (tsc --noEmit)
npm run build    # Production Vite build
```

---

@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).
