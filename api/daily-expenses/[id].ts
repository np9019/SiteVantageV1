import { pool } from '../_lib/db';
import { requireAuth } from '../_lib/auth';

export default async function handler(req: any, res: any) {
  const { id } = req.query;

  if (req.method === 'DELETE') {
    if (!(await requireAuth(req, res))) return;
    try {
      await pool.query('DELETE FROM daily_expenses WHERE id = $1', [id]);
      res.status(200).json({ success: true });
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}
