# Product Management, SAFe 6.0 & History

This document summarizes the Product Management, Strategy, and **SAFe 6.0 PI Planning** views built into `agile-final-project`.

## SAFe 6.0 PI Planning & Enterprise Suite

Located under **Product & Strategy → SAFe PI Planning** (`src/components/SafePiPlanningView.tsx`):

- **Reference Cheat Sheet & Poster:** Interactive reproduction of the SAFe PI Planning Cheat Sheet alongside the embedded poster (`/assets/aistudio/image_91d9cb09.png`).
- **Levels & RTE Roles:** Portfolio Level (LPM, Epic Owners, Business Owners), Program Level / ART (RTE, PM, System Architect), and Team Level (Agile Teams), plus RTE responsibilities across *Before PI*, *During PI*, *After PI*, and *End of PI*.
- **Pre-PI Readiness Checklist:** Interactive readiness checklist tracked live and included in the **Executive Summary PDF**.
- **2-Day PI Planning Event Agenda:** Structured Day 1 (*Align*) and Day 2 (*Commit*) schedules.
- **ROAM Risk Register:** Live risk log categorized as **R**esolved, **O**wned, **A**ccepted, or **M**itigated, with owner tracking and severity scoring.
- **Qualitative 5×5 Risk Assessment Matrix (`SafeRiskMatrix.tsx`):**
  - Likelihood (1 Rare → 5 Almost Certain) × Impact (1 Minimal → 5 Severe) heat map synced live with the ROAM register.
  - Score bands: **Low** (1–4), **Medium** (5–9), **High** (10–15), **Critical** (16–25).
  - Supports inline re-scoring, clicking any cell to add a risk at that exact `L×I` score, live active exposure score total, and **Hide Resolved (`R`)** toggle.
- **1–5 Confidence Vote:** Team fist-of-five confidence voting with live weighted average.
- **Enterprise Modules (`SafeEnterpriseModules.tsx`):**
  - **Program Board** — Cross-team feature delivery & dependencies across PI iterations.
  - **PI Objectives & ART Predictability** — Committed vs uncommitted team objectives with live `Actual / Plan` predictability percentage (consolidated into the **Executive Summary PDF**).
  - **WSJF Prioritizer** — Weighted Shortest Job First calculator (`Cost of Delay / Job Size`).
  - **Portfolio Kanban** — Funnel, Reviewing, Analyzing, Portfolio Backlog, Implementing, and Done stages for strategic Epics.

## Product Manager vs. Product Owner

| Responsibility | Product Manager | Product Owner |
| :--- | :--- | :--- |
| Stakeholder focus | Works with outside stakeholders | Works with internal stakeholders |
| Vision & alignment | Helps define the product vision | Helps teams execute on a shared vision |
| Success definition | Outlines what success looks like | Outlines the plan for achieving success |
| Ownership | Owns vision, marketing, ROI | Owns team backlog and fulfillment work |
| Operating altitude | Works at a conceptual level | Involved in day-to-day activities |

## Historical Timeline (1931–2001)

- **1931** — Neil H. McElroy writes the "brand men" memo, later advising Bill Hewlett and David Packard at Stanford.
- **Late 1940s** — Toyota develops JIT (Just-In-Time) manufacturing principles, later adopted by HP.
- **1953** — Toyota develops the Kanban method.
- **1943–1993** — Hewlett-Packard sustains 50 years of 20% Y/Y growth with the "brand men" philosophy.
- **2001** — The Agile Manifesto is written, paving the way for modern Product Management roles.

## First-Week PM Interview Question

> *"How would you spend your first week on the job here?"*

- "Hunker down and study the platform and architecture."
- "Probably call a few meetings with the team and figure out who my stakeholders are."
- "Build relationships with the developers and designers. Take them to lunch. Buy them a few beers."
- "Dig through the data. Start looking at what analytics are in place."
- "Talk to your best customers and ask them about what they like about the product."

## Proof of Concept vs. Prototype vs. MVP vs. MMP

| Artifact | What It Tests | Who Usually Sees It | Example |
| :--- | :--- | :--- | :--- |
| **Proof of Concept (PoC)** | Whether an idea or technology is feasible | Internal teams or stakeholders | Testing whether an integration can work |
| **Prototype** | How a product or feature might look or function | Internal teams, users, or stakeholders | Clickable wireframe of a new app flow |
| **MVP** | Whether a usable product solves a real customer problem | Early users or customers | A basic version of a product with core functionality |
| **MMP** | Whether a product is ready to be marketed and sold more broadly | Target market or customer segment | A polished release with the minimum marketable feature set |

## Product Triads

- **Make** — Product, Engineering, Design building the right usable product.
- **Sell** — Marketing, Sales, Enablement taking value to market.
- **Operate** — Support, Ops, Legal/Finance running reliable delivery.

---

@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).
