import { useCallback, useEffect, useState } from "react";

import { ListSkeleton } from "../../components/LoadingState";
import DatePicker from "../../components/ui/DatePicker";
import Pagination from "../../components/ui/Pagination";
import SearchField from "../../components/ui/SearchField";
import { fetchPurchases } from "../../lib/api";
import { skeletonRows } from "../../lib/paginate";
import { useListParams } from "../../lib/useListParams";
import { useResource } from "../../lib/useResource";
import { amount, fileDate } from "../uploads/uploadFormat";
import VoucherItemsModal from "./VoucherItemsModal";

import "../uploads/uploads.css";

const HEADINGS = [
  "S. No.",
  "Date",
  "Bill No.",
  "Supplier",
  "Items",
  "Amount",
  "GST",
  "Total",
];
const NUMBERS_FROM = HEADINGS.indexOf("Items");

/** Every purchase voucher in the live uploads, one row per supplier's bill. */
export default function PurchaseVouchers() {
  const [open, setOpen] = useState(null);
  const { page, pageSize, get, update } = useListParams();
  const filters = {
    search: get("search"),
    from: get("from"),
    to: get("to"),
    page,
    pageSize,
  };
  const key = `purchase-list:${JSON.stringify(filters)}`;
  const fetcher = useCallback(
    () => fetchPurchases(JSON.parse(key.slice("purchase-list:".length))),
    [key],
  );
  const { data, error, loading, refreshing } = useResource(key, fetcher, {
    keepPrevious: true,
  });

  // A saved link can ask for a page past the last one.
  const lastPage = data ? Math.ceil(data.total / data.pageSize) : 0;
  const pastEnd = data?.page === page && lastPage > 0 && page > lastPage;
  useEffect(() => {
    if (pastEnd) update({ page: lastPage });
  }, [pastEnd, lastPage, update]);

  const filtered = filters.search || filters.from || filters.to;
  const emptyText =
    filtered ?
      "No purchase vouchers match these filters."
    : "No purchase vouchers yet. They appear here once a Purchase Voucher file is uploaded.";
  const rows = data?.items ?? [];
  const firstNumber = data ? (data.page - 1) * data.pageSize + 1 : 1;
  const keyOf = (v) => JSON.stringify([v.supplier, v.billNo]);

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
      <div className="table-toolbar">
        <SearchField
          label="Search"
          placeholder="Bill no, supplier or item"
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
          cardLabels={["Date", "Items", "Total with GST"]}
          rows={skeletonRows(pageSize)}
        />
      )}

      {data && (
        <div
          className={refreshing ? "is-refreshing" : ""}
          aria-busy={refreshing}
        >
          <div className="table-wrap table-desktop table-scroll">
            <table className="data-table table-auto upl-rows">
              <thead>
                <tr>
                  {HEADINGS.map((heading, i) => (
                    <th
                      key={heading}
                      className={i >= NUMBERS_FROM ? "num" : ""}
                    >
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
                {rows.map((v, i) => (
                  <tr key={keyOf(v)}>
                    <td>{firstNumber + i}</td>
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
            {rows.length === 0 && <p className="table-empty">{emptyText}</p>}
            {rows.map((v) => (
              <article className="mobile-card" key={keyOf(v)}>
                <div className="mobile-card-top">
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
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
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
