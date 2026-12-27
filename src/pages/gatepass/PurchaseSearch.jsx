import { useCallback, useEffect, useRef, useState } from "react";

import { searchPurchases } from "../../lib/api";
import { useResource } from "../../lib/useResource";
import { amount, fileDate } from "../uploads/uploadFormat";

/** Purchase vouchers that fit the number or party name; one is picked and tagged. */
export default function PurchaseSearch({
  invoiceNo,
  vendorName,
  onPick,
  onClose,
}) {
  const fetcher = useCallback(
    () => searchPurchases(invoiceNo, vendorName),
    [invoiceNo, vendorName],
  );
  const { data, error, loading } = useResource(
    `purchases:${JSON.stringify([invoiceNo, vendorName])}`,
    fetcher,
  );
  const [picked, setPicked] = useState(null);

  const closeRef = useRef(null);
  useEffect(() => closeRef.current?.focus(), []);
  useEffect(() => {
    const close = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  return (
    <div className="tag-modal-overlay" onClick={onClose}>
      <div
        className="tag-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="purchase-search"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="purchase-search">Purchase Register</h3>
        <p className="tag-modal-sub">
          Matches for {[invoiceNo, vendorName].filter(Boolean).join(" · ")}
        </p>
        {error && (
          <p className="page-banner page-banner-error" role="alert">
            {error}
          </p>
        )}
        {loading && <p role="status">Searching…</p>}
        {data?.items.length === 0 && (
          <p className="tag-modal-sub">
            No matching invoice. Check the number and vendor name, or upload the
            latest purchase file.
          </p>
        )}
        <ul className="pur-list">
          {data?.items.map((v, i) => {
            const key = JSON.stringify([v.billNo, v.supplier]);
            const checked = picked?.key === key;
            return (
              <li key={key}>
                <label className={`pur-row ${checked ? "picked" : ""}`}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => setPicked(checked ? null : { ...v, key })}
                  />
                  <span className="mobile-card-index">#{i + 1}</span>
                  <span className="pur-who">
                    <b>{v.supplier}</b>
                    <span>
                      {v.billNo} · {fileDate(v.date)} · {v.itemCount}{" "}
                      {v.itemCount === 1 ? "item" : "items"}
                    </span>
                  </span>
                  <b className="pur-total">{amount(v.total)}</b>
                </label>
              </li>
            );
          })}
        </ul>
        <div className="tag-modal-actions">
          <button
            ref={closeRef}
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!picked}
            onClick={() => onPick(picked)}
          >
            Finalize
          </button>
        </div>
      </div>
    </div>
  );
}
