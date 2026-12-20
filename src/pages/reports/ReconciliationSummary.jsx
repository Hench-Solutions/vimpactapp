import { useState } from "react";

import { ChevronDownIcon } from "../../components/Icons";
import { amount } from "../uploads/uploadFormat";
import { splitSummary } from "./reconciliationExcel";
import { statusTone } from "./reconciliationStatus";

/**
 * The client's summary table over the report; a status opens its invoices.
 * Closed, it is one line with the Grand Total, so the report stays in view.
 */
export default function ReconciliationSummary({
  counts,
  today,
  asOf,
  selected,
  onSelect,
  children,
}) {
  const { open, paid, total } = splitSummary(counts);
  const [expanded, setExpanded] = useState(false);

  const row = ({ status, count, amount: value }) => (
    <tr key={status} className={status === selected ? "picked" : ""}>
      <td>
        <button
          type="button"
          className={`recon-name ${statusTone(status)}`}
          aria-pressed={status === selected}
          disabled={!count && status !== selected}
          onClick={() => onSelect(status)}
        >
          {status}
        </button>
      </td>
      <td className="num">{count}</td>
      <td className="num">{amount(value)}</td>
    </tr>
  );

  return (
    <section className="recon-card" aria-labelledby="recon-summary">
      <header>
        <button
          type="button"
          className="recon-toggle"
          aria-expanded={expanded}
          aria-controls="recon-totals"
          onClick={() => setExpanded(!expanded)}
        >
          <span className="recon-chevron" aria-hidden="true">
            <ChevronDownIcon size={16} />
          </span>
          <span>
            <b id="recon-summary">Summary</b>
            <small>{expanded ? "Hide table" : "Show table"}</small>
          </span>
        </button>
        <dl className="recon-figures">
          <div>
            <dt>Grand Total</dt>
            <dd>{amount(total.amount)}</dd>
          </div>
          <div>
            <dt>Open invoices</dt>
            <dd>{total.count}</dd>
          </div>
          {paid && (
            <div>
              <dt>Fully paid</dt>
              <dd className="recon-paid">{amount(paid.amount)}</dd>
            </div>
          )}
        </dl>
        <div className="recon-end">
          <span title="Days are counted to today. The files may not reach that far.">
            {today && `As of ${today}`}
            {asOf && ` · IRN file up to ${asOf}`}
          </span>
          {children}
        </div>
      </header>
      <table
        id="recon-totals"
        className="data-table recon-totals"
        hidden={!expanded}
      >
        <thead>
          <tr>
            <th>Status</th>
            <th className="num">No. of Invoice(s)</th>
            <th className="num">Invoice Amount</th>
          </tr>
        </thead>
        <tbody>{open.map(row)}</tbody>
        <tfoot>
          <tr className="recon-total">
            <td>Grand Total</td>
            <td className="num">{total.count}</td>
            <td className="num">{amount(total.amount)}</td>
          </tr>
          {paid && row(paid)}
        </tfoot>
      </table>
    </section>
  );
}
