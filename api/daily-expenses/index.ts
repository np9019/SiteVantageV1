import { pool } from '../_lib/db';
import { requireAuth } from '../_lib/auth';
import { validate } from '../_lib/validate';
import { dailyExpenseSchema } from '../_lib/schemas';

export default async function handler(req: any, res: any) {
  if (req.method === 'GET') {
    if (!(await requireAuth(req, res))) return;
    try {
      const { daily_report_id, project_id } = req.query;
      const params: any[] = [];
      let query = `
        SELECT de.*,
          json_build_object('id', p.id, 'name', p.name) AS project,
          json_build_object('id', e.id, 'first_name', e.first_name, 'last_name', e.last_name) AS recorder
        FROM daily_expenses de
        LEFT JOIN projects p ON de.project_id = p.id
        LEFT JOIN employees e ON de.recorded_by = e.id
      `;

      if (daily_report_id) {
        query += ' WHERE de.daily_report_id = $1';
        params.push(daily_report_id);
      } else if (project_id) {
        query += ' WHERE de.project_id = $1';
        params.push(project_id);
      }

      query += ' ORDER BY de.category, de.expense_date DESC';
      const result = await pool.query(query, params);
      res.status(200).json(result.rows);
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  } else if (req.method === 'POST') {
    if (!(await requireAuth(req, res))) return;
    const body = validate(dailyExpenseSchema, req.body, res);
    if (!body) return;
    try {
      const {
        daily_report_id,
        project_id,
        recorded_by,
        expense_date,
        category,
        description,
        amount,
        receipt_number,
        receipt_key,
        supplier,
        is_billable,
      } = body;

      const result = await pool.query(`
        INSERT INTO daily_expenses (
          daily_report_id,
          project_id,
          recorded_by,
          expense_date,
          category,
          description,
          amount,
          receipt_number,
          receipt_key,
          supplier,
          is_billable
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING *
      `, [
        daily_report_id,
        project_id,
        recorded_by,
        expense_date,
        category,
        description,
        amount,
        receipt_number,
        receipt_key ?? null,
        supplier,
        is_billable,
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
