import { pool } from '../_lib/db';
import { requireRole } from '../_lib/auth';
import { validate } from '../_lib/validate';
import { assetSchema } from '../_lib/schemas';

export default async function handler(req: any, res: any) {
  const { id } = req.query;
  if (!id) {
    res.status(400).json({ error: 'id is required' });
    return;
  }

  try {
    if (req.method === 'PUT') {
      if (!(await requireRole(req, res, ['admin', 'manager']))) return;
      const b = validate(assetSchema, req.body, res);
      if (!b) return;
      const result = await pool.query(
        `UPDATE assets SET
            name = $1, asset_type = $2, serial_number = $3, registration = $4,
            purchase_date = $5, purchase_price = $6, current_value = $7,
            condition = $8, status = $9, assigned_project_id = $10,
            assigned_employee_id = $11, location = $12,
            last_service_date = $13, next_service_date = $14, notes = $15,
            updated_at = now()
          WHERE id = $16
          RETURNING *`,
        [
          b.name,
          b.asset_type,
          b.serial_number,
          b.registration,
          b.purchase_date,
          b.purchase_price,
          b.current_value,
          b.condition,
          b.status,
          b.assigned_project_id,
          b.assigned_employee_id,
          b.location,
          b.last_service_date,
          b.next_service_date,
          b.notes,
          id,
        ],
      );
      if (result.rows.length === 0) {
        res.status(404).json({ error: 'Asset not found' });
        return;
      }
      res.status(200).json(result.rows[0]);
      return;
    }

    if (req.method === 'DELETE') {
      if (!(await requireRole(req, res, ['admin', 'manager']))) return;
      await pool.query('DELETE FROM assets WHERE id = $1', [id]);
      res.status(200).json({ success: true });
      return;
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (error: any) {
    console.error('Asset detail API error:', error);
    res.status(500).json({ error: error?.message ?? 'Internal server error' });
  }
}
