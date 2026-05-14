import { pool } from '../_lib/db';
import { requireAuth, requireRole } from '../_lib/auth';
import { validate } from '../_lib/validate';
import { timesheetUpdateSchema } from '../_lib/schemas';

export default async function handler(req: any, res: any) {
  const { id } = req.query;

  if (req.method === 'GET') {
    if (!(await requireAuth(req, res))) return;
    try {
      const result = await pool.query(
        `SELECT t.*, json_build_object(
            'id', e.id,
            'first_name', e.first_name,
            'last_name', e.last_name,
            'position', e.position
          ) AS employee
         FROM timesheets t
         LEFT JOIN employees e ON t.employee_id = e.id
         WHERE t.id = $1`,
        [id]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Timesheet not found' });
      }
      res.status(200).json(result.rows[0]);
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  } else if (req.method === 'PUT') {
    // Approving/rejecting a timesheet is admin/manager only; other edits are
    // open to any authenticated user (employees editing their own drafts).
    const { status } = req.body ?? {};
    if (status === 'approved' || status === 'rejected') {
      if (!(await requireRole(req, res, ['admin', 'manager']))) return;
    } else {
      if (!(await requireAuth(req, res))) return;
    }
    const body = validate(timesheetUpdateSchema, req.body, res);
    if (!body) return;
    try {
      const updates: string[] = [];
      const params: any[] = [];

      if (body.status !== undefined) {
        updates.push(`status = $${params.length + 1}`);
        params.push(body.status);
      }
      if (body.total_hours !== undefined) {
        updates.push(`total_hours = $${params.length + 1}`);
        params.push(body.total_hours);
      }
      if (body.notes !== undefined) {
        updates.push(`notes = $${params.length + 1}`);
        params.push(body.notes);
      }
      if (body.approved_at !== undefined) {
        updates.push(`approved_at = $${params.length + 1}`);
        params.push(body.approved_at);
      }
      if (body.rejection_reason !== undefined) {
        updates.push(`rejection_reason = $${params.length + 1}`);
        params.push(body.rejection_reason);
      }

      params.push(id);
      const result = await pool.query(
        `UPDATE timesheets SET ${updates.join(', ')} WHERE id = $${params.length} RETURNING *`,
        params
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Timesheet not found' });
      }

      res.status(200).json(result.rows[0]);
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}