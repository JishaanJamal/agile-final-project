# Security & Admin Access Policy

## Designated Administrator

Only **Jamal Ahmed** (`jamal.ahmed2@gmail.com`) is designated to view, create, edit, remove, and export managed Markdown (`.md`) documents inside the **Admin Docs (`.md`)** vault.

## Current Enforcement Mode

Because Firebase setup was declined for this workspace, the in-app **Admin Docs (`.md`)** vault currently operates with a **browser-local admin lock** persisted in `sessionStorage` / `localStorage`.

> **Important Security Note:** A browser-local gate is convenient for single-user workflows and accidental-edit prevention, but it is **not** a substitute for server-verified authentication when sharing a public deployment. To enforce cryptographically verified access control, enable **Firebase Authentication (Google Sign-In)** and **Cloud Firestore Security Rules** restricting `/adminDocs/{docId}` to `request.auth.token.email_verified == true && request.auth.token.email == 'jamal.ahmed2@gmail.com'`.

## Data Hygiene

- **No hardcoded secrets** or private API keys are stored in source code or `.md` files.
- **No raw HTML injection:** Markdown previews render strictly via React JSX without `dangerouslySetInnerHTML`.
- **Safe exports:** Printable PDF reports and CSV exports escape HTML entities and CSV delimiters.
- **Backup validation:** JSON restore checks structural integrity (`stories` array and `sprint` object) before updating state.

## Contact

For access or security inquiries, contact **Jamal Ahmed** at `jamal.ahmed2@gmail.com`.

---

@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).
