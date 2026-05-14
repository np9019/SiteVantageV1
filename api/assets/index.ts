import { pool } from '../_lib/db';
import { requireAuth, requireRole } from '../_lib/auth';
import { validate } from '../_lib/validate';
import { assetSchema } from '../_lib/schemas';

const ASSET_COLUMNS = `
  a.*,
  CASE WHEN p.id IS NULL THEN NULL ELSE json_build_object('id', p.id, 'name', p.name) END AS project,
  CASE WHEN e.id IS NULL THEN NULL ELSE json_build_object('id', e.id, 'first_name', e.first_name, 'last_name', e.last_name) END AS employee
`;

export default async function handler(req: any, res: any) {
  try {
    if (req.method === 'GET') {
      if (!(await requireAuth(req, res))) return;
      const result = await pool.query(`
        SELECT ${ASSET_COLUMNS}
        FROM assets a
        LEFT JOIN projects p ON a.assigned_project_id = p.id
        LEFT JOIN employees e ON a.assigned_employee_id = e.id
        ORDER BY a.name
      `);
      res.status(200).json(result.rows);
      return;
    }

    if (req.method === 'POST') {
      if (!(await requireRole(req, res, ['admin', 'manager']))) return;
      const b = validate(assetSchema, req.body, res);
      if (!b) return;
      const result = await pool.query(
        `INSERT INTO assets (
            name, asset_type, serial_number, registration, purchase_date,
            purchase_price, current_value, condition, status,
            assigned_project_id, assigned_employee_id, location,
            last_service_date, next_service_date, notes
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
          RETURNING *`,
        [
          b.name,
          b.asset_type,
          b.serial_number,
          b.registration,
          b.purchase_date,
          b.purchase_price,
          b.current_value,
          b.condition,
          b.status,
          b.assigned_project_id,
          b.assigned_employee_id,
          b.location,
          b.last_service_date,
          b.next_service_date,
          b.notes,
        ],
      );
      res.status(201).json(result.rows[0]);
      return;
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (error: any) {
    console.error('Assets API error:', error);
    res.status(500).json({ error: error?.message ?? 'Internal server error' });
  }
}
