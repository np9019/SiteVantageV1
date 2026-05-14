import { pool } from '../_lib/db';
import { requireAuth, requireRole } from '../_lib/auth';
import { validate } from '../_lib/validate';
import { machineChecklistSchema } from '../_lib/schemas';

export default async function handler(req: any, res: any) {
  const { id } = req.query;

  if (req.method === 'PUT') {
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
        `UPDATE machine_checklists SET
            project_id = $1,
            inspected_by = $2,
            inspection_date = $3,
            machine_name = $4,
            machine_id_number = $5,
            registration_number = $6,
            asset_id = $7,
            category = $8,
            hours_reading = $9,
            status = $10,
            items = $11,
            notes = $12,
            before_photo_key = $13,
            updated_at = now()
          WHERE id = $14
          RETURNING *`,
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
          id,
        ]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Machine checklist not found' });
      }

      res.status(200).json(result.rows[0]);
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  } else if (req.method === 'DELETE') {
    if (!(await requireRole(req, res, ['admin', 'manager']))) return;
    try {
      await pool.query('DELETE FROM machine_checklists WHERE id = $1', [id]);
      res.status(200).json({ success: true });
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}