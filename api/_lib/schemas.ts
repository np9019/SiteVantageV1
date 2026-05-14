import { z } from 'zod';

// Re-usable primitives ------------------------------------------------------
const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');
const optionalDate = z
  .union([dateString, z.literal(''), z.null()])
  .optional()
  .transform((v) => (v === '' ? null : v ?? null));
const optionalTime = z
  .union([z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Expected HH:MM'), z.literal(''), z.null()])
  .optional()
  .transform((v) => (v === '' ? null : v ?? null));
const uuid = z.string().uuid();
const optionalUuid = z
  .union([uuid, z.literal(''), z.null()])
  .optional()
  .transform((v) => (v === '' ? null : v ?? null));
const moneyAmount = z.coerce.number().nonnegative();
const hours = z.coerce.number().min(0).max(24);

// Employees -----------------------------------------------------------------
export const employeeSchema = z.object({
  user_id: z.string().optional().nullable(),
  first_name: z.string().min(1, 'First name is required'),
  last_name: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email'),
  phone: z.string().optional().default(''),
  role: z.enum(['admin', 'manager', 'supervisor', 'employee']).default('employee'),
  position: z.string().optional().default(''),
  hourly_rate: moneyAmount.default(0),
  employment_type: z.enum(['full_time', 'part_time', 'contractor']).default('full_time'),
  start_date: optionalDate,
  is_active: z.boolean().default(true),
  emergency_contact_name: z.string().optional().default(''),
  emergency_contact_phone: z.string().optional().default(''),
});

export const employeeUpdateSchema = employeeSchema.partial();

// Projects ------------------------------------------------------------------
export const projectSchema = z.object({
  name: z.string().min(1, 'Project name is required'),
  description: z.string().optional().default(''),
  client_name: z.string().optional().default(''),
  client_email: z.string().email('Invalid client email').or(z.literal('')).default(''),
  client_phone: z.string().optional().default(''),
  address: z.string().optional().default(''),
  city: z.string().optional().default(''),
  state: z.string().optional().default(''),
  postcode: z.string().optional().default(''),
  cost_code: z.string().optional().default(''),
  status: z.enum(['planning', 'active', 'on_hold', 'completed']).default('planning'),
  budget: moneyAmount.default(0),
  contract_value: moneyAmount.default(0),
  start_date: optionalDate,
  end_date: optionalDate,
  manager_id: optionalUuid,
});

// Assets --------------------------------------------------------------------
export const assetSchema = z.object({
  name: z.string().min(1, 'Asset name is required'),
  asset_type: z.enum(['plant', 'vehicle', 'equipment', 'tool']).default('equipment'),
  serial_number: z.string().optional().default(''),
  registration: z.string().optional().default(''),
  purchase_date: optionalDate,
  purchase_price: moneyAmount.default(0),
  current_value: moneyAmount.default(0),
  condition: z.enum(['new', 'good', 'fair', 'poor', 'decommissioned']).default('good'),
  status: z.enum(['available', 'in_use', 'maintenance', 'retired']).default('available'),
  assigned_project_id: optionalUuid,
  assigned_employee_id: optionalUuid,
  location: z.string().optional().default(''),
  last_service_date: optionalDate,
  next_service_date: optionalDate,
  notes: z.string().optional().default(''),
});

// Timesheets ----------------------------------------------------------------
export const timesheetCreateSchema = z.object({
  employee_id: uuid,
  week_start_date: dateString,
  status: z.enum(['draft', 'submitted', 'approved', 'rejected']).default('draft'),
  total_hours: moneyAmount.default(0),
  notes: z.string().optional().default(''),
});

export const timesheetUpdateSchema = z
  .object({
    status: z.enum(['draft', 'submitted', 'approved', 'rejected']).optional(),
    total_hours: moneyAmount.optional(),
    notes: z.string().optional(),
    approved_at: z.string().datetime({ offset: true }).nullable().optional(),
    rejection_reason: z.string().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'At least one field is required' });

// Timesheet entries ---------------------------------------------------------
export const timesheetEntrySchema = z.object({
  timesheet_id: uuid,
  project_id: optionalUuid,
  work_date: dateString,
  start_time: optionalTime,
  end_time: optionalTime,
  break_minutes: z.coerce.number().int().min(0).default(0),
  hours,
  work_type: z.enum(['ordinary', 'overtime', 'double_time', 'public_holiday']).default('ordinary'),
  description: z.string().optional().default(''),
});

export const timesheetEntryUpdateSchema = timesheetEntrySchema.partial().omit({ timesheet_id: true });

// Daily reports -------------------------------------------------------------
export const dailyReportSchema = z.object({
  project_id: uuid,
  reported_by: uuid,
  report_date: dateString,
  weather: z.string().optional().default(''),
  temperature: z.string().optional().default(''),
  workers_on_site: z.coerce.number().int().min(0).default(0),
  progress_notes: z.string().optional().default(''),
  issues: z.string().optional().default(''),
  materials_used: z.string().optional().default(''),
  equipment_used: z.string().optional().default(''),
  visitors: z.string().optional().default(''),
  safety_incidents: z.string().optional().default(''),
  is_complete: z.boolean().default(false),
});

// Daily expenses ------------------------------------------------------------
export const dailyExpenseSchema = z.object({
  daily_report_id: optionalUuid,
  project_id: uuid,
  recorded_by: uuid,
  expense_date: dateString,
  category: z.enum(['materials', 'fuel', 'hire', 'subcontractor', 'other']).default('other'),
  description: z.string().min(1, 'Description is required'),
  amount: z.coerce.number().min(0),
  receipt_number: z.string().optional().default(''),
  receipt_key: z.string().optional().nullable(),
  supplier: z.string().optional().default(''),
  is_billable: z.boolean().default(true),
});

// Machine checklists --------------------------------------------------------
export const machineChecklistSchema = z.object({
  project_id: uuid,
  inspected_by: uuid,
  inspection_date: dateString,
  machine_name: z.string().min(1, 'Machine name is required'),
  machine_id_number: z.string().optional().default(''),
  registration_number: z.string().optional().default(''),
  asset_id: optionalUuid,
  category: z.string().optional().nullable(),
  hours_reading: z.coerce.number().min(0).default(0),
  status: z.enum(['draft', 'submitted', 'flagged']).default('draft'),
  items: z.array(z.unknown()).default([]),
  notes: z.string().optional().default(''),
  before_photo_key: z.string().optional().nullable(),
});
