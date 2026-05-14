import { pool } from '../_lib/db';
import { requireAuth } from '../_lib/auth';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!(await requireAuth(req, res))) return;

  try {
    const today = new Date().toISOString().split('T')[0];
    
    const [empCount, projCount, tsCount, drCount] = await Promise.all([
      pool.query('SELECT COUNT(*) as count FROM employees WHERE is_active = true'),
      pool.query('SELECT COUNT(*) as count FROM projects WHERE status = $1', ['active']),
      pool.query('SELECT COUNT(*) as count FROM timesheets WHERE status = $1', ['submitted']),
      pool.query('SELECT COUNT(*) as count FROM daily_reports WHERE report_date = $1', [today]),
    ]);

    const recentProjects = await pool.query(
      'SELECT * FROM projects ORDER BY created_at DESC LIMIT 5'
    );

    res.status(200).json({
      activeEmployees: parseInt(empCount.rows[0].count),
      activeProjects: parseInt(projCount.rows[0].count),
      submittedTimesheets: parseInt(tsCount.rows[0].count),
      todayReports: parseInt(drCount.rows[0].count),
      recentProjects: recentProjects.rows,
    });
  } catch (error) {
    console.error('Database error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}