# Agile Workflow & Sprint Analytics Guide

## 5-Column Kanban Pipeline

| Column ID | Display Name | Purpose |
| :--- | :--- | :--- |
| `product-backlog` | **Product Backlog** | Prioritized stories & tech debt awaiting commitment |
| `sprint-backlog` | **Sprint Backlog** | Stories committed to the active sprint |
| `in-progress` | **In Progress** | Active engineering work in flight (WIP monitored) |
| `review-qa` | **Review/QA** | Code review and Gherkin acceptance verification |
| `done` | **Done** | Verified stories meeting all acceptance criteria |

## WIP Limits & Flow Control

Each column supports a configurable WIP (Work In Progress) limit. Moving an issue into a column exceeding its limit triggers a quiet toast warning and flags the stage inside **Sprint Analytics → Cycle & WIP**.

## Sprint Analytics Tab

1. **Velocity Trends (SVG Chart)**
   - Compares **Committed** vs **Completed** story points across historical sprints and the active sprint.
   - Displays a **hollow green projected bar** for the active sprint based on current daily throughput.
   - Overlays an **Average Velocity** dashed reference line and a **3-Sprint Rolling Average** trend line.
   - Editable **Historical Sprint Velocity Data** table lets you add, update, or remove past sprints.

2. **Cumulative Flow Diagram (CFD)**
   - Stacked area visualization across all 5 workflow columns (`Done`, `Review / QA`, `In Progress`, `Sprint Backlog`, `Product Backlog`).
   - Switch units between **Story Points** and **Issue Count**.
   - Toggle **Forecast** projection days beyond the current sprint day.
   - Click stage legend pills to isolate or hide individual bands.

3. **Interactive Sprint Replay Simulator**
   - Use **Replay Sprint / Pause**, step buttons, or the day slider (`Day 1 … Day N`) to animate Velocity projections and CFD progression day by day.
   - Click **Save Day** to persist a simulated day as the live sprint day, or **Live** to revert to preview-free state.

## Ceremonies

- **Sprint Planning:** Captures *Inputs*, *What / How / Who* loop notes, and *Outputs* readiness checklist.
- **Sprint Retrospective:** Interactive *Start / Stop / Continue* board with voting and action owners.
- **Burndown Chart:** Ideal linear guideline vs actual remaining effort with PNG/JPEG screenshot export.

---

@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).
