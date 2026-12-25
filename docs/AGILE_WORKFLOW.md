# Agile Workflow & Sprint Analytics Guide

## 5-Column Kanban Pipeline

| Column ID | Display Name | Purpose |
| :--- | :--- | :--- |
| `product-backlog` | **Product Backlog** | Prioritized stories & tech debt awaiting commitment |
| `sprint-backlog` | **Sprint Backlog** | Stories committed to the active sprint |
| `in-progress` | **In Progress** | Active engineering work in flight (WIP monitored) |
| `review-qa` | **Review/QA** | Code review and Gherkin acceptance verification |
| `done` | **Done** | Verified stories meeting all acceptance criteria |

## Drag-and-Drop Animation Physics & Column Transitions

The Kanban board (`src/components/KanbanBoard.tsx` + `src/index.css`) uses GPU-accelerated CSS spring physics (`cubic-bezier(0.22, 1, 0.36, 1)`) for crisp tactile feedback:

- **Card lift & tilt:** Dragged cards scale and angle slightly with elevated shadows and grab/grabbing cursors.
- **Flicker-free drop zones:** A `dragDepthRef` counter prevents column highlight flicker when crossing nested child cards.
- **Animated drop placeholder:** Active cross-column drop targets display a smooth *"Drop to move to {column}"* indicator.
- **Spring settle & column pulse:** Dropped cards settle with a spring bounce and glow, while cross-column moves trigger a subtle destination column landing pulse.
- **Accessibility:** All motion automatically honors `@media (prefers-reduced-motion: reduce)`.

## Live Sprint Time Remaining Countdown Widget

Located in the Kanban board header (`src/components/SprintCountdownWidget.tsx`):

- **1-second live tick** displaying remaining time (`Xd HH:MM:SS`) with a subtle elapsed progress underline.
- **Urgency coding:** Green (on track, 3+ days), Amber (ending soon, < 3 days), Rose (final day or overdue).
- **Interactive details popover:** Segmented `DAYS / HRS / MIN / SEC` clock, toggle between **Day Pace** (`currentDay / durationDays`) and **End Date** (real calendar target), **Pause / Resume**, and **Edit Sprint Dates** shortcut.

## WIP Limits & Flow Control

Each column supports a configurable WIP (Work In Progress) limit (inline or modal). Moving an issue into a column exceeding its limit triggers a quiet toast warning and flags the stage inside **Sprint Analytics → Cycle & WIP**.

## Sprint Analytics & Predictive Forecasting

1. **Velocity Trends (SVG Chart)**
   - Compares **Committed** vs **Completed** story points across historical sprints and the active sprint.
   - Displays a hollow green projected bar for the active sprint based on current daily throughput.
   - Overlays an **Average Velocity** dashed line and a **3-Sprint Rolling Average** trend line.
   - Editable **Historical Sprint Velocity Data** table lets you add, update, or remove past sprints.

2. **Predictive Monte Carlo Velocity Forecast (`MonteCarloForecastWidget.tsx`)**
   - Available inside both **Sprint Analytics → Overview** and the dedicated **Monte Carlo** tab.
   - Runs **1,000–10,000 seeded simulations** using historical sprint throughput.
   - Displays **P50, P70, P85, and P95** projected completion dates and sprint counts.
   - Pure-SVG **histogram** + **cumulative S-curve** probability distribution.
   - Controls for **scope presets**, **scope-creep slider**, **recency weighting**, and a **deadline odds checker**.

3. **Cumulative Flow Diagram (CFD)**
   - Stacked area visualization across all 5 workflow columns (`Done`, `Review / QA`, `In Progress`, `Sprint Backlog`, `Product Backlog`).
   - Switch units between **Story Points** and **Issue Count**, toggle forecast shading, and isolate individual bands.

4. **Interactive Sprint Replay Simulator**
   - Use **Replay Sprint / Pause**, step buttons, or the day slider (`Day 1 … Day N`) to animate Velocity projections and CFD progression day by day.
   - Click **Save Day** to persist a simulated day as the live sprint day, or **Live** to revert.

## Executive Summary PDF Export

Click **Exec PDF** in the top bar (or inside **Workspace Settings** / `⌘K` Command Palette) to download a formatted 2-page vector PDF consolidating sprint goals, PI objectives, vector burndown chart & forecast, historical velocity, 5×5 risk matrix, ROAM register, and open blockers/security items.

## Ceremonies

- **Sprint Planning:** Captures *Inputs*, *What / How / Who* loop notes, and *Outputs* readiness checklist.
- **Sprint Retrospective:** Interactive *Start / Stop / Continue* board with voting and action owners.
- **Burndown Chart:** Ideal linear guideline vs actual remaining effort, target & linear forecast lines, milestones, and PNG/JPEG screenshot export.

---

@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).
