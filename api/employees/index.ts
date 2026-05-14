import { pool } from '../_lib/db';
import { requireAuth, requireRole } from '../_lib/auth';
import { validate } from '../_lib/validate';
import { employeeSchema } from '../_lib/schemas';

export default async function handler(req: any, res: any) {
  try {
    if (req.method === 'GET') {
      if (!(await requireAuth(req, res))) return;
      const { is_active } = req.query;
      const sql =
        is_active === 'true'
          ? 'SELECT * FROM employees WHERE is_active = true ORDER BY first_name, last_name'
          : 'SELECT * FROM employees ORDER BY first_name, last_name';
      const result = await pool.query(sql);
      res.status(200).json(result.rows);
      return;
    }

    if (req.method === 'POST') {
      if (!(await requireRole(req, res, ['admin', 'manager']))) return;
      const body = validate(employeeSchema, req.body, res);
      if (!body) return;
      const result = await pool.query(
        `INSERT INTO employees (
            user_id, first_name, last_name, email, phone, role, position,
            hourly_rate, employment_type, start_date, is_active,
            emergency_contact_name, emergency_contact_phone
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
          RETURNING *`,
        [
          body.user_id ?? null,
          body.first_name,
          body.last_name,
          body.email,
          body.phone,
          body.role,
          body.position,
          body.hourly_rate,
          body.employment_type,
          body.start_date,
          body.is_active,
          body.emergency_contact_name,
          body.emergency_contact_phone,
        ],
      );
      res.status(201).json(result.rows[0]);
      return;
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (error: any) {
    console.error('Employees API error:', error);
    res.status(500).json({ error: error?.message ?? 'Internal server error' });
  }
}
