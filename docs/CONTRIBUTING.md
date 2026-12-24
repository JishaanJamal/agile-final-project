# Contributing Guide

This repository is owned and maintained by **Jamal Ahmed** (`jamal.ahmed2@gmail.com`).

## Development Guidelines

1. **TypeScript First:** Keep strict type safety across all components, hooks, and utilities.
2. **Styling:** Use Tailwind CSS v4 utility classes; avoid inline styles or separate ad-hoc CSS files.
3. **Component Structure:** Keep views modular, focused, and responsive above the fold.
4. **No AI Secrets in Client Code:** Keep credentials out of browser bundles and `.md` docs.
5. **Security Rules Sync:** Whenever changing Firestore document fields, update `firebase-blueprint.json` and `firestore.rules` together, then lint and redeploy rules.

## Local Workflow

```bash
npm install
npm run dev      # Starts dev server on http://localhost:3000
npm run lint     # Runs tsc --noEmit
npm run build    # Builds production bundle to dist/
```

## Pre-Commit Checklist

- [ ] `npm run lint` passes with zero errors
- [ ] `npm run build` succeeds
- [ ] Relevant `.md` documentation updated (Admin-only for managed Firestore docs)
- [ ] Owner header (`Jamal Ahmed`) and copyright footer preserved

---

@ All rights reserved to Jamal Ahmed (jamal.ahmed2@gmail.com).
