import { useCallback, useEffect, useState } from "react";

import { useLocation, useNavigate } from "react-router-dom";

import { CheckIcon } from "../../components/Icons";
import { ListSkeleton } from "../../components/LoadingState";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import { Headings } from "../../components/ui/SortHeading";
import TableTools from "../../components/ui/TableTools";
import { fetchGatePassPage } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { skeletonRows } from "../../lib/paginate";
import { invalidate, primeCache, useResource } from "../../lib/useResource";
import ReportForm from "../reports/ReportForm";
import { useReportFilters } from "../reports/useReportFilters";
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
  "#",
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
  const form = useReportFilters(["search", "from", "to", "pending"], {
    atOnce: true,
  });
  const { page, pageSize, get, update, sort, sortBy } = form;
  const { asked, draft, setDraft } = form;
  const filters = {
    page,
    pageSize,
    ...asked,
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
  const filtered = ["search", "from", "to", "pending"].some(get);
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
      <ReportForm
        filters={form}
        placeholder="Gate pass number or guard name"
        dateName="Entry date"
        busy={refreshing}
        onGenerate={() => form.submit((_, same) => same && reload())}
      >
        <div className="toolbar-field">
          <span>Invoice</span>
          <Select
            label="Invoice"
            value={draft.pending}
            options={INVOICE_OPTIONS}
            onChange={(pending) => setDraft({ ...draft, pending })}
          />
        </div>
      </ReportForm>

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
          <TableTools count={data.total} noun="gate pass" many="gate passes" />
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
            {rows.map((row, i) => (
              <article
                className={`mobile-card gp-row-${row.invoiceStatus}`}
                key={row.gatePassId}
              >
                <div className="mobile-card-top">
                  <span className="mobile-card-index">#{firstNumber + i}</span>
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
