import { useState } from "react";

const NONE = { name: "", down: false };

/** A heading pressed: up, then down, then the list's own order again. */
export function nextSort(sort, name) {
  if (sort.name !== name) return { name, down: false };
  return sort.down ? NONE : { name, down: true };
}

/** For a table whose sorting need not survive a reload: [sort, sortBy]. */
export function useSort() {
  const [sort, setSort] = useState(NONE);
  return [sort, (name) => setSort((now) => nextSort(now, name))];
}
