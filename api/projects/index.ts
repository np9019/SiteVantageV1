import { pool } from '../_lib/db';
import { requireAuth, requireRole } from '../_lib/auth';
import { validate } from '../_lib/validate';
import { projectSchema } from '../_lib/schemas';

export default async function handler(req: any, res: any) {
  if (req.method === 'GET') {
    if (!(await requireAuth(req, res))) return;
    try {
      const { status } = req.query;
      const result = status
        ? await pool.query('SELECT * FROM projects WHERE status = $1 ORDER BY created_at DESC', [status])
        : await pool.query('SELECT * FROM projects ORDER BY created_at DESC');
      res.status(200).json(result.rows);
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  } else if (req.method === 'POST') {
    if (!(await requireRole(req, res, ['admin', 'manager']))) return;
    const body = validate(projectSchema, req.body, res);
    if (!body) return;
    try {
      const result = await pool.query(`
        INSERT INTO projects (
          name, description, client_name, client_email, client_phone,
          address, city, state, postcode, cost_code, status, budget,
          contract_value, start_date, end_date, manager_id
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
        RETURNING *
      `, [
        body.name,
        body.description,
        body.client_name,
        body.client_email,
        body.client_phone,
        body.address,
        body.city,
        body.state,
        body.postcode,
        body.cost_code,
        body.status,
        body.budget,
        body.contract_value,
        body.start_date,
        body.end_date,
        body.manager_id,
      ]);
      res.status(201).json(result.rows[0]);
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}
