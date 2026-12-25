import { Link } from "react-router-dom";

import { fromIsoDay, toIsoDay } from "../../lib/format";
import { amount } from "../uploads/uploadFormat";

/** "₹1.6 Cr", "₹8.7 L", or whole rupees below a lakh. */
const short = (value) =>
  value >= 1e7 ? `₹${(value / 1e7).toFixed(1)} Cr`
  : value >= 1e5 ? `₹${(value / 1e5).toFixed(1)} L`
  : `₹${Math.round(value).toLocaleString("en-IN")}`;

/** One column per invoice month: received below, still pending on top. */
export default function MonthChart({ months, linkTo }) {
  const most = Math.max(...months.map((m) => m.received + m.pending), 1);
  const share = (value) => ({ height: `${(value / most) * 100}%` });

  return (
    <ul className="months">
      {months.map(({ month, invoices, received, pending }) => {
        const first = fromIsoDay(`${month}-01`);
        const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
        const name = (style) =>
          first.toLocaleDateString("en-GB", { month: style });
        return (
          <li key={month}>
            <Link to={linkTo({ from: toIsoDay(first), to: toIsoDay(last) })}>
              <span className="month-plot" aria-hidden="true">
                {pending > 0 && (
                  <span className="pending" style={share(pending)} />
                )}
                {received > 0 && (
                  <span className="received" style={share(received)} />
                )}
              </span>
              <span className="month-name" aria-hidden="true">
                {name("short")}
              </span>
              <span className="month-pending" aria-hidden="true">
                {pending > 0 ? short(pending) : "—"}
              </span>
              <span className="month-tip">
                <strong>
                  {name("long")} {first.getFullYear()}
                </strong>
                <span>{invoices} invoices</span>
                <span className="received">Received ₹{amount(received)}</span>
                <span className="pending">Pending ₹{amount(pending)}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
