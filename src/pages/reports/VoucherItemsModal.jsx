import { useCallback, useEffect, useRef } from "react";

import { Bone } from "../../components/LoadingState";
import SortHeading from "../../components/ui/SortHeading";
import { fetchPurchaseItems } from "../../lib/api";
import { useResource } from "../../lib/useResource";
import { useSort } from "../../lib/useSort";
import { amount, cellText, fileDate } from "../uploads/uploadFormat";
import { sortRows } from "./reportRows";

const COLUMNS = [
  ["itemDetails", "Item", "long"],
  ["itemGroup", "Item group", "text"],
  ["quantity", "Qty", "decimal"],
  ["unit", "Unit", "text"],
  ["price", "Price", "decimal"],
  ["amount", "Amount", "money"],
  ["gst", "GST", "money"],
];
const numeric = (kind) =>
  kind === "decimal" || kind === "money" ? "num" : undefined;

/** One purchase voucher with its item lines. */
export default function VoucherItemsModal({ voucher, onClose }) {
  const { billNo, supplier } = voucher;
  const fetcher = useCallback(
    () => fetchPurchaseItems(billNo, supplier),
    [billNo, supplier],
  );
  const { data, error, loading } = useResource(
    `purchase-items:${JSON.stringify([billNo, supplier])}`,
    fetcher,
  );

  const [sort, sortBy] = useSort();
  const items =
    sort.name && data ?
      sortRows(data.items, (r) => r[sort.name], sort.down)
    : data?.items;
  const closeRef = useRef(null);
  // Keyboard users start inside the popup, on its Close button.
  useEffect(() => closeRef.current?.focus(), []);
  useEffect(() => {
    const close = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  const facts = [
    ["Date", fileDate(voucher.date)],
    ["Amount", amount(voucher.amount)],
    ["GST", amount(voucher.gst)],
    ["Total with GST", amount(voucher.total)],
  ];

  return (
    <div className="tag-modal-overlay" onClick={onClose}>
      <div
        className="tag-modal upl-items-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="voucher-items"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="upl-items-head">
          <h3 id="voucher-items">Bill {billNo}</h3>
          <button
            ref={closeRef}
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
          >
            Close
          </button>
        </div>
        <p className="tag-modal-sub">{supplier}</p>
        <dl className="upl-facts">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {error && (
          <p className="page-banner page-banner-error" role="alert">
            {error}
          </p>
        )}
        {!error && (
          <div
            className="table-wrap upl-rows-wrap"
            tabIndex={0}
            role="region"
            aria-label={`Items of bill ${billNo}`}
            aria-busy={loading}
          >
            <table className="data-table upl-rows">
              <thead>
                <tr>
                  <th>#</th>
                  {COLUMNS.map(([name, heading, kind]) => (
                    <SortHeading
                      key={name}
                      name={name}
                      sort={sort}
                      onSort={sortBy}
                      className={numeric(kind)}
                    >
                      {heading}
                    </SortHeading>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(
                  items ??
                  Array.from({ length: voucher.itemCount }, (_, i) => ({
                    rowId: i,
                  }))
                ).map((item, i) => (
                  <tr key={item.rowId}>
                    <td>{i + 1}</td>
                    {COLUMNS.map(([name, , kind]) => (
                      <td key={name} className={numeric(kind)}>
                        {!data ?
                          <Bone width={64} line />
                        : kind === "long" ?
                          <div className="upl-long">{item[name]}</div>
                        : cellText(item[name], kind)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
