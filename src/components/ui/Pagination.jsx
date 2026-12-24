import { PAGE_SIZES } from "../../lib/paginate";
import Select from "./Select";

/** 1 … 4 5 6 … 20: the ends, the current page and its neighbours. */
function pageList(page, pages) {
  const wanted = [1, page - 1, page, page + 1, pages];
  const shown = [...new Set(wanted)]
    .filter((n) => n >= 1 && n <= pages)
    .sort((a, b) => a - b);
  return shown.flatMap((n, i) =>
    i && n - shown[i - 1] > 1 ? [`gap-${n}`, n] : [n],
  );
}

export default function Pagination({
  page,
  pageSize,
  total,
  onPage,
  onPageSize,
}) {
  if (total === 0) return null;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  return (
    <nav className="pagination" aria-label="Table pages">
      <p className="pagination-count" aria-live="polite">
        Showing <b>{from}</b>–<b>{to}</b> of{" "}
        <b>{total.toLocaleString("en-IN")}</b>
      </p>
      <div className="pagination-size">
        <span>Rows per page</span>
        <Select
          label="Rows per page"
          value={pageSize}
          options={PAGE_SIZES.map((n) => ({ value: n, label: String(n) }))}
          onChange={onPageSize}
        />
      </div>
      <div className="pagination-pages">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          Previous
        </button>
        {pageList(page, pages).map((item) =>
          typeof item === "string" ?
            <span key={item} className="pagination-gap">
              …
            </span>
          : <button
              key={item}
              type="button"
              className={`btn btn-sm pagination-number ${item === page ? "btn-primary" : "btn-secondary"}`}
              aria-current={item === page ? "page" : undefined}
              onClick={() => onPage(item)}
            >
              {item}
            </button>,
        )}
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          Next
        </button>
      </div>
    </nav>
  );
}
