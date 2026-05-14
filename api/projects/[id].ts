import { pool } from '../_lib/db';
import { requireAuth, requireRole } from '../_lib/auth';
import { validate } from '../_lib/validate';
import { projectSchema } from '../_lib/schemas';

export default async function handler(req: any, res: any) {
  const { id } = req.query;

  if (req.method === 'GET') {
    if (!(await requireAuth(req, res))) return;
    try {
      const result = await pool.query('SELECT * FROM projects WHERE id = $1', [id]);
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Project not found' });
      }
      res.status(200).json(result.rows[0]);
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  } else if (req.method === 'PUT') {
    if (!(await requireRole(req, res, ['admin', 'manager']))) return;
    const body = validate(projectSchema, req.body, res);
    if (!body) return;
    try {
      await pool.query(
        `UPDATE projects SET
           name = $1,
           description = $2,
           client_name = $3,
           client_email = $4,
           client_phone = $5,
           address = $6,
           city = $7,
           state = $8,
           postcode = $9,
           cost_code = $10,
           status = $11,
           budget = $12,
           contract_value = $13,
           start_date = $14,
           end_date = $15,
           manager_id = $16,
           updated_at = now()
         WHERE id = $17`,
        [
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
          id,
        ]
      );
      res.status(200).json({ success: true });
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  } else if (req.method === 'DELETE') {
    if (!(await requireRole(req, res, ['admin', 'manager']))) return;
    try {
      await pool.query('DELETE FROM projects WHERE id = $1', [id]);
      res.status(200).json({ success: true });
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}
