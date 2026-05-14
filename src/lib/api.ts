import { useAuth } from '@clerk/clerk-react';
import { useCallback } from 'react';

/**
 * Hook that returns a `fetch`-compatible function which automatically attaches
 * the current Clerk session token as `Authorization: Bearer <token>`.
 *
 * Usage:
 *   const authedFetch = useAuthedFetch();
 *   const res = await authedFetch('/api/projects');
 *
 * Falls back to a regular fetch when the user is not signed in (the API will
 * 401 in that case, which is the desired behaviour).
 */
export function useAuthedFetch() {
  const { getToken, isSignedIn } = useAuth();

  return useCallback(
    async (input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
      const headers = new Headers(init.headers);
      if (isSignedIn) {
        try {
          const token = await getToken();
          if (token) headers.set('Authorization', `Bearer ${token}`);
        } catch (err) {
          console.warn('Failed to attach Clerk session token to request', err);
        }
      }
      return fetch(input, { ...init, headers });
    },
    [getToken, isSignedIn],
  );
}
