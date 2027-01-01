# Agile Kanban Submission Studio (`agile-final-project`)

**Admin & Owner:** Jamal Ahmed (`jamal.ahmed2@gmail.com`)  
**Repository:** `jamal-ahmed/agile-final-project`  
**Stack:** React 19 · TypeScript · Vite 8 · Tailwind CSS v4 · `motion` (Framer Motion) · `jspdf` · `lucide-react` · Browser `localStorage` Persistence

An end-to-end Agile, Scrum, Kanban, SAFe 6.0, Product Management, Compliance, and Jira Software workspace featuring a 5-column Kanban board powered by `motion/react` (Framer Motion) spring physics and drop micro-interactions alongside a live sprint countdown widget, full Jira Software & Product Discovery suite (including Goals/OKRs, Workflow Editor, Time Tracking, Audit Log, and Simulated Webhook Triggers for Slack & Email), SAFe PI Planning & Enterprise Suite (ROAM register, 5×5 Qualitative Risk Matrix, Program Board, PI Objectives, WSJF, Portfolio Kanban), Sprint Analytics with predictive Monte Carlo velocity forecasting, one-click Executive Summary PDF export, DPDP & International Security Compliance Hub, dark mode, ⌘K command palette, and an admin-only Markdown Documentation Vault.

---

## One-Command Download & Run (macOS & Windows)

### macOS / Linux (Terminal — one command)

Download all project files, install dependencies, and start the app locally:

```bash
git clone https://github.com/jamal-ahmed/agile-final-project.git && cd agile-final-project && npm install && npm run dev
```

Download **only the Markdown (`.md`) documentation bundle** into an `agile-docs/` folder on macOS / Linux:

```bash
mkdir -p agile-docs/docs agile-docs/.github/ISSUE_TEMPLATE && BASE="https://raw.githubusercontent.com/jamal-ahmed/agile-final-project/main" && for f in README.md .github/ISSUE_TEMPLATE/user-story.md docs/ARCHITECTURE.md docs/JIRA_SOFTWARE_GUIDE.md docs/AGILE_WORKFLOW.md docs/PRODUCT_MANAGEMENT.md docs/API_AND_DATA_MODEL.md docs/SECURITY.md docs/CONTRIBUTING.md docs/CHANGELOG.md docs/SETUP_AND_DOWNLOAD.md; do curl -fsSL "$BASE/$f" -o "agile-docs/$f"; done && ls -la agile-docs agile-docs/docs
```

### Windows (PowerShell — one command)

Download all project files, install dependencies, and start the app locally:

```powershell
git clone https://github.com/jamal-ahmed/agile-final-project.git; Set-Location agile-final-project; npm install; npm run dev
```

Download **only the Markdown (`.md`) documentation bundle** into an `agile-docs` folder on Windows:

```powershell
$base="https://raw.githubusercontent.com/jamal-ahmed/agile-final-project/main"; @("README.md",".github/ISSUE_TEMPLATE/user-story.md","docs/ARCHITECTURE.md","docs/JIRA_SOFTWARE_GUIDE.md","docs/AGILE_WORKFLOW.md","docs/PRODUCT_MANAGEMENT.md","docs/API_AND_DATA_MODEL.md","docs/SECURITY.md","docs/CONTRIBUTING.md","docs/CHANGELOG.md","docs/SETUP_AND_DOWNLOAD.md") | ForEach-Object { $dest="agile-docs\$_"; New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null; Invoke-WebRequest -Uri "$base/$_" -OutFile $dest }; Get-ChildItem -Recurse agile-docs -Filter *.md
```

> **Note:** For downloading directly as a `.zip`, self-extracting script, or individual `.md` files without Git/GitHub, see [`docs/SETUP_AND_DOWNLOAD.md`](./docs/SETUP_AND_DOWNLOAD.md). Inside the app, Admin **Jamal Ahmed** can also export every live document at once inside **Admin Docs (`.md`)**.

---

## Documentation Index (All `.md` Files)

| File | Description |
| :--- | :--- |
| [`README.md`](./README.md) | Master overview, complete feature catalog, and macOS/Windows one-command downloads |
| [`.github/ISSUE_TEMPLATE/user-story.md`](./.github/ISSUE_TEMPLATE/user-story.md) | Standardized Gherkin user-story issue template (Task 3) |
| [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) | Frontend architecture, modules, security utilities, PDF engine, and animations |
| [`docs/JIRA_SOFTWARE_GUIDE.md`](./docs/JIRA_SOFTWARE_GUIDE.md) | Complete Jira Software, Pro Modules, Product Discovery & Webhook Simulator guide |
| [`docs/AGILE_WORKFLOW.md`](./docs/AGILE_WORKFLOW.md) | Kanban drag-and-drop physics, live countdown, Burndown, Velocity, CFD & Monte Carlo |
| [`docs/PRODUCT_MANAGEMENT.md`](./docs/PRODUCT_MANAGEMENT.md) | SAFe 6.0 PI Planning, 5×5 Risk Matrix, WSJF, PM vs PO, History & Product Triads |
| [`docs/API_AND_DATA_MODEL.md`](./docs/API_AND_DATA_MODEL.md) | TypeScript schemas, `localStorage` keys, webhook payloads & JSON backup format |
| [`docs/SECURITY.md`](./docs/SECURITY.md) | Hardening controls, tamper-evident Audit Log, DPDP & International Security Acts |
| [`docs/CONTRIBUTING.md`](./docs/CONTRIBUTING.md) | Engineering standards, security checklist, local verification, and PR workflow |
| [`docs/CHANGELOG.md`](./docs/CHANGELOG.md) | Complete chronological release history and feature changelog |
| [`docs/SETUP_AND_DOWNLOAD.md`](./docs/SETUP_AND_DOWNLOAD.md) | Step-by-step macOS, Linux, and Windows setup and download commands |

---

## Complete Feature Catalog

### Workspace & Delivery
- **Jira Software Suite**: Full Jira top bar, app switcher, Discovery (`All ideas`, `Impact assessment`, `Roadmap`, `Impact vs Effort`, `Timeline roadmap`, `Idea intake`, `Opportunity tree`, `Archive`, custom views), Planning (`Summary`, `Backlog`, `Sprint Planning`, `Board`, `List` with inline edits & bulk actions, `Calendar`, `Reports`, `Burndown & Velocity`, `Sprint Analytics`), Issues & Work (`Issues`, `Forms`, `Components`), Development & Ops (`Code`, `Security`, `Releases`, `Deployments`, `Incidents & On-call`, live `Automation` + **Webhooks & Notify** simulator), Pro Modules (**Goals & OKRs**, **Workflow Editor**, **Time Tracking & Worklogs**, **Hash-Chained Audit Log**), and Knowledge & Admin (`Project pages`, `People & Teams`, `Apps`, `Project settings`).
- **Kanban Board**: Compact above-the-fold 5-column board (`Product Backlog`, `Sprint Backlog`, `In Progress`, `Review/QA`, `Done`) with:
  - **Framer Motion (`motion/react`) Spring Physics & Drop Micro-Interactions**: Shared `layoutId` cross-column card flight, true under-damped spring settle impulse with directional tilt and column-aware glow (**emerald** on **Done**, **blue** on active columns), dynamic in-column insertion slot parting neighboring cards as you drag, magnetic sliding top drop accent bar, animated story/point counter ticks with fleeting `+pts` delta badge, spring-animated drop slot previewing issue key & estimate, tactile `whileTap`/`whileHover` quick-move buttons (`‹` / `›`), automatic `MotionConfig reducedMotion="user"` accessibility, and full keyboard shortcuts (`/` search, `N` new story, `←`/`→` or `[`/`]` move focused card, `Enter` open, `?` shortcuts guide).
  - **Live Sprint Time Remaining Countdown Widget**: 1-second ticking header timer with urgency color coding (green/amber/red), progress underline, segmented Days/Hrs/Min/Sec popover, **Day Pace** vs **End Date** toggle, Pause/Resume, and quick link to edit sprint dates.
  - WIP limits, swimlanes, custom tag colors, audit lenses, and PNG/JPEG exports.
- **Sprint Analytics, Health, Capacity & Quality**: Unified **Dedicated Sprint Velocity Chart** (`SprintVelocityChart.tsx` — embedded across **Sprint Analytics**, **Burndown Chart**, and **Reports**), **Automated Sprint Health Insights** (`SprintHealthInsights.tsx` — live 0–100 health score flagging pace gaps, WIP breaches, blockers, missing estimates, and SAFe high/critical risks), **Test Coverage & Automated Pass Rate** (`TestCoverageWidget.tsx` — Donut rings, live Gherkin AC coverage, passed/failed/skipped stacked breakdown bar, interactive run-trend sparkline with hover readout, quality gate thresholds, editable suites including runtime seconds, Log Run confirmation, and formula-safe CSV export in **Overview** & **Quality & Tests** tab), dedicated **Sprint Capacity Calculator** (`SprintCapacityCalculator.tsx` — accessible from the main sidebar and **Sprint Analytics → Capacity** tab, deducting public holidays with per-member exemption, vacations/PTO with dates/notes, shared & personal meetings, focus factor, and contingency buffer, with stacked allocation bar, Slack summary copy, and formula-safe CSV export), **Cumulative Flow Diagram (CFD)**, **Cycle & WIP** health, day-by-day **Sprint Replay Simulator**, and **Predictive Monte Carlo Velocity Forecast** (1,000–10,000 seeded trials, P50/P70/P85/P95 cards, SVG histogram + cumulative S-curve, scope presets, scope-creep slider, recency weighting, and deadline odds checker).
- **Safe Data Portability**: **JSON Backup & Restore**, **Formula-Safe CSV Export**, **Sanitized CSV Issue Import** (up to 200 rows / 2 MB, formula-guard stripping), and **Scheduled Backup Status Reminders** (>7 days).
- **Issue Template Validator**: Live Gherkin validation for `.github/ISSUE_TEMPLATE/user-story.md`.
- **Burndown Chart, Vertical Milestone Markers & AI Forecast Badge**: Ideal vs actual remaining story points, target & linear forecast trajectories, interactive color-coded **vertical milestone line markers** (staggered pill badges, diamond guideline anchors, baseline ticks, click-to-pin highlight bands, and custom persisted project checkpoint days with quick presets & line colors), sprint day control, PNG/JPEG export, and an interactive **AI Sprint Completion Forecast Badge** (`SprintCompletionForecastBadge.tsx`) estimating final velocity, likely range, on-time probability, carryover, and recommended actions by blending recency-weighted historical completion rates with active burn pace.

### Agile Ceremonies
- **Confluence Dashboard**: Collaborative whiteboard sticky notes with stamps, locking, duplication, and Kanban sync.
- **Daily Standup Timer & Speaker Selector**: Interactive 15-minute countdown ring (`10m` / `15m` / `20m` presets, `-1m` / `+1m` adjusters, per-speaker timebox) with Web Audio API acoustic chimes (1-minute warning, speaker handoff, completion triad, mute & test controls), roulette-animated random speaker selector tracking spoken durations and absent members, live board blocker snapshot, and copyable Parking Lot notes.
- **Sprint Planning & Retrospective**: Inputs/Loop/Outputs planning checklist and Start/Stop/Continue retrospective board with voting and action owners.
- **Team Phases**: Tuckman's Forming, Storming, Norming, Performing interactive cycle.

### Product & Strategy (Including SAFe 6.0)
- **SAFe PI Planning & Enterprise Suite**: Complete interactive SAFe PI Planning guide and reference poster (`/assets/aistudio/image_91d9cb09.png`), Portfolio/ART/Team levels, RTE role matrix, Pre-PI checklist, Day 1 & Day 2 agendas, live **ROAM Risk Register**, **1–5 Confidence Vote**, **Qualitative 5×5 Risk Assessment Matrix** (Likelihood × Impact heat map synced with ROAM), **Program Board**, **PI Objectives & ART Predictability Measure**, **WSJF Prioritizer**, and **Portfolio Kanban**.
- **Product Triads**: Make, Sell, and Operate cross-functional model.
- **PM vs PO & History**: Role comparison matrix, 1931–2001 history timeline, First-Week PM Interview responses, and **Proof of Concept vs Prototype vs MVP vs MMP** comparison.
- **Dev Practices**: Agile, DevOps, CI/CD, and Microservices overview.

### Quality, Security, Compliance & Documentation
- **Submission Audit**: Automated 9-task / 20-point rubric auditor with PNG/JPEG proof tracking.
- **Privacy & Security Acts Hub**: Operational compliance tracker covering **DPDP Act 2023 (India)**, **GDPR**, **UK GDPR**, **CCPA/CPRA**, **ISO/IEC 27001:2022 & 27701**, **SOC 2 Type II**, **NIST CSF 2.0**, **HIPAA**, **PDPA / PIPEDA / LGPD**, and **PCI DSS v4.0** — plus DSAR & Grievance Register, Breach Tracker, DPO contact card, live browser storage inventory, JSON portability export, and two-step erasure reset.
- **Hardened Client Security & Resilience**: CSP/Referrer/`nosniff` headers, root React `ErrorBoundary` fallback, `safeJsonParse()` prototype-pollution stripping & array-shape checks across every storage reader, strict URL & raster image validation (max 5 MB), formula-safe CSV export (including Issues Navigator) & filename sanitization, sandboxed print `<iframe>`, cleaned-up UI timers, 30-minute idle-timeout admin session, and tamper-evident hash-chained Audit Log.
- **Admin Profile Photo (Everywhere)**: Admin-only avatar management displaying Jamal Ahmed's profile photo (`/assets/aistudio/image_7436bd35.png`) consistently across the header, board, backlog, roadmap, settings, admin vault, and burndown screenshot exports.
- **Admin-Only Markdown Docs Vault**: Managing all `.md` files in-app with pure-JSX preview (zero raw HTML injection), live editing, custom docs, and macOS/Windows download scripts locked to `jamal.ahmed2@gmail.com`.

### Productivity & One-Click Executive Exports
- **One-Click Executive Summary PDF (`Exec PDF`)**: Generates and immediately downloads a crisp 2-page vector PDF (`jspdf`) consolidating sprint KPIs, OKR goals, SAFe PI objectives, vector burndown chart & forecast, historical predictability, 5×5 risk heat matrix, prioritized ROAM register, open security/incidents/blockers, and board flow distribution. Available from the global top bar, Workspace Settings, and `⌘K` Command Palette.
- **Grouped Collapsible Sidebar + Icon-Only Rail**
- **Global `⌘K` / `Ctrl+K` Command Palette**
- **Light / Dark Mode Toggle**
- **JSON Backup & Restore**, **Formula-Safe CSV Export**, and **Printable Executive Project Report**

---

## Direct Link to User Story Template

- **[`.github/ISSUE_TEMPLATE/user-story.md`](./.github/ISSUE_TEMPLATE/user-story.md)**

```gherkin
Given [some context]
When [certain action is taken]
Then [the outcome of action is observed]
```

---

## License & Ownership

@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).
