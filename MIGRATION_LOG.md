# Migration Log: Supabase → Clerk + Neon + R2

## Date: May 11, 2026

### Completed Tasks

#### Authentication Migration (Clerk)

- ✅ Installed `@clerk/clerk-react`
- ✅ Created new Clerk-based auth provider in `src/lib/auth.tsx`
- ✅ Wrapped app with ClerkProvider in `src/App.tsx`
- ✅ Updated `ProtectedRoute` and `AdminRoute` to use Clerk auth state (`isSignedIn` instead of `user`)
- ✅ Updated login page reference to use Clerk (marked in code)
- ✅ Employee role mapping implemented via API call to Neon

#### API Layer Implementation (Neon PostgreSQL)

- ✅ Created `/api` directory structure for Vercel serverless functions
- ✅ Set up database connection using `pg` module with `DATABASE_URL`

##### API Endpoints Created

- ✅ **Employees**
  - `GET /api/employees/[userId]` - Fetch employee by user ID
  - `GET /api/employees` - Fetch all employees

- ✅ **Projects**
  - `GET /api/projects` - Fetch all projects
  - `POST /api/projects` - Create project
  - `PUT /api/projects/[id]` - Update project (client info)

- ✅ **Timesheet entries**
  - `GET /api/timesheet-entries` - Fetch all timesheet entries
  - `GET /api/timesheet-entries?project_id=` - Fetch entries for project cost calculation

- ✅ **Daily expenses**
  - `GET /api/daily-expenses` - Fetch all daily expenses
  - `GET /api/daily-expenses?project_id=` - Fetch expenses for project cost calculation

- ✅ **Assets**
  - `GET /api/assets` - Fetch all assets with joins
  - `POST /api/assets` - Create new asset
  - `PUT /api/assets/[id]` - Update asset

- ✅ **Timesheets**
  - `GET /api/timesheets` - Fetch all timesheets
  - `POST /api/timesheets` - Create timesheet
  - `PUT /api/timesheets/[id]` - Update timesheet

- ✅ **Daily Reports**
  - `GET /api/daily-reports` - Fetch all reports
  - `POST /api/daily-reports` - Create report
  - `PUT /api/daily-reports/[id]` - Update report
  - `DELETE /api/daily-reports/[id]` - Delete report

- ✅ **Machine Checklists**
  - `GET /api/machine-checklists` - Fetch all checklists
  - `POST /api/machine-checklists` - Create checklist
  - `PUT /api/machine-checklists/[id]` - Update checklist
  - `DELETE /api/machine-checklists/[id]` - Delete checklist

- ✅ **Stats**
  - `GET /api/stats` - Fetch dashboard metrics (counts + recent projects)

#### Frontend Migration to APIs

- ✅ **Clients.tsx** - Migrated to API calls, removed Supabase imports
- ✅ **Assets.tsx** - Migrated to API calls, removed Supabase imports
- ✅ **Dashboard.tsx** - Migrated to `/api/stats` and `/api/timesheets`, removed Supabase imports

#### Environment Configuration

- ✅ Created `.env` with Clerk, Neon, and R2 placeholders
- ✅ Created `.env.example` with all required environment variables

### Remaining Tasks

#### Frontend Migration

- [ ] Migrate remaining pages to use API endpoints:
  - [ ] Employees.tsx
  - [x] Projects.tsx
  - [ ] Timesheets.tsx
  - [ ] MyTimesheet.tsx
  - [ ] DailyReports.tsx
  - [ ] MachineChecklists.tsx
  - [ ] EmployeeDashboard.tsx
  - [ ] Export.tsx

#### Database Migration

- [ ] Translate Supabase-specific SQL to pure PostgreSQL in schema
- [ ] Deploy Neon PostgreSQL database
- [ ] Run migrations on Neon
- [ ] Seed initial data

#### Cloudflare R2 Integration

- [ ] Scaffold file upload endpoint `/api/upload`
- [ ] Scaffold file download endpoint `/api/download`
- [ ] Integrate R2 client in API routes
- [ ] Migrate file storage logic to R2 (if applicable)

#### Security & Validation

- [ ] Add JWT/Clerk token verification to API routes
- [ ] Add input validation and error handling
- [ ] Add proper TypeScript types for API responses

#### Testing & Deployment

- [ ] Test authentication flow
- [ ] Test all API CRUD operations
- [ ] Deploy to Vercel
- [ ] Configure environment variables in Vercel
- [ ] End-to-end testing in production

#### Cleanup

- [ ] Remove `@supabase/supabase-js` from package.json
- [ ] Remove unused Supabase files/code
- [ ] Update README with new setup instructions
- [ ] Update deployment guide for Vercel + Neon + Clerk + R2

### Notes

- Material UI (MUI) preserved as requested
- Using raw `pg` module for database connection (consider adding Prisma/Drizzle ORM in future for type safety)
- Clerk auth temporarily still fetches employees from Neon; can be extended to use Clerk metadata for roles
