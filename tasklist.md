# Migration Task List: Supabase → Clerk + Neon + R2

All migration tasks complete. See `MIGRATION_LOG.md` for the full change log
and `README.md` for setup instructions.

## ✅ Frontend
- [x] Vite + React + TypeScript preserved
- [x] Material UI preserved (converted to MUI 5 Unstable_Grid2 API)
- [x] All Supabase code removed
- [x] Clerk integration via `@clerk/clerk-react` with working `setActive()`
- [x] All pages call `/api/*` endpoints via the `useAuthedFetch()` hook
- [x] Route-level code splitting via `React.lazy()` + manual vendor chunks
      (main bundle now ~20 kB; per-page chunks ~3-21 kB)

## ✅ API layer
- [x] Vercel serverless API routes under `/api/*.ts`
- [x] Shared `pg.Pool` (`api/_lib/db.ts`)
- [x] Clerk JWT verification (`api/_lib/auth.ts`)
- [x] Server-side role enforcement on every mutating route
- [x] **Zod input validation** on every POST/PUT handler (`api/_lib/schemas.ts`
      + `api/_lib/validate.ts`) — returns 400 with field-level errors
- [x] R2 upload/download via presigned URLs

## ✅ Database
- [x] Consolidated Neon schema (`migrations/001_init_neon.sql`)
- [x] `receipt_key` on `daily_expenses` (`migrations/002_add_receipt_key.sql`)
- [x] `before_photo_key` on `machine_checklists`
      (`migrations/003_add_machine_checklist_photo.sql`)

## ✅ Storage / R2 features
- [x] POST `/api/upload`  → presigned PUT URL (auth-gated)
- [x] GET  `/api/download` → presigned GET URL (auth-gated, user-scoped)
- [x] **Daily Expense receipts** — file picker + view button
- [x] **Machine-checklist pre-use photo** — single attached photo per
      inspection (insurance / incident records)

## ✅ Data migration
- [x] `scripts/migrate-from-supabase.ts` (`yarn migrate:data`)

## ✅ Configuration
- [x] `vercel.json` for SPA rewrites
- [x] `.env.example` with every required variable
- [x] Updated `README.md` with full setup + deploy instructions
- [x] Manual vendor chunks in `vite.config.ts` for long-lived caching

## ✅ User-side configuration (handled outside the codebase)
- [x] R2 bucket CORS — configured by user
- [x] Email verification — intentionally skipped (password sign-up only)

## ✅ Reports
- [x] PDF export of a single Daily Diary (`GET /api/daily-reports/:id/pdf`)
      — project header, weather/workers, all free-text sections, expenses
      table with totals, machine-checklist summary with faults flagged,
      and an appendix page with embedded receipt + pre-use photos.
      Frontend has a "Download PDF" button in both the row actions and the
      view dialog.

## 🔜 Optional follow-ups (not blocking)
- [ ] Upgrade MUI to v7 to use the stable `Grid2` import directly
- [ ] Optional: multi-image gallery for site photos on daily diaries
- [ ] Optional: `/api/clients/*` route if a dedicated Clients table is wanted
