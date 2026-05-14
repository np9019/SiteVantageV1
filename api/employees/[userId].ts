import { pool } from '../_lib/db';
import { requireAuth, requireRole } from '../_lib/auth';
import { validate } from '../_lib/validate';
import { employeeUpdateSchema } from '../_lib/schemas';

export default async function handler(req: any, res: any) {
  const { userId } = req.query;
  if (!userId) {
    res.status(400).json({ error: 'userId is required' });
    return;
  }

  try {
    if (req.method === 'GET') {
      if (!(await requireAuth(req, res))) return;
      let result = await pool.query('SELECT * FROM employees WHERE user_id = $1 LIMIT 1', [userId]);
      if (result.rows.length === 0) {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(userId));
        if (isUuid) {
          result = await pool.query('SELECT * FROM employees WHERE id = $1 LIMIT 1', [userId]);
        }
      }
      res.status(200).json(result.rows[0] ?? null);
      return;
    }

    if (req.method === 'PUT') {
      if (!(await requireRole(req, res, ['admin', 'manager']))) return;
      const body = validate(employeeUpdateSchema, req.body, res);
      if (!body) return;
      const result = await pool.query(
        `UPDATE employees SET
            first_name = COALESCE($1, first_name),
            last_name = COALESCE($2, last_name),
            email = COALESCE($3, email),
            phone = COALESCE($4, phone),
            role = COALESCE($5, role),
            position = COALESCE($6, position),
            hourly_rate = COALESCE($7, hourly_rate),
            employment_type = COALESCE($8, employment_type),
            start_date = $9,
            is_active = COALESCE($10, is_active),
            emergency_contact_name = COALESCE($11, emergency_contact_name),
            emergency_contact_phone = COALESCE($12, emergency_contact_phone),
            updated_at = now()
          WHERE id::text = $13 OR user_id = $13
          RETURNING *`,
        [
          body.first_name ?? null,
          body.last_name ?? null,
          body.email ?? null,
          body.phone ?? null,
          body.role ?? null,
          body.position ?? null,
          body.hourly_rate ?? null,
          body.employment_type ?? null,
          body.start_date ?? null,
          body.is_active ?? null,
          body.emergency_contact_name ?? null,
          body.emergency_contact_phone ?? null,
          String(userId),
        ],
      );
      if (result.rows.length === 0) {
        res.status(404).json({ error: 'Employee not found' });
        return;
      }
      res.status(200).json(result.rows[0]);
      return;
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (error: any) {
    console.error('Employee detail API error:', error);
    res.status(500).json({ error: error?.message ?? 'Internal server error' });
  }
}
