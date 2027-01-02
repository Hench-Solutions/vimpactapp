import { useCallback, useEffect, useRef } from "react";

import { fetchReconciliationWorking } from "../../lib/api";
import { useResource } from "../../lib/useResource";
import { amount, fileDate } from "../uploads/uploadFormat";
import { statusTone } from "./reconciliationStatus";

/** What the status rests on, in a sentence. */
function verdict({ status, payments, HairCut }) {
  if (status === "Party not tracked")
    return "This party's IRN and payment reports are not uploaded, so its payments cannot be followed.";
  if (status === "Settled by debit note")
    return "Debit notes covered the whole payment, so no money moved and no receipt is due.";
  if (status === "Fully returned")
    return "All of this invoice came back as a sales return, so nothing is left to receive.";
  if (!payments.length)
    return "The party has not reported a payment for this invoice, so the status comes from its IRN.";
  if (status === "Paid, not in bank")
    return "The party reports this invoice paid, but more than 11% of the amount due is not in the bank statement.";
  const utr =
    status.endsWith("(Refer CREDABLE)") ?
      " Part of it has no UTR in the payment report yet."
    : "";
  return HairCut ?
      `The party is still holding back ${amount(HairCut)} (the hair cut), so the invoice is partly paid.${utr}`
    : `The party has paid all that was due and holds nothing back.${utr}`;
}

/** The client's sums in order: [label, field, sign]. */
const SUMS = [
  ["Invoice amount (incl. GST)", "AmountWithGst"],
  ["Sales return (incl. GST)", "ReturnWithGst", "−"],
  ["Hair cut", "HairCut", "−"],
  ["Bank charges", "Charges", "−"],
  ["TDS", "Tds", "−"],
  ["Set-off (debit notes)", "SetOff", "−"],
  ["Net payable", "NetPayable", "="],
  ["Paid (received in bank)", "Paid", "−"],
  ["Outstanding", "Outstanding", "="],
  ["Hair cut still to come", "HairCut", "+"],
  ["Total to receive", "ToReceive", "="],
];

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
        {bank.together > 1 &&
          ` for ${bank.together} payments of that day together`}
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

  const notes =
    !data ?
      []
    : [
        ...data.checks.split("; "),
        data.Financing > 0 &&
          `Bank charges include ${amount(data.Financing)} the payment partner (Credable) kept from payments that have no UTR.`,
        ...data.debitNotes.map(
          (n) => `Debit note ${n.number} for ${amount(Math.abs(n.amount))}`,
        ),
      ].filter(Boolean);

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
            <div className="recon-why">
              <dl className="recon-sums">
                {/* What does not apply to this invoice is left out; the totals stay. */}
                {SUMS.filter(
                  ([, name, sign]) => !sign || sign === "=" || data[name],
                ).map(([label, name, sign = ""]) => (
                  <div key={label} className={sign === "=" ? "recon-line" : ""}>
                    <dt>{label}</dt>
                    <dd>
                      {sign === "=" ? "" : sign} {amount(data[name] ?? 0)}
                    </dd>
                  </div>
                ))}
              </dl>
              {notes.length > 0 && (
                <div className="recon-notes">
                  <b>Worth knowing</b>
                  <ul>
                    {notes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            {data.payments.length > 0 && (
              <div className="table-wrap recon-payments" tabIndex={0}>
                <table className="data-table recon-working-table">
                  <thead>
                    <tr>
                      <th>#</th>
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
                        <td>{i + 1}</td>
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
          </>
        )}
      </div>
    </div>
  );
}
