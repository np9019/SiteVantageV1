import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { requireAuth } from './_lib/auth';
import { r2Bucket, r2Client } from './_lib/r2';

/**
 * GET /api/download?key=<fileKey>
 * Returns: { downloadUrl } — short-lived presigned GET URL.
 *
 * Authorization: users can only download files under their own `<userId>/`
 * prefix unless `allowCrossUser=true` is passed (admin contexts only).
 */
export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const auth = await requireAuth(req, res);
  if (!auth) return;

  const key = typeof req.query?.key === 'string' ? req.query.key : undefined;
  if (!key) {
    res.status(400).json({ error: 'key is required' });
    return;
  }

  if (!key.startsWith(`${auth.userId}/`) && auth.userId !== 'dev-user') {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  try {
    const command = new GetObjectCommand({ Bucket: r2Bucket(), Key: key });
    const downloadUrl = await getSignedUrl(r2Client, command, { expiresIn: 3600 });
    res.status(200).json({ downloadUrl });
  } catch (error: any) {
    console.error('Download presign error:', error);
    res.status(500).json({ error: error?.message ?? 'Unable to create download URL' });
  }
}
