import { pool } from '../_lib/db';
import { requireAuth } from '../_lib/auth';
import { validate } from '../_lib/validate';
import { timesheetEntryUpdateSchema } from '../_lib/schemas';

export default async function handler(req: any, res: any) {
  const { id } = req.query;

  if (req.method === 'PUT') {
    if (!(await requireAuth(req, res))) return;
    const body = validate(timesheetEntryUpdateSchema, req.body, res);
    if (!body) return;
    try {
      const {
        project_id,
        work_date,
        start_time,
        end_time,
        break_minutes,
        hours,
        work_type,
        description,
      } = body;

      const result = await pool.query(
        `UPDATE timesheet_entries SET
            project_id = COALESCE($1, project_id),
            work_date = COALESCE($2, work_date),
            start_time = $3,
            end_time = $4,
            break_minutes = COALESCE($5, break_minutes),
            hours = COALESCE($6, hours),
            work_type = COALESCE($7, work_type),
            description = COALESCE($8, description)
          WHERE id = $9
          RETURNING *`,
        [
          project_id ?? null,
          work_date ?? null,
          start_time ?? null,
          end_time ?? null,
          break_minutes ?? null,
          hours ?? null,
          work_type ?? null,
          description ?? null,
          id,
        ]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Timesheet entry not found' });
      }

      res.status(200).json(result.rows[0]);
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  } else if (req.method === 'DELETE') {
    if (!(await requireAuth(req, res))) return;
    try {
      const result = await pool.query('DELETE FROM timesheet_entries WHERE id = $1 RETURNING *', [id]);
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Timesheet entry not found' });
      }
      res.status(200).json({ success: true });
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}
