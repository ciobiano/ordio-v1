'use client';

/**
 * The signed-in person's most recent Sessions, newest first.
 *
 * Both idle capture screens branch on this: someone with nothing saved is
 * greeted as a first-timer, someone with a take gets a way back to it. That
 * branch must wait for the answer — rendering "first time" copy while the
 * query is still in flight would flash the wrong screen at every returning
 * visitor — so `known` is false until auth and the first page have both
 * resolved, and callers render neither branch until it is true.
 */

import { useConvexAuth, usePaginatedQuery } from 'convex/react';
import { api } from '@Ordio/convex';

export function useRecentSessions(count: number) {
  const { isAuthenticated, isLoading: authLoading } = useConvexAuth();
  const { results, status } = usePaginatedQuery(
    api.sessions.listMySessionsPaginated,
    isAuthenticated ? {} : 'skip',
    { initialNumItems: count }
  );

  const known = !authLoading && isAuthenticated && status !== 'LoadingFirstPage';

  return {
    sessions: results,
    known,
    /** True only once known: there is at least one saved Session. */
    returning: known && results.length > 0,
    /** Every Session has been loaded, so `sessions.length` is the real total. */
    complete: status === 'Exhausted',
  };
}
