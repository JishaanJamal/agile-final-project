# Setup & One-Command Download Guide (macOS, Linux & Windows)

This guide covers downloading the entire `agile-final-project` repository or downloading **only the Markdown (`.md`) documentation files** using a single copy-paste command.

## Prerequisites

- **Full App:** [Git](https://git-scm.com/) and [Node.js 20+](https://nodejs.org/)
- **Markdown Docs Only:** Built-in `curl` (macOS/Linux) or `PowerShell` (Windows)

---

## Option A: Full App — One Command

### macOS / Linux (Terminal)

```bash
git clone https://github.com/jamal-ahmed/agile-final-project.git && cd agile-final-project && npm install && npm run dev
```

### Windows (PowerShell)

```powershell
git clone https://github.com/jamal-ahmed/agile-final-project.git; Set-Location agile-final-project; npm install; npm run dev
```

### Windows (Command Prompt / CMD)

```cmd
git clone https://github.com/jamal-ahmed/agile-final-project.git && cd agile-final-project && npm install && npm run dev
```

Open `http://localhost:3000` in your browser once the dev server starts.

---

## Option B: Download All `.md` Files Only — One Command

### macOS / Linux (Terminal)

```bash
mkdir -p agile-docs/docs agile-docs/.github/ISSUE_TEMPLATE && BASE="https://raw.githubusercontent.com/jamal-ahmed/agile-final-project/main" && for f in README.md .github/ISSUE_TEMPLATE/user-story.md docs/ARCHITECTURE.md docs/JIRA_SOFTWARE_GUIDE.md docs/AGILE_WORKFLOW.md docs/PRODUCT_MANAGEMENT.md docs/API_AND_DATA_MODEL.md docs/SECURITY.md docs/CONTRIBUTING.md docs/CHANGELOG.md docs/SETUP_AND_DOWNLOAD.md; do curl -fsSL "$BASE/$f" -o "agile-docs/$f"; done && ls -la agile-docs agile-docs/docs
```

### Windows (PowerShell)

```powershell
$base="https://raw.githubusercontent.com/jamal-ahmed/agile-final-project/main"; @("README.md",".github/ISSUE_TEMPLATE/user-story.md","docs/ARCHITECTURE.md","docs/JIRA_SOFTWARE_GUIDE.md","docs/AGILE_WORKFLOW.md","docs/PRODUCT_MANAGEMENT.md","docs/API_AND_DATA_MODEL.md","docs/SECURITY.md","docs/CONTRIBUTING.md","docs/CHANGELOG.md","docs/SETUP_AND_DOWNLOAD.md") | ForEach-Object { $dest="agile-docs\$_"; New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null; Invoke-WebRequest -Uri "$base/$_" -OutFile $dest }; Get-ChildItem -Recurse agile-docs -Filter *.md
```

---

## Option C: Download Directly as a GitHub ZIP Archive

### macOS / Linux

```bash
curl -fsSL https://github.com/jamal-ahmed/agile-final-project/archive/refs/heads/main.zip -o agile-final-project.zip && unzip -q agile-final-project.zip && cd agile-final-project-main
```

### Windows (PowerShell)

```powershell
Invoke-WebRequest -Uri "https://github.com/jamal-ahmed/agile-final-project/archive/refs/heads/main.zip" -OutFile agile-final-project.zip; Expand-Archive -Path agile-final-project.zip -DestinationPath . -Force; Set-Location agile-final-project-main
```

---

## Option D: Export Inside the App (Admin Only)

Unlock **Admin Docs (`.md`)** as **`jamal.ahmed2@gmail.com`** (local admin lock with 30-minute idle timeout), then use:
- **Download `.md`** for any individual document
- **Self-Extracting Mac (`.sh`) / Windows (`.ps1`) Script** to recreate all live `.md` files offline without Git or GitHub
- **Reset to Built-In Docs** if you want to pull the latest bundled Markdown updates from the repository

## Option E: One-Click Executive Summary PDF

Click **Exec PDF** in the top navigation bar (or inside **Workspace Settings** / `⌘K` Command Palette) to instantly download a consolidated 2-page executive PDF containing sprint goals, PI objectives, burndown metrics & vector chart, 5×5 risk matrix, ROAM register, and security/blocker posture.

## Troubleshooting

- **`port 3000 already in use`:** Stop the existing process or run `npm run dev -- --port 3001`.
- **PowerShell execution policy error:** Run commands directly in a standard PowerShell prompt (the one-liners above do not require changing `ExecutionPolicy`).
- **404 on `raw.githubusercontent.com`:** If your GitHub repository is private or on a different branch name (e.g., `master`), replace `main` with your default branch or use **Option A** / **Option D**.
- **Outdated docs in Admin Vault:** Click **Sync Built-In Docs** / reset in **Admin Docs (`.md`)** to refresh cached `.md` files stored in `localStorage`.

---

@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).
