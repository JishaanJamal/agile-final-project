# Agile Kanban Submission Studio (`agile-final-project`)

**Admin & Owner:** Jamal Ahmed (`jamal.ahmed2@gmail.com`)  
**Repository:** `jamal-ahmed/agile-final-project`  
**Stack:** React 19 · TypeScript · Vite 8 · Tailwind CSS v4 · Firebase Auth & Firestore (Admin Docs Vault)

An end-to-end Agile, Scrum, Kanban, Product Management, and Jira Software workspace featuring a 5-column Kanban board, full Jira Software & Product Discovery suite, Sprint Analytics (Velocity Trends, Cumulative Flow Diagram, Day-by-Day Sprint Replay Simulator), Confluence Whiteboard, Sprint Planning & Retrospective tools, PM vs PO & History timeline, Dev Practices, 9-Task Submission Audit, JSON/CSV/PDF exports, dark mode, ⌘K command palette, and an admin-only Markdown Documentation Vault.

---

## One-Command Download & Run (macOS & Windows)

### macOS / Linux (Terminal — one command)

Download all project files, install dependencies, and start the app locally:

```bash
git clone https://github.com/jamal-ahmed/agile-final-project.git && cd agile-final-project && npm install && npm run dev
```

Download **only the Markdown (`.md`) documentation bundle** into a `agile-docs/` folder on macOS / Linux:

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

> **Note:** For downloading directly as a `.zip` or individual `.md` files without Git/GitHub, see [`docs/SETUP_AND_DOWNLOAD.md`](./docs/SETUP_AND_DOWNLOAD.md). Inside the app, Admin **Jamal Ahmed** can also click **Download Bundle** inside **Admin Docs (`.md`)** to export every live document at once.

---

## Documentation Index (All `.md` Files)

| File | Description |
| :--- | :--- |
| [`README.md`](./README.md) | Master overview, feature summary, and macOS/Windows one-command downloads |
| [`.github/ISSUE_TEMPLATE/user-story.md`](./.github/ISSUE_TEMPLATE/user-story.md) | Standardized Gherkin user-story issue template (Task 3) |
| [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) | Frontend architecture, view routing, state persistence, dark mode, and ⌘K palette |
| [`docs/JIRA_SOFTWARE_GUIDE.md`](./docs/JIRA_SOFTWARE_GUIDE.md) | Complete Jira Software & Product Discovery suite guide |
| [`docs/AGILE_WORKFLOW.md`](./docs/AGILE_WORKFLOW.md) | 5-column Kanban flow, WIP limits, Burndown, Sprint Analytics, Velocity & CFD |
| [`docs/PRODUCT_MANAGEMENT.md`](./docs/PRODUCT_MANAGEMENT.md) | PM vs PO, 1931–2001 History, Product Triads, First-Week Interview, PoC/Prototype/MVP/MMP |
| [`docs/API_AND_DATA_MODEL.md`](./docs/API_AND_DATA_MODEL.md) | TypeScript schemas, Firestore security blueprint, and backup JSON format |
| [`docs/SECURITY.md`](./docs/SECURITY.md) | Admin-only access control policy for `jamal.ahmed2@gmail.com` |
| [`docs/CONTRIBUTING.md`](./docs/CONTRIBUTING.md) | Engineering standards, local verification, and PR checklist |
| [`docs/CHANGELOG.md`](./docs/CHANGELOG.md) | Release history and feature changelog |
| [`docs/SETUP_AND_DOWNLOAD.md`](./docs/SETUP_AND_DOWNLOAD.md) | Step-by-step macOS, Linux, and Windows setup and download commands |

---

## Key Features

### Workspace & Delivery
- **Jira Software Suite**: Full Jira top bar, app switcher, Discovery (`All ideas`, `Impact assessment`, `Roadmap`, `Impact vs Effort`, `Timeline roadmap`, `Idea intake`, `Opportunity tree`, `Archive`, custom views), Planning (`Summary`, `Backlog`, `Sprint Planning`, `Board`, `List` with inline edits & bulk actions, `Calendar`, `Reports`, `Burndown & Velocity`, `Sprint Analytics`), Issues & Work (`Issues`, `Forms`, `Components`), Development & Ops (`Code`, `Security`, `Releases`, `Deployments`, `Incidents & On-call`, live `Automation`), and Knowledge & Admin (`Project pages`, `People & Teams`, `Apps`, `Project settings`).
- **Kanban Board**: Compact above-the-fold 5-column board (`Product Backlog`, `Sprint Backlog`, `In Progress`, `Review/QA`, `Done`) with drag-and-drop, WIP limits, audit lenses, and PNG/JPEG exports.
- **Sprint Analytics**: Interactive **Velocity Trends** (committed vs completed, rolling 3-sprint average, editable historical sprints), **Cumulative Flow Diagram** (stacked area, points/issues toggle, forecast shading, stage isolation), **Cycle & WIP** health, and a day-by-day **Sprint Replay Simulator**.
- **Issue Template Validator**: Live Gherkin validation for `.github/ISSUE_TEMPLATE/user-story.md`.
- **Burndown Chart**: Ideal vs actual remaining story points with sprint day control and historical velocity table.

### Agile Ceremonies & Product Strategy
- **Confluence Dashboard**: Collaborative whiteboard sticky notes with stamps, locking, and Kanban sync.
- **Sprint Planning & Retrospective**: Inputs/Loop/Outputs planning checklist and Start/Stop/Continue retrospective board with voting.
- **Team Phases**: Tuckman's Forming, Storming, Norming, Performing interactive cycle.
- **Product Triads**: Make, Sell, and Operate cross-functional model.
- **PM vs PO & History**: Role comparison matrix, 1931–2001 history timeline, First-Week PM Interview responses, and **Proof of Concept vs Prototype vs MVP vs MMP** comparison.
- **Dev Practices**: Agile, DevOps, CI/CD, and Microservices overview.

### Admin-Only Markdown Docs Vault
- **Admin Lock:** Viewing, creating, editing, removing, and downloading managed `.md` documents in the **Admin Docs (`.md`)** tab is restricted to **`jamal.ahmed2@gmail.com`** via a browser-local admin lock (Firebase setup was declined; enable Firebase Auth + Firestore Security Rules later for server-verified enforcement).

### Productivity & Exports
- **Grouped Collapsible Sidebar + Icon-Only Rail**
- **Global `⌘K` / `Ctrl+K` Command Palette** (jump to views, Jira tools, stories, ideas, and actions)
- **Light / Dark Mode Toggle**
- **JSON Backup & Restore**, **CSV Story Export**, and **Printable Executive Project Report (PDF)**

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
