import { pool } from '../_lib/db';
import { requireAuth, requireRole } from '../_lib/auth';
import { validate } from '../_lib/validate';
import { dailyReportSchema } from '../_lib/schemas';

export default async function handler(req: any, res: any) {
  const { id } = req.query;

  if (req.method === 'PUT') {
    if (!(await requireAuth(req, res))) return;
    const body = validate(dailyReportSchema, req.body, res);
    if (!body) return;
    try {
      const {
        project_id,
        reported_by,
        report_date,
        weather,
        temperature,
        workers_on_site,
        progress_notes,
        issues,
        materials_used,
        equipment_used,
        visitors,
        safety_incidents,
        is_complete,
      } = body;
      await pool.query(
        `UPDATE daily_reports SET
          project_id = $1,
          reported_by = $2,
          report_date = $3,
          weather = $4,
          temperature = $5,
          workers_on_site = $6,
          progress_notes = $7,
          issues = $8,
          materials_used = $9,
          equipment_used = $10,
          visitors = $11,
          safety_incidents = $12,
          is_complete = $13
        WHERE id = $14`,
        [
          project_id,
          reported_by,
          report_date,
          weather,
          temperature,
          workers_on_site,
          progress_notes,
          issues,
          materials_used,
          equipment_used,
          visitors,
          safety_incidents,
          is_complete,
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
      await pool.query('DELETE FROM daily_reports WHERE id = $1', [id]);
      res.status(200).json({ success: true });
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}