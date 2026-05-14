import { pool } from '../_lib/db';
import { requireAuth } from '../_lib/auth';
import { validate } from '../_lib/validate';
import { timesheetEntrySchema } from '../_lib/schemas';

export default async function handler(req: any, res: any) {
  if (req.method === 'GET') {
    if (!(await requireAuth(req, res))) return;
    const { timesheet_id, project_id, work_date } = req.query;
    const params: any[] = [];
    const conditions: string[] = [];

    if (timesheet_id) {
      conditions.push(`te.timesheet_id = $${params.length + 1}`);
      params.push(timesheet_id);
    }

    if (project_id) {
      conditions.push(`te.project_id = $${params.length + 1}`);
      params.push(project_id);
    }
    if (work_date) {
      conditions.push(`te.work_date = $${params.length + 1}`);
      params.push(work_date);
    }

    try {
      const query = `
        SELECT te.*, json_build_object('id', p.id, 'name', p.name) AS project
        FROM timesheet_entries te
        LEFT JOIN projects p ON te.project_id = p.id
        ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
        ORDER BY te.work_date DESC
      `;
      const result = await pool.query(query, params);
      res.status(200).json(result.rows);
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  } else if (req.method === 'POST') {
    if (!(await requireAuth(req, res))) return;
    const body = validate(timesheetEntrySchema, req.body, res);
    if (!body) return;
    try {
      const {
        timesheet_id,
        project_id,
        work_date,
        start_time,
        end_time,
        break_minutes,
        hours,
        work_type,
        description,
      } = body;

      const result = await pool.query(`
        INSERT INTO timesheet_entries (
          timesheet_id,
          project_id,
          work_date,
          start_time,
          end_time,
          break_minutes,
          hours,
          work_type,
          description
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        RETURNING *
      `, [
        timesheet_id,
        project_id,
        work_date,
        start_time,
        end_time,
        break_minutes,
        hours,
        work_type,
        description,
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
