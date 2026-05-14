import { S3Client } from '@aws-sdk/client-s3';

declare global {
  // eslint-disable-next-line no-var
  var __r2Client: S3Client | undefined;
}

function buildClient(): S3Client {
  const endpoint = process.env.R2_ENDPOINT;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    throw new Error('R2 storage is not configured. Set R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY.');
  }

  return new S3Client({
    region: 'auto',
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
  });
}

export const r2Client: S3Client = globalThis.__r2Client ?? buildClient();
if (process.env.NODE_ENV !== 'production') {
  globalThis.__r2Client = r2Client;
}

export function r2Bucket(): string {
  const bucket = process.env.R2_BUCKET;
  if (!bucket) {
    throw new Error('R2_BUCKET is not configured');
  }
  return bucket;
}
