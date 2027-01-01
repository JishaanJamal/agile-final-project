# Security, Privacy & Compliance Policy

## Designated Administrator & DPO

- **Administrator / Data Protection Officer (DPO):** **Jamal Ahmed** (`jamal.ahmed2@gmail.com`)
- Only the designated administrator may unlock editing, avatar updates, and managed `.md` document exports inside **Admin Docs (`.md`)** and **Workspace Settings**.

## Application Security Hardening (`src/utils/security.ts` & `index.html`)

| Control | Implementation |
| :--- | :--- |
| **HTTP / Meta Security Headers** | `Content-Security-Policy`, `Referrer-Policy`, and `X-Content-Type-Options: nosniff` meta tags in `index.html` |
| **Prototype-Pollution Defense** | `stripDangerousKeys()` & `safeJsonParse()` strip `__proto__`, `constructor`, and `prototype` keys across every `localStorage` reader (`App`, `AdminDocsVaultView`, `JiraExtendedViews`, `JiraSoftwareHub`, `JiraWebhookSimulator`, `RoadmapView`, `projectExport`) with runtime `Array.isArray()` shape guards |
| **XSS & Safe Rendering** | Zero `dangerouslySetInnerHTML` / `innerHTML` / `eval`; Markdown vault renders strictly via pure React JSX |
| **URL & Image Sanitization** | `sanitizeExternalUrl()` (plus `encodeURIComponent()` on GitHub repo path segments in `TemplateStudio` & `SubmissionAuditView`) and `sanitizeImageUrl()` block `javascript:` and unsafe SVG data URIs |
| **Upload Validation** | `validateImageUpload()` restricts Admin avatar uploads to raster PNG/JPG/WebP/GIF images (max 5 MB) |
| **Formula-Safe CSV Export & Import** | `neutralizeCsvCell()` blocks formula injection across all exports (including `IssuesNavigatorView` & `projectExport`); `parseStoriesCsvImport()` strips formula guards, caps files at 2 MB / 200 rows, whitelists statuses/types/priorities, and logs audit events |
| **Safe Filenames & Backups** | `sanitizeFilename()` cleans download names (including `AdminDocsVaultView` & `IssuesNavigatorView`); JSON restore enforces a 5 MB cap and structural schema validation |
| **Sandboxed Print Preview** | `printFullProjectReport()` renders HTML inside a sandboxed `<iframe>` (`allow-same-origin allow-modals`) with full entity escaping |
| **Runtime Error Boundary** | Root `ErrorBoundary` (`src/components/ErrorBoundary.tsx`) catches unexpected rendering errors with recovery controls and hides raw stack traces |
| **Webhook URL Validation** | `JiraWebhookSimulator.tsx` validates HTTPS target formats and simulates `X-Hub-Signature-256` payloads locally |
| **Admin Session Timeout** | 30-minute sliding idle-timeout helpers (`isAdminSessionActive`, `unlockAdminSession`, `lockAdminSession`) |
| **Tamper-Evident Audit Log** | Client-side hash-chained log (`appendAuditEvent`, `verifyAuditChain`, `resetAuditLog`) records exports, PDF downloads, backup validations, and admin actions |
| **Dependency Health** | `bun audit` verified **0 vulnerabilities** across 285 installed packages |

## DPDP Act 2023 & International Security Frameworks

Managed interactively inside **Quality & Submission → Privacy & Acts** (`src/components/PrivacyComplianceView.tsx`):

- **India — DPDP Act 2023** (Digital Personal Data Protection Act: notice, consent, data principal rights, breach intimation, grievance redressal)
- **EU — GDPR** & **UK GDPR** (lawful basis, Articles 15–22 rights, 72-hour breach reporting)
- **US (California) — CCPA / CPRA** (right to know, delete, correct, opt-out)
- **ISO/IEC 27001:2022 & ISO/IEC 27701** (ISMS & PIMS controls)
- **SOC 2 Type II** (Security, Availability, Processing Integrity, Confidentiality, Privacy)
- **NIST Cybersecurity Framework (CSF) 2.0** (Govern, Identify, Protect, Detect, Respond, Recover)
- **HIPAA** (administrative, physical, technical safeguards awareness)
- **APAC / Americas — PDPA (Singapore), PIPEDA (Canada), LGPD (Brazil)**
- **PCI DSS v4.0** (payment card data governance checklist)

### Built-In Privacy Operations
- **DSAR & Grievance Register** (log, track, and resolve Data Subject Access Requests)
- **Personal Data Breach Tracker** (severity, containment, notification status)
- **Live Browser Storage Inventory** (transparent audit of all local keys & byte sizes)
- **JSON Data Portability Export** (download a full snapshot of browser-stored data)
- **Two-Step Erasure Reset** (right-to-erasure wipe with explicit confirmation)

## Current Persistence & Access Notice

Because **Firebase setup was declined** for this workspace, persistence and the admin gate run locally in the browser (`localStorage` / `sessionStorage`). This protects against accidental edits and supports offline/single-user workflows, but is **not** a substitute for server-verified authentication on a multi-user public deployment. To enforce server-side authentication later, integrate verified IdP auth (e.g., OIDC / Firebase Auth) and backend authorization rules.

## Contact

For access, privacy, or security inquiries, contact **Jamal Ahmed** at `jamal.ahmed2@gmail.com`.

---

@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).
