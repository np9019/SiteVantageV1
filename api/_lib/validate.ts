import { ZodError, type ZodTypeAny, z } from 'zod';

type ResLike = { status: (code: number) => { json: (body: unknown) => void } };

/**
 * Validates a request body against a Zod schema. On failure writes a 400
 * response with field-level errors and returns null; callers should
 * `return` immediately in that case.
 */
export function validate<T extends ZodTypeAny>(
  schema: T,
  body: unknown,
  res: ResLike,
): z.infer<T> | null {
  const parsed = schema.safeParse(body ?? {});
  if (parsed.success) return parsed.data as z.infer<T>;

  const err = parsed.error as ZodError;
  const issues = err.issues.map((i) => ({
    path: i.path.join('.'),
    message: i.message,
  }));
  res.status(400).json({ error: 'Validation failed', issues });
  return null;
}
