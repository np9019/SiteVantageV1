import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';
import { requireAuth } from './_lib/auth';
import { r2Bucket, r2Client } from './_lib/r2';

/**
 * POST /api/upload
 * Body: { fileName: string, contentType?: string }
 * Returns: { uploadUrl, fileKey } — client uploads file directly to R2 via PUT.
 */
export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const auth = await requireAuth(req, res);
  if (!auth) return;

  const { fileName, contentType } = (req.body ?? {}) as { fileName?: string; contentType?: string };
  if (!fileName) {
    res.status(400).json({ error: 'fileName is required' });
    return;
  }

  try {
    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const fileKey = `${auth.userId}/${randomUUID()}-${safeName}`;
    const command = new PutObjectCommand({
      Bucket: r2Bucket(),
      Key: fileKey,
      ContentType: contentType ?? 'application/octet-stream',
    });
    const uploadUrl = await getSignedUrl(r2Client, command, { expiresIn: 3600 });
    res.status(200).json({ uploadUrl, fileKey });
  } catch (error: any) {
    console.error('Upload presign error:', error);
    res.status(500).json({ error: error?.message ?? 'Unable to create upload URL' });
  }
}
