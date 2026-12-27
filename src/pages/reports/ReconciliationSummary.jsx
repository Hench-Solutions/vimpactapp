import { useState } from "react";

import { ChevronDownIcon } from "../../components/Icons";
import { amount } from "../uploads/uploadFormat";
import { summaryColumns, summaryLines } from "./reconciliationExcel";
import { statusTone } from "./reconciliationStatus";

/** The sums the others lead to. */
const KEY = new Set(["NetInvoice", "NetPayable", "Paid", "ToReceive"]);

/** A heading's name on one line, and its note in brackets under it. */
function Heading({ text }) {
  const [name, note] = text.split(" (");
  return (
    <>
      {name}
      {note && <small>({note}</small>}
    </>
  );
}

/**
 * The client's summary table over the report; a status opens its invoices.
 * Closed, it is one line with the main totals, so the report stays in view.
 */
export default function ReconciliationSummary({
  counts,
  limited,
  party,
  selected,
  onSelect,
}) {
  const { lines, total } = summaryLines(counts, limited);
  const columns = summaryColumns(limited);
  const [expanded, setExpanded] = useState(false);

  /** The figures of one line; what does not apply stays quiet as a dash. */
  const figures = (line) =>
    columns.map(([name]) => (
      <td
        key={name}
        className={`num ${KEY.has(name) ? "recon-key" : ""} ${line[name] < 0 ? "recon-minus" : ""}`}
      >
        {name === "count" ?
          line.count.toLocaleString("en-IN")
        : line[name] ?
          amount(line[name])
        : "–"}
      </td>
    ));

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
            <b id="recon-summary">{party || "All parties"}</b>
            <small>{expanded ? "Hide summary" : "Show summary"}</small>
          </span>
        </button>
        <dl className="recon-figures">
          {(limited ?
            [
              ["Invoices", total.count.toLocaleString("en-IN")],
              ["Invoice amount", amount(total.AmountWithGst)],
              ["Outstanding", amount(total.Outstanding)],
            ]
          : [
              ["Invoices", total.count.toLocaleString("en-IN")],
              ["Net payable", amount(total.NetPayable)],
              ["Paid in bank", amount(total.Paid), "recon-paid"],
              ["Outstanding", amount(total.Outstanding)],
              ["Total to receive", amount(total.ToReceive)],
            ]
          ).map(([name, value, tone]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd className={tone}>{value}</dd>
            </div>
          ))}
        </dl>
      </header>
      <div
        id="recon-totals"
        className="recon-scroll"
        hidden={!expanded}
        tabIndex={0}
        role="region"
        aria-label="Summary by status"
      >
        <table className="data-table recon-totals">
          <thead>
            <tr>
              <th>#</th>
              <th>Status</th>
              {columns.map(([name, heading]) => (
                <th
                  key={name}
                  className={`num ${KEY.has(name) ? "recon-key" : ""}`}
                >
                  <Heading text={heading} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lines.map((line, i) => (
              <tr
                key={line.status}
                className={line.status === selected ? "picked" : ""}
              >
                <td>{i + 1}</td>
                <td>
                  <button
                    type="button"
                    className={`recon-name ${statusTone(line.status)}`}
                    aria-pressed={line.status === selected}
                    disabled={!line.count && line.status !== selected}
                    onClick={() => onSelect(line.status)}
                  >
                    {line.status}
                  </button>
                </td>
                {figures(line)}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="recon-total">
              <td />
              <td>Grand Total</td>
              {figures(total)}
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
