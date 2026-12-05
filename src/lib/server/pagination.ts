export const POSTGREST_PAGE_SIZE = 1000;
const DEFAULT_MAX_ROWS = 50_000;

export interface PaginatedFetchResult<T> {
  data: T[];
  error: unknown;
  truncated: boolean;
}

/**
 * Fetches all rows across PostgREST 1,000-row page limits using `.range(from, to)`
 * until fewer than `pageSize` rows are returned or `maxRows` is reached.
 */
export async function fetchAllPages<T>(
  fetchPage: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: unknown }>,
  options?: { pageSize?: number; maxRows?: number },
): Promise<PaginatedFetchResult<T>> {
  const pageSize = Math.max(1, options?.pageSize ?? POSTGREST_PAGE_SIZE);
  const maxRows = Math.max(1, options?.maxRows ?? DEFAULT_MAX_ROWS);

  const results: T[] = [];
  let from = 0;

  while (results.length < maxRows) {
    const remaining = maxRows - results.length;
    const step = Math.min(pageSize, remaining);
    const to = from + step - 1;

    const { data, error } = await fetchPage(from, to);
    if (error) {
      return { data: [], error, truncated: false };
    }

    const rows = data ?? [];
    results.push(...rows);

    if (rows.length < step) {
      return { data: results, error: null, truncated: false };
    }

    from += rows.length;
  }

  // Probe one extra row to report accurately whether more rows exist beyond maxRows.
  const { data: probeData, error: probeError } = await fetchPage(from, from);
  if (probeError) {
    return { data: results, error: null, truncated: true };
  }

  return {
    data: results,
    error: null,
    truncated: (probeData?.length ?? 0) > 0,
  };
}
