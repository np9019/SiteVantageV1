import { pool } from '../_lib/db';
import { requireAuth } from '../_lib/auth';
import { validate } from '../_lib/validate';
import { dailyReportSchema } from '../_lib/schemas';

export default async function handler(req: any, res: any) {
  if (req.method === 'GET') {
    if (!(await requireAuth(req, res))) return;
    try {
      const { project_id, start_date, end_date } = req.query;
      const params: any[] = [];
      const conditions: string[] = [];
      let query = `
        SELECT dr.*,
          json_build_object('id', p.id, 'name', p.name) AS project,
          json_build_object('id', e.id, 'first_name', e.first_name, 'last_name', e.last_name) AS reporter
        FROM daily_reports dr
        LEFT JOIN employees e ON dr.reported_by = e.id
        LEFT JOIN projects p ON dr.project_id = p.id
      `;

      if (project_id) {
        conditions.push(`dr.project_id = $${params.length + 1}`);
        params.push(project_id);
      }

      if (start_date) {
        conditions.push(`dr.report_date >= $${params.length + 1}`);
        params.push(start_date);
      }

      if (end_date) {
        conditions.push(`dr.report_date <= $${params.length + 1}`);
        params.push(end_date);
      }

      if (conditions.length) {
        query += ` WHERE ${conditions.join(' AND ')}`;
      }

      query += ' ORDER BY dr.report_date DESC';
      const result = await pool.query(query, params);
      res.status(200).json(result.rows);
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  } else if (req.method === 'POST') {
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

      const result = await pool.query(`
        INSERT INTO daily_reports (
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
          is_complete
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        RETURNING *
      `, [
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