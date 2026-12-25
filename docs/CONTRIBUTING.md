# Contributing Guide

This repository is owned and maintained by **Jamal Ahmed** (`jamal.ahmed2@gmail.com`).

## Development Guidelines

1. **TypeScript First:** Keep strict type safety across all components, hooks, and utilities.
2. **Styling:** Use Tailwind CSS v4 utility classes and centralized keyframes in `src/index.css`; avoid ad-hoc separate CSS files.
3. **Component Structure:** Keep views modular, focused, and responsive above the fold.
4. **Security by Default:**
   - Never hardcode API keys or secrets in client code or `.md` docs.
   - Always parse untrusted JSON with `safeJsonParse()` / `stripDangerousKeys()`.
   - Sanitize external URLs, avatar uploads (`validateImageUpload()`), CSV cells (`neutralizeCsvCell()`), and filenames (`sanitizeFilename()`).
   - Never use `dangerouslySetInnerHTML`, `innerHTML`, or `eval`.
   - Record sensitive actions/exports via `appendAuditEvent()`.
5. **Accessibility:** Honor `@media (prefers-reduced-motion: reduce)` for custom animations and maintain clear keyboard focus & ARIA labels.
6. **Documentation Sync:** Keep `README.md`, `docs/*.md`, and the in-app **Admin Docs (`.md`)** vault updated whenever features or data keys change.

## Local Workflow

```bash
npm install
npm run dev      # Starts dev server on http://localhost:3000
npm run lint     # Runs tsc --noEmit
npm run build    # Builds production bundle to dist/
```

## Pre-Commit Checklist

- [ ] `npm run lint` passes with zero errors
- [ ] `npm run build` succeeds cleanly
- [ ] No new security or XSS findings in source code
- [ ] All relevant `.md` files and `README.md` updated
- [ ] Owner header (`Jamal Ahmed` + profile photo) and copyright footer preserved

---

@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).
