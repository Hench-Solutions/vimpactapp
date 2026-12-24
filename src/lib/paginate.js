export const PAGE_SIZES = [50, 100, 1000];

/** A loading table needs only to fill the screen, however long the page is. */
export const skeletonRows = (pageSize) => Math.min(pageSize, 20);

/** One page of an in-memory list. The page is kept in range as the list shrinks. */
export function paginate(rows, page, pageSize) {
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(Math.max(1, page), pages);
  const start = (current - 1) * pageSize;
  return { page: current, start, rows: rows.slice(start, start + pageSize) };
}
