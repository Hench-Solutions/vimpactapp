import { useCallback } from "react";

import { fetchDashboard, fetchOutstanding } from "../../lib/api";
import { useResource } from "../../lib/useResource";

/** The gate pass and user figures of some days. */
export function useCounts({ from, to }) {
  const fetcher = useCallback(() => fetchDashboard({ from, to }), [from, to]);
  return useResource(`dashboard:${from}:${to}`, fetcher, {
    keepPrevious: true,
  });
}

/** The invoice figures of some days; its two users share one request. */
export function useOutstanding({ from, to }) {
  const fetcher = useCallback(() => fetchOutstanding({ from, to }), [from, to]);
  return useResource(`dashboard/outstanding:${from}:${to}`, fetcher, {
    keepPrevious: true,
  });
}
