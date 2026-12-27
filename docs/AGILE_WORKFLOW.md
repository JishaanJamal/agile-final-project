# Agile Workflow & Sprint Analytics Guide

## 5-Column Kanban Pipeline

| Column ID | Display Name | Purpose |
| :--- | :--- | :--- |
| `product-backlog` | **Product Backlog** | Prioritized stories & tech debt awaiting commitment |
| `sprint-backlog` | **Sprint Backlog** | Stories committed to the active sprint |
| `in-progress` | **In Progress** | Active engineering work in flight (WIP monitored) |
| `review-qa` | **Review/QA** | Code review and Gherkin acceptance verification |
| `done` | **Done** | Verified stories meeting all acceptance criteria |

## Drag-and-Drop Spring Physics & Micro-Interactions (`motion/react`)

The Kanban board (`src/components/KanbanBoard.tsx`) uses **Framer Motion (`motion/react`)** spring physics wrapped in `<MotionConfig reducedMotion="user">` and `<LayoutGroup>`:

- **Cross-column `layoutId` spring flight:** Moving an issue via drag-and-drop, keyboard arrows (`←` / `→` or `[` / `]`), or quick-move buttons (`‹` / `›`) smoothly glides the card into its destination column with calibrated spring physics (`CARD_LAYOUT_SPRING`).
- **Directional under-damped spring settle & Done glow:** Dropped cards launch from an impulse pose (`scale: 1.06`, directional tilt, `-10px` lift) into a real under-damped spring (`CARD_DROP_SETTLE_SPRING`) with natural overshoot and decay—glowing **emerald** when landing in **Done** and **blue** in active columns.
- **Magnetic column highlight & dynamic insertion slot:** Eligible drop columns lift smoothly (`COLUMN_SPRING`) with a gliding top accent bar while hovering between cards parts neighboring cards with a spring-animated insertion indicator showing where the dropped card will land.
- **Rich animated drop slot:** `<AnimatePresence>` expands an elastic drop target showing a pulsing indicator, destination name, dragged issue key, and story points.
- **Live counter ticks & delta badges:** Column issue counts and story point totals pop with spring ticks when updated, accompanied by a fleeting `+pts` / `+1` emerald badge and column landing pulse.
- **Flicker-free drag zones & tactile buttons:** `dragDepthRef` prevents highlight flicker across nested cards; quick-move `‹` / `›` buttons use crisp `whileHover` / `whileTap` springs.
- **Accessibility:** Honors OS reduced-motion preferences automatically via `<MotionConfig reducedMotion="user">` and `@media (prefers-reduced-motion: reduce)`.

## Live Sprint Time Remaining Countdown Widget

Located in the Kanban board header (`src/components/SprintCountdownWidget.tsx`):

- **1-second live tick** displaying remaining time (`Xd HH:MM:SS`) with a subtle elapsed progress underline.
- **Urgency coding:** Green (on track, 3+ days), Amber (ending soon, < 3 days), Rose (final day or overdue).
- **Interactive details popover:** Segmented `DAYS / HRS / MIN / SEC` clock, toggle between **Day Pace** (`currentDay / durationDays`) and **End Date** (real calendar target), **Pause / Resume**, and **Edit Sprint Dates** shortcut.

## WIP Limits & Flow Control

Each column supports a configurable WIP (Work In Progress) limit (inline or modal). Moving an issue into a column exceeding its limit triggers a quiet toast warning and flags the stage inside **Sprint Analytics → Cycle & WIP**.

## Sprint Analytics & Predictive Forecasting

1. **Unified Sprint Velocity Chart (`src/components/SprintVelocityChart.tsx`)**
   - Reusable grouped SVG bar chart embedded in **Sprint Analytics** (**Overview** & **Velocity Trends**), **Burndown Chart**, and **Jira Reports** (single source of truth).
   - Defaults to **Historical Only** (comparing **Committed** vs **Completed** story points across past sprints) with a one-click toggle to include the **Active Sprint** (with hollow green projected finish bar).
   - Displays summary KPIs (**Avg Completed** + trend delta, **Avg Predictability %**, **Delivery Range**, and **Total Carryover**), toggleable **Avg Velocity** dashed reference line and **3-Sprint Rolling Average** trend line, keyboard/hover detail bar (variance & daily burn rate), and one-click formula-safe **CSV** export.
   - Editable **Historical Sprint Velocity Data** table in **Sprint Analytics → Velocity** and **Burndown** lets you add, update, or remove past sprints.

2. **Automated Sprint Health Insights (`src/components/SprintHealthInsights.tsx`)**
   - Calculates a live **0–100 Sprint Health Score** (`Healthy` / `Watch` / `At Risk`).
   - Flags projected carryover gaps, WIP limit breaches, blocked/flagged items, missing estimates on active stories, active high/critical SAFe risks, and low historical predictability with direct action links.

3. **Dedicated Sprint Capacity Calculator (`src/components/SprintCapacityCalculator.tsx`)**
   - Accessible both as its own **Capacity Calculator** sidebar view and as the **Capacity** tab inside **Sprint Analytics**.
   - Models realistic sprint availability from gross team hours by deducting:
     - **Company & Public Holidays** (full `1.0d` or half `0.5d` day, with per-member **Exempt** toggle for distributed timezones).
     - **Vacations / PTO** (per-member days plus optional date/reason notes).
     - **Sprint Meetings & Ceremonies** (Daily Standup, Planning, Refinement, Review, Retro, and custom syncs; daily meetings automatically skip each member's vacation and holiday days) plus **Extra Personal Meetings (hrs)**.
     - **Focus Factor %** and **Contingency Buffer %** (default `10%`).
   - Displays a 4-metric summary strip, stacked gross-hour allocation bar, **Committed vs Calculated Capacity** gauge (`Overcommitted` / `Optimal Fit` / `Buffer Available`), **Copy Summary** button, and formula-safe **CSV** export.

4. **Kanban Keyboard Shortcuts & Quick-Move Controls**
   - Press **`/`** to focus search, **`N`** to create a new story, **`?`** to toggle the shortcut guide, **`Enter`** to open a focused card, and **`←` / `→` (or `[` / `]`)** to move a focused card across columns using the same spring settle animation physics. Hover/focus **`‹` / `›`** buttons provide instant one-click moves.

5. **Predictive Monte Carlo Velocity Forecast (`MonteCarloForecastWidget.tsx`)**
   - Available inside both **Sprint Analytics → Overview** and the dedicated **Monte Carlo** tab.
   - Runs **1,000–10,000 seeded simulations** using historical sprint throughput.
   - Displays **P50, P70, P85, and P95** projected completion dates and sprint counts.
   - Pure-SVG **histogram** + **cumulative S-curve** probability distribution.
   - Controls for **scope presets**, **scope-creep slider**, **recency weighting**, and a **deadline odds checker**.

6. **Cumulative Flow Diagram (CFD)**
   - Stacked area visualization across all 5 workflow columns (`Done`, `Review / QA`, `In Progress`, `Sprint Backlog`, `Product Backlog`).
   - Switch units between **Story Points** and **Issue Count**, toggle forecast shading, and isolate individual bands.

7. **Interactive Sprint Replay Simulator**
   - Use **Replay Sprint / Pause**, step buttons, or the day slider (`Day 1 … Day N`) to animate Velocity projections and CFD progression day by day.
   - Click **Save Day** to persist a simulated day as the live sprint day, or **Live** to revert.

8. **Test Coverage & Automated Pass Rate (`src/components/TestCoverageWidget.tsx`)**
   - Compact widget in **Sprint Analytics → Overview** and full editable suite editor in the **Quality & Tests** tab.
   - Displays SVG donut rings for **Automated Pass Rate** and weighted **Code Coverage**, live **Gherkin Acceptance Criteria Verified %** from active Review/Done stories, a multi-run **SVG trend sparkline**, configurable **Quality Gate** thresholds, **Log Run** snapshot capture, add/remove suites (`Unit`, `Integration`, `E2E`, `Security`), and formula-safe **CSV** export.

## Executive Summary PDF Export

Click **Exec PDF** in the top bar (or inside **Workspace Settings** / `⌘K` Command Palette) to download a formatted 2-page vector PDF consolidating sprint goals, PI objectives, vector burndown chart & forecast, historical velocity, 5×5 risk matrix, ROAM register, and open blockers/security items.

## Ceremonies

- **Daily Standup Timer (`src/components/DailyStandupTimer.tsx`):** Interactive 15-minute countdown ring (`10m` / `15m` / `20m` presets) with Web Audio API chimes (1-minute warning, speaker handoff, completion chord, mute toggle, and Test Chime), random speaker selector with shuffle animation and spoken-duration tracking, absent toggle, live flagged-blocker cards linked to the story drawer, and copyable Parking Lot notes.
- **Sprint Planning:** Captures *Inputs*, *What / How / Who* loop notes, and *Outputs* readiness checklist.
- **Sprint Retrospective:** Interactive *Start / Stop / Continue* board with voting and action owners.
- **Burndown Chart (`src/components/BurndownView.tsx`):** Ideal linear guideline vs actual remaining effort, target & linear forecast lines, interactive color-coded **vertical milestone line markers** (collision-free staggered top pill badges, diamond guideline & baseline anchors, click-to-pin vertical highlight band, and customizable project checkpoint days persisted in `agile-burndown-custom-milestones-v1`), PNG/JPEG screenshot export, and an interactive **AI Sprint Completion Forecast Badge** (`SprintCompletionForecastBadge.tsx`) blending recency-weighted historical completion rates with live burn pace to estimate final velocity, likely range, carryover, and on-time probability.

---

@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).
