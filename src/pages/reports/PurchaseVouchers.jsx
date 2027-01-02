import { useCallback, useState } from "react";

import { ListSkeleton } from "../../components/LoadingState";
import Pagination from "../../components/ui/Pagination";
import SortHeading from "../../components/ui/SortHeading";
import TableTools from "../../components/ui/TableTools";
import { fetchPurchases } from "../../lib/api";
import { paginate, skeletonRows } from "../../lib/paginate";
import { invalidate, useResource } from "../../lib/useResource";
import { amount, fileDate } from "../uploads/uploadFormat";
import DownloadButtons from "./DownloadButtons";
import { downloadExcel, downloadPdf, numbered, period } from "./reportFile";
import ReportForm from "./ReportForm";
import { sortRows } from "./reportRows";
import { useReportFilters } from "./useReportFilters";
import VoucherItemsModal from "./VoucherItemsModal";

import "../uploads/uploads.css";

const COLUMNS = [
  { heading: "Date", kind: "date", value: (v) => v.date },
  { heading: "Bill No.", value: (v) => v.billNo },
  { heading: "Supplier", value: (v) => v.supplier },
  { heading: "Items", value: (v) => v.itemCount, right: true },
  { heading: "Amount", kind: "money", value: (v) => v.amount, right: true },
  { heading: "GST", kind: "money", value: (v) => v.gst, right: true },
  { heading: "Total", kind: "money", value: (v) => v.total, right: true },
];
const HEADINGS = ["#", ...COLUMNS.map((c) => c.heading)];
const EMPTY = "No purchase vouchers match these filters.";

const keyOf = (v) => JSON.stringify([v.supplier, v.billNo]);

/** Every purchase voucher in the live uploads, one row per supplier's bill. */
export default function PurchaseVouchers() {
  const [open, setOpen] = useState(null);
  const filters = useReportFilters(["search", "from", "to"], {
    atOnce: true,
  });
  const { page, pageSize, update, asked, sort, sortBy } = filters;
  const key = `purchase-list:${JSON.stringify(asked)}`;
  const fetcher = useCallback(
    () => fetchPurchases(JSON.parse(key.slice("purchase-list:".length))),
    [key],
  );
  const { data, error, loading, refreshing, reload } = useResource(
    key,
    fetcher,
  );

  const sorter = COLUMNS.find((c) => c.heading === sort.name);
  const items = data?.items ?? [];
  const rows = sorter ? sortRows(items, sorter.value, sort.down) : items;
  const shown = paginate(rows, page, pageSize);

  const name = `Purchase Vouchers ${period(asked)}`;
  const table = {
    title: "Purchase Vouchers",
    note: `Dates: ${period(asked)} · ${rows.length} vouchers`,
    ...numbered(COLUMNS, rows),
  };

  const billButton = (v) => (
    <button
      type="button"
      className="btn btn-link upl-open"
      onClick={() => setOpen(v)}
      aria-label={`Items of bill ${v.billNo} from ${v.supplier}`}
    >
      {v.billNo}
    </button>
  );

  return (
    <div className="table-page">
      <ReportForm
        generate
        filters={filters}
        placeholder="Bill no, supplier or item"
        dateName="Date"
        busy={loading || refreshing}
        onGenerate={() =>
          filters.submit((draft, same) =>
            same ? reload() : (
              invalidate(`purchase-list:${JSON.stringify(draft)}`)
            ),
          )
        }
      />

      {error && (
        <p className="page-banner page-banner-error" role="alert">
          {error}
        </p>
      )}

      {loading && (
        <ListSkeleton
          headings={HEADINGS}
          cardLabels={["Date", "Items", "Total with GST"]}
          rows={skeletonRows(pageSize)}
        />
      )}

      {data && (
        <div
          className={refreshing ? "is-refreshing" : ""}
          aria-busy={refreshing}
        >
          <TableTools count={rows.length} noun="voucher">
            <DownloadButtons
              disabled={!rows.length || refreshing}
              onExcel={() => downloadExcel(name, table)}
              onPdf={() => downloadPdf(name, [table])}
            />
          </TableTools>
          <div className="table-wrap table-desktop table-scroll">
            <table className="data-table table-auto upl-rows">
              <thead>
                <tr>
                  <th>#</th>
                  {COLUMNS.map(({ heading, right }) => (
                    <SortHeading
                      key={heading}
                      name={heading}
                      sort={sort}
                      onSort={sortBy}
                      className={right ? "num" : ""}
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
                      {EMPTY}
                    </td>
                  </tr>
                )}
                {shown.rows.map((v, i) => (
                  <tr key={keyOf(v)}>
                    <td>{shown.start + i + 1}</td>
                    <td>{fileDate(v.date)}</td>
                    <td>{billButton(v)}</td>
                    <td>
                      <div className="upl-long pv-supplier">{v.supplier}</div>
                    </td>
                    <td className="num">{v.itemCount}</td>
                    <td className="num">{amount(v.amount)}</td>
                    <td className="num">{amount(v.gst)}</td>
                    <td className="num">
                      <b>{amount(v.total)}</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mobile-card-list">
            {rows.length === 0 && <p className="table-empty">{EMPTY}</p>}
            {shown.rows.map((v, i) => (
              <article className="mobile-card" key={keyOf(v)}>
                <div className="mobile-card-top">
                  <span className="mobile-card-index">
                    #{shown.start + i + 1}
                  </span>
                  <b>{v.supplier}</b>
                  {billButton(v)}
                </div>
                <dl className="mobile-card-meta">
                  <div>
                    <dt>Date</dt>
                    <dd>{fileDate(v.date)}</dd>
                  </div>
                  <div>
                    <dt>Items</dt>
                    <dd>{v.itemCount}</dd>
                  </div>
                  <div>
                    <dt>Total with GST</dt>
                    <dd>{amount(v.total)}</dd>
                  </div>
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

      {open && (
        <VoucherItemsModal voucher={open} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}
