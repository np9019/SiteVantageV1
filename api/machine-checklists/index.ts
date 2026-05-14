import { pool } from '../_lib/db';
import { requireAuth } from '../_lib/auth';
import { validate } from '../_lib/validate';
import { machineChecklistSchema } from '../_lib/schemas';

export default async function handler(req: any, res: any) {
  if (req.method === 'GET') {
    if (!(await requireAuth(req, res))) return;
    try {
      const { inspected_by, project_id, status, limit } = req.query;
      const params: any[] = [];
      const conditions: string[] = [];

      if (inspected_by) {
        conditions.push(`mc.inspected_by = $${params.length + 1}`);
        params.push(inspected_by);
      }

      if (project_id) {
        conditions.push(`mc.project_id = $${params.length + 1}`);
        params.push(project_id);
      }

      if (status) {
        conditions.push(`mc.status = $${params.length + 1}`);
        params.push(status);
      }

      let query = `
        SELECT mc.*,
          json_build_object('id', p.id, 'name', p.name) AS project,
          json_build_object('id', e.id, 'first_name', e.first_name, 'last_name', e.last_name) AS inspector
        FROM machine_checklists mc
        LEFT JOIN employees e ON mc.inspected_by = e.id
        LEFT JOIN projects p ON mc.project_id = p.id
        ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
        ORDER BY mc.inspection_date DESC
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
    const body = validate(machineChecklistSchema, req.body, res);
    if (!body) return;
    try {
      const {
        project_id,
        inspected_by,
        inspection_date,
        machine_name,
        machine_id_number,
        registration_number,
        asset_id,
        category,
        hours_reading,
        status,
        items,
        notes,
        before_photo_key,
      } = body;

      const result = await pool.query(
        `INSERT INTO machine_checklists (
            project_id,
            inspected_by,
            inspection_date,
            machine_name,
            machine_id_number,
            registration_number,
            asset_id,
            category,
            hours_reading,
            status,
            items,
            notes,
            before_photo_key
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
        [
          project_id,
          inspected_by,
          inspection_date,
          machine_name,
          machine_id_number,
          registration_number,
          asset_id,
          category,
          hours_reading,
          status,
          JSON.stringify(items),
          notes,
          before_photo_key ?? null,
        ]
      );

      res.status(201).json(result.rows[0]);
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}
