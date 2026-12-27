import { useCallback } from "react";

import { useSearchParams } from "react-router-dom";

import { PAGE_SIZES } from "./paginate";
import { nextSort } from "./useSort";

const DEFAULT_SIZE = PAGE_SIZES[0];

/**
 * Table filters and page kept in the address bar, so Back, refresh and shared
 * links return to the same view. Changing a filter goes back to page 1.
 */
export function useListParams() {
  const [params, setParams] = useSearchParams();
  const size = Number(params.get("size"));

  const update = useCallback(
    (changes) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (!("page" in changes)) next.delete("page");
          for (const [key, value] of Object.entries(changes)) {
            if (
              value === "" ||
              value == null ||
              (key === "page" && value === 1)
            )
              next.delete(key);
            else next.set(key, value);
          }
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  const sort = {
    name: params.get("sort") ?? "",
    down: params.get("dir") === "down",
  };
  /** Up, then down, then the list's own order again. */
  const sortBy = (name) => {
    const next = nextSort(sort, name);
    update({ sort: next.name, dir: next.down ? "down" : "" });
  };

  return {
    sort,
    sortBy,
    page: Math.max(1, Number(params.get("page")) || 1),
    pageSize: PAGE_SIZES.includes(size) ? size : DEFAULT_SIZE,
    get: (key) => params.get(key) ?? "",
    update,
  };
}
