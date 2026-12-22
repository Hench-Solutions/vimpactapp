import { useCallback, useEffect, useRef } from "react";

import { fetchReconciliationWorking } from "../../lib/api";
import { useResource } from "../../lib/useResource";
import { amount, fileDate } from "../uploads/uploadFormat";
import { statusTone } from "./reconciliationStatus";

/** What the status rests on, in a sentence. */
function verdict({ status, payments, balance }) {
  if (!payments.length)
    return "Flipkart has not reported a payment for this invoice, so the status comes from its IRN.";
  if (status === "Partly paid")
    return `${amount(balance)} is still unpaid, more than the 11% that may be held back, so the invoice is only partly paid.`;
  if (status === "Paid, not in bank")
    return "Flipkart reports this invoice paid, but more than 11% of the amount due is not in the bank statement.";
  return `The balance of ${amount(balance)} is within the 11% that may be held back, and the bank statement confirms the payment to within that share.`;
}

/** The bank statement line a payment was found as. */
function BankLine({ bank }) {
  if (!bank.date) return bank.result;
  return (
    <>
      <b>{bank.result}</b>
      <div className="recon-mono">
        {fileDate(bank.date)} · {bank.reference}
      </div>
      <div>
        Credited {amount(bank.credited)}, expected {amount(bank.expected)}
        {bank.together > 1 && ` for ${bank.together} UTRs of that day together`}
      </div>
    </>
  );
}

/** One invoice's sums and bank lines: how its status and paid amount came out. */
export default function ReconciliationWorking({ bill, onClose }) {
  const fetcher = useCallback(() => fetchReconciliationWorking(bill), [bill]);
  const { data, error, loading } = useResource(
    `recon-working:${bill}`,
    fetcher,
  );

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
        className="tag-modal upl-items-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="recon-working"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="upl-items-head">
          <h3 id="recon-working">Working for {bill}</h3>
          <button
            ref={closeRef}
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
          >
            Close
          </button>
        </div>
        {error && (
          <p className="page-banner page-banner-error" role="alert">
            {error}
          </p>
        )}
        {loading && <p role="status">Working it out…</p>}
        {data && (
          <>
            <p className="tag-modal-sub">
              <span className={`status-badge ${statusTone(data.status)}`}>
                {data.status}
              </span>{" "}
              {verdict(data)}
            </p>
            <dl className="upl-facts recon-sum">
              <div>
                <dt>Flipkart invoice amount</dt>
                <dd>{amount(data.invoiceAmount)}</dd>
              </div>
              <div>
                <dt>TDS</dt>
                <dd>{amount(data.tds)}</dd>
              </div>
              <div>
                <dt>Due = amount + TDS</dt>
                <dd>{amount(data.due)}</dd>
              </div>
              <div>
                <dt>Paid by Flipkart</dt>
                <dd>{amount(data.settled)}</dd>
              </div>
              <div>
                <dt>Balance = due − paid</dt>
                <dd>{amount(data.balance)}</dd>
              </div>
            </dl>
            {data.payments.length > 0 && (
              <div className="table-wrap" tabIndex={0}>
                <table className="data-table recon-working-table">
                  <thead>
                    <tr>
                      <th>Payment date</th>
                      <th>UTR</th>
                      <th>Type</th>
                      <th className="num">Payment</th>
                      <th className="num">Bank charges</th>
                      <th className="num">Expected in bank</th>
                      <th>Bank statement</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.payments.map((p, i) => (
                      <tr key={`${p.utr}-${i}`}>
                        <td>{fileDate(p.date)}</td>
                        <td className="recon-mono">{p.utr ?? "—"}</td>
                        <td>{p.kind}</td>
                        <td className="num">{amount(p.amount)}</td>
                        <td className="num">{amount(p.charges)}</td>
                        <td className="num">
                          {p.kind === "Cash" ? amount(p.received) : "—"}
                        </td>
                        <td>
                          <BankLine bank={p.bank} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {data.debitNotes.length > 0 && (
              <p className="tag-modal-sub">
                Debit notes (not in the balance above):{" "}
                {data.debitNotes
                  .map((n) => `${n.number} ${amount(n.amount)}`)
                  .join("; ")}
              </p>
            )}
            {data.checks && (
              <p className="recon-checks">Checks: {data.checks}</p>
            )}
            <p className="tag-modal-sub">
              The amount due and paid comes from Flipkart&apos;s payment report.
              An invoice is fully paid only when no more than 11% of the amount
              due is missing from the bank statement.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
