# Changelog

All notable updates to **Agile Kanban Submission Studio (`agile-final-project`)**.

## Latest — Executive PDF, Live Countdown, Drag Physics & Full Docs Sync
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
