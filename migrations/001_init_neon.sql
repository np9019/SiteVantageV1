-- =============================================================================
-- BuildTrack — Neon PostgreSQL schema
-- =============================================================================
-- Consolidated from supabase/migrations/*.sql but adapted for Neon:
--   * No auth.users FK (Clerk owns identity; employees.user_id is now text)
--   * No RLS policies (auth happens in the Vercel API layer)
--   * Roles include 'supervisor'
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------------------------------------------------------------------------
-- employees
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS employees (
    id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                  text,                          -- Clerk user id (string)
    first_name               text NOT NULL DEFAULT '',
    last_name                text NOT NULL DEFAULT '',
    email                    text UNIQUE NOT NULL DEFAULT '',
    phone                    text NOT NULL DEFAULT '',
    role                     text NOT NULL DEFAULT 'employee'
                              CHECK (role IN ('admin', 'manager', 'supervisor', 'employee')),
    position                 text NOT NULL DEFAULT '',
    hourly_rate              numeric(10,2) NOT NULL DEFAULT 0,
    employment_type          text NOT NULL DEFAULT 'full_time'
                              CHECK (employment_type IN ('full_time', 'part_time', 'contractor')),
    start_date               date,
    is_active                boolean NOT NULL DEFAULT true,
    emergency_contact_name   text NOT NULL DEFAULT '',
    emergency_contact_phone  text NOT NULL DEFAULT '',
    created_at               timestamptz NOT NULL DEFAULT now(),
    updated_at               timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_employees_user_id ON employees(user_id);
CREATE INDEX IF NOT EXISTS idx_employees_role    ON employees(role);

-- ---------------------------------------------------------------------------
-- projects
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS projects (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name            text NOT NULL DEFAULT '',
    description     text NOT NULL DEFAULT '',
    client_name     text NOT NULL DEFAULT '',
    client_email    text NOT NULL DEFAULT '',
    client_phone    text NOT NULL DEFAULT '',
    address         text NOT NULL DEFAULT '',
    city            text NOT NULL DEFAULT '',
    state           text NOT NULL DEFAULT '',
    postcode        text NOT NULL DEFAULT '',
    cost_code       text NOT NULL DEFAULT '',
    status          text NOT NULL DEFAULT 'planning'
                     CHECK (status IN ('planning', 'active', 'on_hold', 'completed')),
    budget          numeric(12,2) NOT NULL DEFAULT 0,
    contract_value  numeric(12,2) NOT NULL DEFAULT 0,
    start_date      date,
    end_date        date,
    manager_id      uuid REFERENCES employees(id) ON DELETE SET NULL,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);

-- ---------------------------------------------------------------------------
-- timesheets
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS timesheets (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id       uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    week_start_date   date NOT NULL,
    status            text NOT NULL DEFAULT 'draft'
                       CHECK (status IN ('draft', 'submitted', 'approved', 'rejected')),
    total_hours       numeric(6,2) NOT NULL DEFAULT 0,
    approved_by       uuid REFERENCES employees(id) ON DELETE SET NULL,
    approved_at       timestamptz,
    rejection_reason  text NOT NULL DEFAULT '',
    notes             text NOT NULL DEFAULT '',
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now(),
    UNIQUE (employee_id, week_start_date)
);
CREATE INDEX IF NOT EXISTS idx_timesheets_employee_id  ON timesheets(employee_id);
CREATE INDEX IF NOT EXISTS idx_timesheets_status       ON timesheets(status);
CREATE INDEX IF NOT EXISTS idx_timesheets_week_start   ON timesheets(week_start_date);

-- ---------------------------------------------------------------------------
-- timesheet_entries
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS timesheet_entries (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    timesheet_id    uuid NOT NULL REFERENCES timesheets(id) ON DELETE CASCADE,
    project_id      uuid REFERENCES projects(id) ON DELETE SET NULL,
    work_date       date NOT NULL,
    start_time      time,
    end_time        time,
    break_minutes   integer NOT NULL DEFAULT 0,
    hours           numeric(5,2) NOT NULL DEFAULT 0,
    work_type       text NOT NULL DEFAULT 'ordinary'
                     CHECK (work_type IN ('ordinary', 'overtime', 'double_time', 'public_holiday')),
    description     text NOT NULL DEFAULT '',
    created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_timesheet_entries_timesheet_id ON timesheet_entries(timesheet_id);
CREATE INDEX IF NOT EXISTS idx_timesheet_entries_work_date    ON timesheet_entries(work_date);

-- ---------------------------------------------------------------------------
-- daily_reports
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS daily_reports (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id        uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    reported_by       uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    report_date       date NOT NULL,
    weather           text NOT NULL DEFAULT '',
    temperature       text NOT NULL DEFAULT '',
    workers_on_site   integer NOT NULL DEFAULT 0,
    progress_notes    text NOT NULL DEFAULT '',
    issues            text NOT NULL DEFAULT '',
    materials_used    text NOT NULL DEFAULT '',
    equipment_used    text NOT NULL DEFAULT '',
    visitors          text NOT NULL DEFAULT '',
    safety_incidents  text NOT NULL DEFAULT '',
    is_complete       boolean NOT NULL DEFAULT false,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_daily_reports_project_id ON daily_reports(project_id);
CREATE INDEX IF NOT EXISTS idx_daily_reports_report_date ON daily_reports(report_date);

-- ---------------------------------------------------------------------------
-- daily_expenses
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS daily_expenses (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    daily_report_id   uuid REFERENCES daily_reports(id) ON DELETE SET NULL,
    project_id        uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    recorded_by       uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    expense_date      date NOT NULL,
    category          text NOT NULL DEFAULT 'other'
                       CHECK (category IN ('materials', 'fuel', 'hire', 'subcontractor', 'other')),
    description       text NOT NULL DEFAULT '',
    amount            numeric(12,2) NOT NULL DEFAULT 0,
    receipt_number    text NOT NULL DEFAULT '',
    receipt_key       text,                          -- R2 object key for the receipt photo
    supplier          text NOT NULL DEFAULT '',
    is_billable       boolean NOT NULL DEFAULT true,
    created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_daily_expenses_project_id      ON daily_expenses(project_id);
CREATE INDEX IF NOT EXISTS idx_daily_expenses_expense_date    ON daily_expenses(expense_date);
CREATE INDEX IF NOT EXISTS idx_daily_expenses_daily_report_id ON daily_expenses(daily_report_id);

-- ---------------------------------------------------------------------------
-- assets
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS assets (
    id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name                   text NOT NULL DEFAULT '',
    asset_type             text NOT NULL DEFAULT 'equipment'
                            CHECK (asset_type IN ('plant', 'vehicle', 'equipment', 'tool')),
    serial_number          text NOT NULL DEFAULT '',
    registration           text NOT NULL DEFAULT '',
    purchase_date          date,
    purchase_price         numeric(12,2) NOT NULL DEFAULT 0,
    current_value          numeric(12,2) NOT NULL DEFAULT 0,
    condition              text NOT NULL DEFAULT 'good'
                            CHECK (condition IN ('new', 'good', 'fair', 'poor', 'decommissioned')),
    status                 text NOT NULL DEFAULT 'available'
                            CHECK (status IN ('available', 'in_use', 'maintenance', 'retired')),
    assigned_project_id    uuid REFERENCES projects(id) ON DELETE SET NULL,
    assigned_employee_id   uuid REFERENCES employees(id) ON DELETE SET NULL,
    location               text NOT NULL DEFAULT '',
    last_service_date      date,
    next_service_date      date,
    notes                  text NOT NULL DEFAULT '',
    created_at             timestamptz NOT NULL DEFAULT now(),
    updated_at             timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_assets_asset_type        ON assets(asset_type);
CREATE INDEX IF NOT EXISTS idx_assets_status            ON assets(status);
CREATE INDEX IF NOT EXISTS idx_assets_assigned_project  ON assets(assigned_project_id);
CREATE INDEX IF NOT EXISTS idx_assets_assigned_employee ON assets(assigned_employee_id);
CREATE INDEX IF NOT EXISTS idx_assets_next_service      ON assets(next_service_date);

-- ---------------------------------------------------------------------------
-- machine_checklists
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS machine_checklists (
    id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id            uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    inspected_by          uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    inspection_date       date NOT NULL,
    machine_name          text NOT NULL DEFAULT '',
    machine_id_number     text NOT NULL DEFAULT '',
    registration_number   text NOT NULL DEFAULT '',
    asset_id              uuid REFERENCES assets(id) ON DELETE SET NULL,
    category              text,
    hours_reading         numeric(10,1) NOT NULL DEFAULT 0,
    status                text NOT NULL DEFAULT 'draft'
                           CHECK (status IN ('draft', 'submitted', 'flagged')),
    items                 jsonb NOT NULL DEFAULT '[]'::jsonb,
    notes                 text NOT NULL DEFAULT '',
    before_photo_key      text,                          -- R2 object key for before-use inspection photo
    created_at            timestamptz NOT NULL DEFAULT now(),
    updated_at            timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_machine_checklists_project_id       ON machine_checklists(project_id);
CREATE INDEX IF NOT EXISTS idx_machine_checklists_inspection_date  ON machine_checklists(inspection_date);
