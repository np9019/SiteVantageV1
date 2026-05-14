import { verifyToken } from '@clerk/backend';
import { pool } from './db';

export type EmployeeRole = 'admin' | 'manager' | 'supervisor' | 'employee';

export interface AuthContext {
  userId: string;
  sessionId?: string;
  /** Lazily populated by `requireRole()` after looking up the employees row. */
  employee?: { id: string; role: EmployeeRole };
}

type ReqLike = { headers: Record<string, string | string[] | undefined> };
type ResLike = { status: (code: number) => { json: (body: unknown) => void } };

const DEV_MODE = () => !process.env.CLERK_SECRET_KEY;

/**
 * Verifies a Clerk session token from the Authorization header.
 * Returns AuthContext on success, or null if missing/invalid.
 *
 * If CLERK_SECRET_KEY is not configured, returns null (auth disabled — only
 * use this mode for local development).
 */
export async function getAuth(req: ReqLike): Promise<AuthContext | null> {
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) return null;

  const header = req.headers['authorization'] ?? req.headers['Authorization'];
  const auth = Array.isArray(header) ? header[0] : header;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice('Bearer '.length).trim();
  if (!token) return null;

  try {
    const claims = await verifyToken(token, {
      secretKey,
      jwtKey: process.env.CLERK_JWT_KEY,
    });
    return { userId: claims.sub, sessionId: claims.sid };
  } catch (err) {
    console.error('Clerk token verification failed', err);
    return null;
  }
}

/**
 * Convenience helper for API routes: rejects the request with 401 unless a
 * valid Clerk session is found. When CLERK_SECRET_KEY is unset (dev mode),
 * it returns a synthetic auth context so routes are still callable.
 */
export async function requireAuth(req: ReqLike, res: ResLike): Promise<AuthContext | null> {
  if (DEV_MODE()) return { userId: 'dev-user' };
  const ctx = await getAuth(req);
  if (!ctx) {
    res.status(401).json({ error: 'Unauthorized' });
    return null;
  }
  return ctx;
}

/**
 * Verifies the caller is signed in AND has one of the allowed app roles.
 * - 401 if no valid session
 * - 403 if the employee row is missing or role mismatch
 *
 * In dev mode (no CLERK_SECRET_KEY) it returns a synthetic admin context so
 * local development against API routes still works.
 */
export async function requireRole(
  req: ReqLike,
  res: ResLike,
  allowed: EmployeeRole[],
): Promise<AuthContext | null> {
  if (DEV_MODE()) {
    return { userId: 'dev-user', employee: { id: 'dev-user', role: 'admin' } };
  }

  const ctx = await getAuth(req);
  if (!ctx) {
    res.status(401).json({ error: 'Unauthorized' });
    return null;
  }

  try {
    const result = await pool.query<{ id: string; role: EmployeeRole; is_active: boolean }>(
      'SELECT id, role, is_active FROM employees WHERE user_id = $1 LIMIT 1',
      [ctx.userId],
    );
    const row = result.rows[0];
    if (!row || !row.is_active) {
      res.status(403).json({ error: 'Forbidden: no active employee profile' });
      return null;
    }
    if (!allowed.includes(row.role)) {
      res.status(403).json({ error: `Forbidden: requires one of ${allowed.join(', ')}` });
      return null;
    }
    return { ...ctx, employee: { id: row.id, role: row.role } };
  } catch (err) {
    console.error('Role check failed', err);
    res.status(500).json({ error: 'Authorization check failed' });
    return null;
  }
}
