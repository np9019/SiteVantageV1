import { pool } from '../_lib/db';
import { requireAuth } from '../_lib/auth';
import { validate } from '../_lib/validate';
import { timesheetCreateSchema } from '../_lib/schemas';

export default async function handler(req: any, res: any) {
  if (req.method === 'GET') {
    if (!(await requireAuth(req, res))) return;
    try {
      const { employeeId, status, start_date, end_date, limit } = req.query;
      const params: any[] = [];
      const conditions: string[] = [];

      if (employeeId) {
        conditions.push(`t.employee_id = $${params.length + 1}`);
        params.push(employeeId);
      }

      if (status) {
        conditions.push(`t.status = $${params.length + 1}`);
        params.push(status);
      }

      if (start_date) {
        conditions.push(`t.week_start_date >= $${params.length + 1}`);
        params.push(start_date);
      }

      if (end_date) {
        conditions.push(`t.week_start_date <= $${params.length + 1}`);
        params.push(end_date);
      }

      let query = `
        SELECT t.*, json_build_object(
          'id', e.id,
          'first_name', e.first_name,
          'last_name', e.last_name,
          'position', e.position
        ) AS employee
        FROM timesheets t
        LEFT JOIN employees e ON t.employee_id = e.id
        ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
        ORDER BY t.week_start_date DESC
      `;

      const limitValue = parseInt(limit as string, 10);
      if (!Number.isNaN(limitValue) && limitValue > 0) {
        query += ` LIMIT ${Math.min(limitValue, 100)}`;
      }

      const result = await pool.query(query, params);
      res.status(200).json(result.rows);
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  } else if (req.method === 'POST') {
    if (!(await requireAuth(req, res))) return;
    const body = validate(timesheetCreateSchema, req.body, res);
    if (!body) return;
    try {
      const { employee_id, week_start_date, status, total_hours, notes } = body;
      const result = await pool.query(`
        INSERT INTO timesheets (employee_id, week_start_date, status, total_hours, notes)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
      `, [employee_id, week_start_date, status, total_hours, notes]);
      res.status(201).json(result.rows[0]);
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}
