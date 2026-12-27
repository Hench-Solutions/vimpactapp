import { ListSkeleton } from "../../components/LoadingState";
import Pagination from "../../components/ui/Pagination";
import SortHeading from "../../components/ui/SortHeading";
import TableTools from "../../components/ui/TableTools";
import { fetchReceipts } from "../../lib/api";
import { paginate, skeletonRows } from "../../lib/paginate";
import { useResource } from "../../lib/useResource";
import { amount, fileDate } from "../uploads/uploadFormat";
import DownloadButtons from "./DownloadButtons";
import { findReceipts, SHOWS } from "./receiptGaps";
import { downloadExcel, downloadPdf, numbered, period } from "./reportFile";
import ReportForm from "./ReportForm";
import { sortRows } from "./reportRows";
import { useReportFilters } from "./useReportFilters";

import "../uploads/uploads.css";

/** An invoice can have several receipts: each is on its own line. */
const Lines = ({ values }) =>
  values.map((value) => <div key={value}>{value}</div>);

/**
 * The client's columns, in the client's order. value is for sorting and the
 * files; show is the cell and sortBy what it sorts by, where they differ.
 */
const COLUMNS = [
  { heading: "Sales Invoice No.", value: (r) => r.invoiceNo },
  { heading: "Invoice Date", kind: "date", value: (r) => r.invoiceDate },
  {
    heading: "Receipt Voucher No.",
    value: (r) => r.receipts.map(({ no }) => no).join(", "),
    show: (r) => <Lines values={r.receipts.map(({ no }) => no)} />,
  },
  {
    heading: "Receipt Date",
    kind: "date",
    value: (r) =>
      r.receipts.length > 1 ?
        r.receipts.map(({ date }) => date)
      : r.receipts[0]?.date,
    show: (r) =>
      r.receipts.map(({ no, date }) => <div key={no}>{fileDate(date)}</div>),
  },
  { heading: "Account / Party Name", value: (r) => r.account, long: true },
  { heading: "Receipt Amount", kind: "money", value: (r) => r.amount },
  { heading: "Long Narration", value: (r) => r.narration, long: true },
  {
    heading: "Paid Amount in Bank as per Reconciliation",
    kind: "money",
    value: (r) => (notFound(r) ? "Not found" : r.paid),
    sortBy: (r) => r.paid,
    show: (r) => <Paid row={r} />,
  },
  { heading: "UTR No.", value: (r) => r.utr, long: true },
  {
    heading: "Difference",
    kind: "money",
    value: (r) => r.diff,
    show: (r) => <b>{amount(r.diff)}</b>,
  },
];
const HEADINGS = ["#", ...COLUMNS.map((c) => c.heading)];

function show(column, row) {
  if (column.show) return column.show(row);
  const value = column.value(row);
  if (value == null) return "";
  if (column.kind === "date") return fileDate(value);
  return column.kind === "money" ? amount(value) : value;
}

/** No payment near enough to a receipt to set beside it. */
const notFound = (row) => row.gap === "unmatched" && row.paid == null;

/** What the payment report has for the receipts, or why nothing is shown. */
function Paid({ row }) {
  if (row.gap !== "unmatched") return amount(row.paid);
  if (!notFound(row))
    return (
      <>
        {amount(row.paid)}
        <span className="upl-sub">Amount not matching</span>
      </>
    );
  return (
    <>
      <span className="status-badge bad">Not found</span>
      <span
        className="upl-sub"
        title="Everything paid for this invoice in the reconciliation"
      >
        Invoice paid {amount(row.settled)}
      </span>
    </>
  );
}

const isMissing = (row) => row.gap === "missing";

/** Paid invoices with their receipts beside what was paid, and those in no receipt. */
export default function MissingReceipts() {
  const filters = useReportFilters(["search", "from", "to"], {
    atOnce: true,
  });
  const { page, pageSize, get, update, asked, sort, sortBy } = filters;
  const { data, error, loading, refreshing, reload } = useResource(
    "receipt-report",
    fetchReceipts,
  );
  const chosen = SHOWS.find((s) => s.key === get("show")) ?? SHOWS[0];

  const found = findReceipts(data?.items ?? [], asked);
  const fitting = found.filter(chosen.fits);
  const sorter = COLUMNS.find((c) => c.heading === sort.name);
  const sorted =
    sorter ?
      sortRows(fitting, sorter.sortBy ?? sorter.value, sort.down)
    : fitting;
  const { columns, rows } = numbered(COLUMNS, sorted);
  const shown = paginate(rows, page, pageSize);
  const emptyText =
    data?.items.length ?
      "Nothing matches these filters."
    : "No receipt vouchers yet. They appear here once a Receipt Voucher file is uploaded.";

  const name = `Receipt Check ${period(asked)}`;
  const table = {
    title: "Receipt Check",
    note: `Invoice dates: ${period(asked)} · ${chosen.label}: ${rows.length} · Receipts up to ${fileDate(data?.receiptsUpTo)}`,
    columns,
    rows,
    isMarked: isMissing,
  };

  return (
    <div className="table-page">
      <ReportForm
        filters={filters}
        placeholder="Invoice no. or receipt no."
        dateName="Invoice date"
        busy={loading || refreshing}
        onGenerate={() => filters.submit(reload)}
        onReset={() => filters.reset({ show: "" })}
      />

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
        <div
          className={refreshing ? "is-refreshing" : ""}
          aria-busy={refreshing}
        >
          <TableTools
            count={rows.length}
            noun="invoice"
            noteTitle="Payments after this day may only be waiting for a newer receipt file."
            note={
              data.receiptsUpTo &&
              `Receipts up to ${fileDate(data.receiptsUpTo)}`
            }
          >
            <div className="rv-shows" role="group" aria-label="What to show">
              {SHOWS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  aria-pressed={s === chosen}
                  onClick={() => update({ show: s.key })}
                >
                  {s.label}{" "}
                  <b>{found.filter(s.fits).length.toLocaleString("en-IN")}</b>
                </button>
              ))}
            </div>
            <DownloadButtons
              disabled={!rows.length || refreshing}
              onExcel={() => downloadExcel(name, table)}
              onPdf={() => downloadPdf(name, [table])}
            />
          </TableTools>

          <div className="table-wrap table-desktop table-scroll">
            <table className="data-table table-auto upl-rows rv-table">
              <thead>
                <tr>
                  <th className="rv-head">#</th>
                  {COLUMNS.map(({ heading, kind }) => (
                    <SortHeading
                      key={heading}
                      name={heading}
                      sort={sort}
                      onSort={sortBy}
                      className={`rv-head ${kind === "money" ? "num" : ""}`}
                    >
                      {heading}
                    </SortHeading>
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
                    key={r.invoiceNo}
                    className={isMissing(r) ? "rv-missing" : ""}
                  >
                    <td>{r.serialNo}</td>
                    {COLUMNS.map((column) => (
                      <td
                        key={column.heading}
                        className={column.kind === "money" ? "num" : ""}
                      >
                        {column.long ?
                          <div className="upl-long rv-text">
                            {show(column, r)}
                          </div>
                        : show(column, r)}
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
                className={`mobile-card ${isMissing(r) ? "rv-missing" : ""}`}
                key={r.invoiceNo}
              >
                <div className="mobile-card-top">
                  <span className="mobile-card-index">#{r.serialNo}</span>
                  <b>{r.invoiceNo}</b>
                </div>
                <dl className="mobile-card-meta">
                  {COLUMNS.slice(1).map((column) => (
                    <div key={column.heading}>
                      <dt>{column.heading}</dt>
                      <dd>
                        {column.value(r)?.toString() ? show(column, r) : "—"}
                      </dd>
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
        </div>
      )}
    </div>
  );
}
