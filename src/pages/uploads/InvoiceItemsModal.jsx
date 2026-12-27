import { useCallback, useEffect, useRef } from "react";

import { Bone } from "../../components/LoadingState";
import { fetchUploadRows } from "../../lib/api";
import { useResource } from "../../lib/useResource";
import { useSort } from "../../lib/useSort";
import { sortRows } from "../reports/reportRows";
import RowsTable, { RowsSkeleton } from "./RowsTable";
import { cellText } from "./uploadFormat";

/** The invoice's own details, shown once above its items. */
const INVOICE_FIELDS = [
  "InvoiceDate",
  "Particulars",
  "PoNumber",
  "DocketNo",
  "Transporter",
];
const NOT_ITEM = new Set(["BillNo", ...INVOICE_FIELDS]);
/** The item headings, for the table shown while the items load. */
const ITEM_COLUMNS = [
  ["SkuCode", "Sku Code"],
  ["ItemDetails", "Item Details"],
  ["Boxes", "CASE / BOX"],
  ["Quantity", "Qty."],
  ["Unit", "Unit"],
  ["Price", "Price"],
  ["Amount", "Amount"],
  ["AmountWithGst", "AMT WITH GST"],
].map(([name, heading]) => ({ name, heading }));
// One invoice rarely has more lines than this.
const MAX_ITEMS = 100;

/** One invoice of an upload, with its item lines. */
export default function InvoiceItemsModal({
  dumpId,
  billNo,
  columns,
  onClose,
}) {
  const fetcher = useCallback(
    () => fetchUploadRows(dumpId, { bill: billNo, pageSize: MAX_ITEMS }),
    [dumpId, billNo],
  );
  const { data, error, loading } = useResource(
    `invoice-items:${dumpId}:${billNo}`,
    fetcher,
  );

  const [sort, sortBy] = useSort();
  const items =
    sort.name ?
      sortRows(data?.items ?? [], (r) => r[sort.name], sort.down)
    : (data?.items ?? []);
  const closeRef = useRef(null);
  // Keyboard users start inside the popup, on its Close button.
  useEffect(() => closeRef.current?.focus(), []);

  useEffect(() => {
    const close = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  // `columns` are the invoice view's, which hold the invoice's own fields.
  const fields = columns.filter((c) => INVOICE_FIELDS.includes(c.name));
  const itemColumns = (data?.columns ?? []).filter(
    (c) => !NOT_ITEM.has(c.name),
  );
  const first = data?.items[0];

  return (
    <div className="tag-modal-overlay" onClick={onClose}>
      <div
        className="tag-modal upl-items-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="invoice-items"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="upl-items-head">
          <h3 id="invoice-items">Invoice {billNo}</h3>
          <button
            ref={closeRef}
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
          >
            Close
          </button>
        </div>
        <p className="tag-modal-sub">From upload #{dumpId}</p>
        <dl className="upl-facts">
          {fields.map((c) => (
            <div key={c.name}>
              <dt>{c.heading}</dt>
              <dd>
                {first ?
                  cellText(first[c.name], c.kind)
                : <Bone width={90} line />}
              </dd>
            </div>
          ))}
        </dl>
        {error && (
          <p className="page-banner page-banner-error" role="alert">
            {error}
          </p>
        )}
        {loading && <RowsSkeleton columns={ITEM_COLUMNS} rows={3} />}
        {data && (
          <>
            <RowsTable
              columns={itemColumns}
              items={items}
              sort={sort}
              onSort={sortBy}
              label={`Items of invoice ${billNo}`}
              emptyText="This invoice has no items."
            />
            {data.total > data.items.length && (
              <p className="tag-modal-sub">
                Showing the first {data.items.length} of {data.total} items.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
