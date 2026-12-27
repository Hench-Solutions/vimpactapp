import { useCallback, useEffect, useState } from "react";

import { useLocation, useNavigate } from "react-router-dom";

import { CheckIcon } from "../../components/Icons";
import { ListSkeleton } from "../../components/LoadingState";
import DatePicker from "../../components/ui/DatePicker";
import Pagination from "../../components/ui/Pagination";
import SearchField from "../../components/ui/SearchField";
import Select from "../../components/ui/Select";
import { Headings } from "../../components/ui/SortHeading";
import { fetchGatePassPage } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { skeletonRows } from "../../lib/paginate";
import { useListParams } from "../../lib/useListParams";
import { invalidate, primeCache, useResource } from "../../lib/useResource";
import DeletePassModal from "./DeletePassModal";
import { invoiceStatusOf } from "./invoiceStatus";

const INVOICE_OPTIONS = [
  { value: "", label: "All" },
  { value: "verified", label: "Tagged with BUSY" },
  { value: "untagged", label: "Un-tagged" },
  { value: "1", label: "Waiting for invoice" },
  { value: "review", label: "Invoice entered, un-tagged" },
];

const HEADINGS = [
  "S. No.",
  "Gate Pass No.",
  "Entry Date",
  "Guard",
  "Documents",
  "Invoice",
  "Action",
];

const SORT_KEYS = {
  "Gate Pass No.": "no",
  "Entry Date": "date",
  Guard: "guard",
  Documents: "documents",
  Invoice: "invoice",
};

/** Where the invoice stands, with its number once there is one. */
function InvoiceBadge({ row }) {
  const { tone, label } = invoiceStatusOf(row.invoiceStatus);
  return (
    <span className="gp-invoice">
      <span className={`status-badge ${tone}`}>
        {row.invoiceStatus === "verified" && <CheckIcon size={13} />}
        {label}
      </span>
      {row.invoiceNo && <span className="mono">{row.invoiceNo}</span>}
    </span>
  );
}

export default function AllEntries() {
  const navigate = useNavigate();
  const location = useLocation();
  const [deleting, setDeleting] = useState(null);
  const { page, pageSize, get, update, sort, sortBy } = useListParams();
  const filters = {
    page,
    pageSize,
    from: get("from"),
    to: get("to"),
    search: get("search"),
    pending: get("pending"),
    sort: sort.name,
    dir: sort.down ? "down" : "",
  };
  const key = `gp-list:${JSON.stringify(filters)}`;
  const fetcher = useCallback(
    () => fetchGatePassPage(JSON.parse(key.slice(8))),
    [key],
  );
  const { data, error, loading, refreshing, reload } = useResource(
    key,
    fetcher,
    { keepPrevious: true },
  );

  const rows = data?.items ?? [];
  // An old link, or deleted passes, can ask for a page past the end.
  const lastPage = data ? Math.ceil(data.total / data.pageSize) : 0;
  const pastEnd = data?.page === page && lastPage > 0 && page > lastPage;

  useEffect(() => {
    if (pastEnd) update({ page: lastPage });
  }, [pastEnd, lastPage, update]);
  const firstNumber = data ? (data.page - 1) * data.pageSize + 1 : 1;
  const filtered = !!(
    filters.from ||
    filters.to ||
    filters.search ||
    filters.pending
  );
  const emptyText =
    filtered ? "No gate passes match these filters." : "No gate passes yet.";

  function openDetail(row) {
    primeCache(`gp:${row.gatePassId}`, row); // shows at once, no second request
    navigate(`/gatepass/detail/${row.gatePassId}`, {
      state: { from: location.pathname + location.search },
    });
  }

  const actions = (row) => (
    <div className="gp-actions">
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={() => openDetail(row)}
        aria-label={`View gate pass ${row.gatePassNo}`}
      >
        View
      </button>
      <button
        type="button"
        className="btn btn-secondary btn-sm gp-delete"
        onClick={() => setDeleting(row)}
        aria-label={`Delete gate pass ${row.gatePassNo}`}
      >
        Delete
      </button>
    </div>
  );

  return (
    <div className="table-page">
      <div className="table-toolbar">
        <SearchField
          label="Search"
          placeholder="Gate pass number or guard name"
          value={filters.search}
          onChange={(search) => update({ search })}
        />
        <div className="toolbar-field">
          <span>From date</span>
          <DatePicker
            label="From date"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(from) => update({ from })}
          />
        </div>
        <div className="toolbar-field">
          <span>To date</span>
          <DatePicker
            label="To date"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(to) => update({ to })}
          />
        </div>
        <div className="toolbar-field">
          <span>Invoice</span>
          <Select
            label="Invoice"
            value={filters.pending}
            options={INVOICE_OPTIONS}
            onChange={(pending) => update({ pending })}
          />
        </div>
        {filtered && (
          <button
            type="button"
            className="btn btn-link"
            onClick={() =>
              update({ search: "", from: "", to: "", pending: "" })
            }
          >
            Clear filters
          </button>
        )}
        <button
          type="button"
          className="btn btn-secondary toolbar-end"
          onClick={reload}
          disabled={refreshing}
        >
          {refreshing && !loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {error && (
        <p className="page-banner page-banner-error" role="alert">
          {error}
        </p>
      )}

      {loading && (
        <ListSkeleton
          headings={HEADINGS}
          cardLabels={["Documents", "Entry", "Guard"]}
          rows={skeletonRows(pageSize)}
        />
      )}

      {data && (
        <div
          className={refreshing ? "is-refreshing" : ""}
          aria-busy={refreshing}
        >
          <div className="table-wrap table-desktop table-scroll">
            <table className="data-table table-auto">
              <thead>
                <tr>
                  <Headings
                    headings={HEADINGS}
                    keys={SORT_KEYS}
                    sort={sort}
                    onSort={sortBy}
                  />
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="table-empty">
                      {emptyText}
                    </td>
                  </tr>
                )}
                {rows.map((row, i) => (
                  <tr
                    key={row.gatePassId}
                    className={`gp-row-${row.invoiceStatus}`}
                  >
                    <td>{firstNumber + i}</td>
                    <td className="mono">{row.gatePassNo}</td>
                    <td>{formatDate(row.createdAt)}</td>
                    <td>{row.guardName}</td>
                    <td>{row.photoCount}</td>
                    <td>
                      <InvoiceBadge row={row} />
                    </td>
                    <td>{actions(row)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mobile-card-list">
            {rows.length === 0 && <p className="table-empty">{emptyText}</p>}
            {rows.map((row) => (
              <article
                className={`mobile-card gp-row-${row.invoiceStatus}`}
                key={row.gatePassId}
              >
                <div className="mobile-card-top">
                  <span className="mono mobile-card-id">{row.gatePassNo}</span>
                  <InvoiceBadge row={row} />
                </div>
                <dl className="mobile-card-meta">
                  <div>
                    <dt>Documents</dt>
                    <dd>{row.photoCount}</dd>
                  </div>
                  <div>
                    <dt>Entry</dt>
                    <dd>{formatDate(row.createdAt)}</dd>
                  </div>
                  <div>
                    <dt>Guard</dt>
                    <dd>{row.guardName}</dd>
                  </div>
                </dl>
                {actions(row)}
              </article>
            ))}
          </div>

          <Pagination
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            onPage={(next) => update({ page: next })}
            onPageSize={(size) => update({ size })}
          />
        </div>
      )}

      {deleting && (
        <DeletePassModal
          pass={deleting}
          onCancel={() => setDeleting(null)}
          onDone={() => {
            setDeleting(null);
            invalidate("gp-list");
            invalidate("dashboard");
          }}
        />
      )}
    </div>
  );
}
