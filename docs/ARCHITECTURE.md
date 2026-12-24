# Architecture Overview

**Project:** `agile-final-project` (Agile Kanban Submission Studio)  
**Owner:** Jamal Ahmed (`jamal.ahmed2@gmail.com`)

## High-Level Stack

- **UI Framework:** React 19 + TypeScript (functional components & hooks)
- **Build Tool:** Vite 8 (`npm run dev` on port `3000`, `npm run build` for production bundle)
- **Styling:** Tailwind CSS v4 (`@import "tailwindcss";` in `src/index.css`) with root `.dark` theme overrides
- **Icons:** `lucide-react`
- **Charts:** Hand-crafted responsive SVGs (Velocity Trends, Cumulative Flow Diagram, Burndown Chart, Agile Reports)
- **Local State Persistence:** Browser `localStorage` (`agile-kanban-submission-studio-v1`, automation rules, sidebar/theme preferences)
- **Protected Documentation Persistence:** Firebase Authentication (Google Sign-In) + Cloud Firestore (`adminDocs` collection), enforced via `firestore.rules`

## Directory Structure

```text
.
├── .github/
│   └── ISSUE_TEMPLATE/
│       └── user-story.md        # Standardized Gherkin user story template
├── docs/                        # Complete project Markdown documentation
│   ├── ARCHITECTURE.md
│   ├── JIRA_SOFTWARE_GUIDE.md
│   ├── AGILE_WORKFLOW.md
│   ├── PRODUCT_MANAGEMENT.md
│   ├── API_AND_DATA_MODEL.md
│   ├── SECURITY.md
│   ├── CONTRIBUTING.md
│   ├── CHANGELOG.md
│   └── SETUP_AND_DOWNLOAD.md
├── src/
│   ├── App.tsx                  # Workspace shell, grouped sidebar, Cmd+K, header, footer
│   ├── index.css                # Tailwind v4 entry + global dark mode overrides
│   ├── types/
│   │   └── agile.ts             # Shared TypeScript interfaces & unions
│   ├── data/
│   │   └── defaultProject.ts    # Default Kanban columns, epics, stories, roadmap & history
│   ├── utils/
│   │   ├── rubricAudit.ts       # 9-task submission auditor & velocity calculator
│   │   ├── exportScreenshots.ts # High-res PNG/JPEG board & burndown exporter
│   │   └── projectExport.ts     # JSON backup/restore, CSV export & printable PDF report
│   └── components/
│       ├── JiraSoftwareHub.tsx  # Full nested Jira Software & Product Discovery suite
│       ├── JiraExtendedViews.tsx# List (inline/bulk), Calendar, Forms, Automation, People, Apps, Settings
│       ├── JiraDevOpsViews.tsx  # Summary, Components, Code, Security, Deployments, Incidents
│       ├── KanbanBoard.tsx      # Compact 5-column Kanban board
│       ├── SprintAnalyticsView.tsx # Velocity Trends, CFD, Cycle/WIP & Sprint Replay Simulator
│       ├── BurndownView.tsx     # Sprint burndown chart & historical sprints
│       ├── CommandPalette.tsx   # Global Ctrl/Cmd+K quick jump palette
│       └── ...                  # Ceremonies, Product Strategy, Audit & Modals
└── README.md
```

## Shell & Layout Design

- **Grouped Collapsible Sidebar:** Organized into *Workspace & Delivery*, *Agile Ceremonies*, *Product & Strategy*, and *Quality & Submission*, with an icon-only rail collapse toggle (`w-64` ↔ `w-16`).
- **Global Top Bar:** Breadcrumb navigation, persistent owner label (`Jamal Ahmed`), `⌘K` Quick Jump trigger, Print Report button, Dark/Light mode toggle, and Review & Export shortcut.
- **Persistent Footer:** `@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).`
- **Clean Screenshot Mode:** Hides chrome for crisp submission captures.

## Verification Commands

```bash
npm run lint     # TypeScript strict check (tsc --noEmit)
npm run build    # Production Vite build
```

---

@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).
