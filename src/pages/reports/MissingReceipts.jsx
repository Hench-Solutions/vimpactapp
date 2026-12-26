import { ListSkeleton } from "../../components/LoadingState";
import DatePicker from "../../components/ui/DatePicker";
import Pagination from "../../components/ui/Pagination";
import SearchField from "../../components/ui/SearchField";
import { fetchReceipts } from "../../lib/api";
import { paginate, skeletonRows } from "../../lib/paginate";
import { useListParams } from "../../lib/useListParams";
import { useResource } from "../../lib/useResource";
import { amount, fileDate } from "../uploads/uploadFormat";
import { findReceipts, SHOWS } from "./receiptGaps";

import "../uploads/uploads.css";

/** The client's columns, in the client's order. */
const COLUMNS = [
  ["Sales Invoice No.", (r) => r.invoiceNo ?? "—"],
  ["Invoice Date", (r) => fileDate(r.invoiceDate)],
  ["Receipt Voucher No.", (r) => r.receiptNo],
  ["Receipt Date", (r) => r.receiptDate && fileDate(r.receiptDate)],
  ["Account / Party Name", (r) => r.account, "text"],
  ["Receipt Amount", (r) => r.amount && amount(r.amount), "num"],
  ["Long Narration", (r) => r.narration, "text"],
  [
    "Paid Amount in Bank as per Reconciliation",
    (r) => <Paid line={r} />,
    "num",
  ],
  ["UTR No.", (r) => r.utr ?? "—", "text"],
  ["Difference", (r) => <b>{amount(r.diff)}</b>, "num"],
];
const HEADINGS = COLUMNS.map(([heading]) => heading);

/** What the payment report has for the line, or why nothing is shown. */
function Paid({ line }) {
  if (line.gap !== "unmatched") return amount(line.paid);
  return (
    <>
      <span className="status-badge bad">Not found</span>
      {line.settled != null && (
        <span
          className="upl-sub"
          title="Everything paid for this invoice in the reconciliation"
        >
          Invoice paid {amount(line.settled)}
        </span>
      )}
    </>
  );
}

/** Each invoice's receipts beside what was paid, and paid invoices no receipt has. */
export default function MissingReceipts() {
  const { page, pageSize, get, update } = useListParams();
  const { data, error, loading } = useResource("receipt-report", fetchReceipts);
  const filters = { search: get("search"), from: get("from"), to: get("to") };
  const show = SHOWS.find((s) => s.key === get("show")) ?? SHOWS[0];

  const found = findReceipts(data?.items ?? [], filters);
  const rows = found.filter(show.fits);
  const shown = paginate(rows, page, pageSize);
  const filtered = Object.values(filters).some(Boolean);
  const emptyText =
    data?.items.length ?
      "Nothing matches these filters."
    : "No receipt vouchers yet. They appear here once a Receipt Voucher file is uploaded.";

  return (
    <div className="table-page">
      <div className="table-toolbar">
        <SearchField
          label="Search"
          placeholder="Invoice no. or receipt no."
          value={filters.search}
          onChange={(search) => update({ search })}
        />
        <div className="toolbar-field">
          <span>Invoice date from</span>
          <DatePicker
            label="Invoice date from"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(from) => update({ from })}
          />
        </div>
        <div className="toolbar-field">
          <span>Invoice date to</span>
          <DatePicker
            label="Invoice date to"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(to) => update({ to })}
          />
        </div>
        {filtered && (
          <button
            type="button"
            className="btn btn-link"
            onClick={() => update({ search: "", from: "", to: "" })}
          >
            Clear filters
          </button>
        )}
      </div>

      {error && (
        <p className="page-banner page-banner-error" role="alert">
          {error}
        </p>
      )}

      {loading && (
        <ListSkeleton
          headings={HEADINGS}
          cardLabels={[
            "Invoice Date",
            "Receipt Amount",
            "UTR No.",
            "Difference",
          ]}
          rows={skeletonRows(pageSize)}
        />
      )}

      {data && (
        <>
          <div className="rv-shows" role="group" aria-label="What to show">
            {SHOWS.map((s) => (
              <button
                key={s.key}
                type="button"
                aria-pressed={s === show}
                onClick={() => update({ show: s.key })}
              >
                {s.label}{" "}
                <b>{found.filter(s.fits).length.toLocaleString("en-IN")}</b>
              </button>
            ))}
            {data.receiptsUpTo && (
              <small title="Payments after this day may only be waiting for a newer receipt file.">
                Receipts up to {fileDate(data.receiptsUpTo)}
              </small>
            )}
          </div>

          <div className="table-wrap table-desktop table-scroll">
            <table className="data-table table-auto upl-rows rv-table">
              <thead>
                <tr>
                  {COLUMNS.map(([heading, , kind]) => (
                    <th key={heading} className={`rv-head ${kind ?? ""}`}>
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={HEADINGS.length} className="table-empty">
                      {emptyText}
                    </td>
                  </tr>
                )}
                {shown.rows.map((r) => (
                  <tr
                    key={r.id}
                    className={r.gap === "missing" ? "rv-missing" : ""}
                  >
                    {COLUMNS.map(([heading, cell, kind]) => (
                      <td key={heading} className={kind === "num" ? kind : ""}>
                        {kind === "text" ?
                          <div className="upl-long rv-text">{cell(r)}</div>
                        : cell(r)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mobile-card-list">
            {rows.length === 0 && <p className="table-empty">{emptyText}</p>}
            {shown.rows.map((r) => (
              <article
                className={`mobile-card ${r.gap === "missing" ? "rv-missing" : ""}`}
                key={r.id}
              >
                <div className="mobile-card-top">
                  <b>{r.invoiceNo ?? "No invoice no."}</b>
                </div>
                <dl className="mobile-card-meta">
                  {COLUMNS.slice(1).map(([heading, cell]) => (
                    <div key={heading}>
                      <dt>{heading}</dt>
                      <dd>{cell(r) || "—"}</dd>
                    </div>
                  ))}
                </dl>
              </article>
            ))}
          </div>

          <Pagination
            page={shown.page}
            pageSize={pageSize}
            total={rows.length}
            onPage={(next) => update({ page: next })}
            onPageSize={(size) => update({ size })}
          />
        </>
      )}
    </div>
  );
}
