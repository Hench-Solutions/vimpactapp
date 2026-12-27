import { Link } from "react-router-dom";

import { ArrowRightIcon } from "../../components/Icons";
import { Bone } from "../../components/LoadingState";
import { formatDate, fromIsoDay } from "../../lib/format";
import { statusTone } from "../reports/reconciliationStatus";
import { amount } from "../uploads/uploadFormat";
import ErrorBanner from "./ErrorBanner";
import MonthChart from "./MonthChart";
import { within } from "./period";
import { useOutstanding } from "./useFigures";

const UPLOADS = [
  ["invoice", "Sales invoices"],
  ["irn", "IRN report"],
  ["payment", "Payment advice"],
  ["bank", "Bank statement"],
  ["salesReturn", "Sales returns"],
];

const invoices = (count) =>
  `${count.toLocaleString("en-IN")} ${count === 1 ? "invoice" : "invoices"}`;

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
/** "today", "yesterday", "3 days ago". */
const ago = (date) =>
  relative.format(
    Math.round((date - new Date().setHours(0, 0, 0, 0)) / 86_400_000),
    "day",
  );

/** An amount of money with what it is; blank while it is on the way. */
function Money({ label, value, hint, to, tone = "", children }) {
  const loading = value === undefined;
  return (
    <Link to={to} className={`stat money ${tone}`} aria-busy={loading}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">
        {loading ?
          <Bone width="75%" line />
        : `₹${amount(value)}`}
      </span>
      {children}
      <span className="stat-hint">
        {loading ?
          <Bone width="55%" line />
        : hint}
      </span>
    </Link>
  );
}

/** What each outstanding invoice waits for; the bar is its share of the money. */
function Waiting({ statuses, linkTo }) {
  const most = Math.max(...statuses.map((s) => s.amount), 1);
  if (!statuses.length)
    return <p className="dash-none">Nothing is outstanding.</p>;
  return (
    <ul className="waiting">
      {statuses.map(({ status, count, amount: value }) => (
        <li key={status}>
          <Link to={linkTo({ status })}>
            <span className="waiting-name">{status}</span>
            <strong>₹{amount(value)}</strong>
            <span className="waiting-bar" aria-hidden="true">
              <span
                className={statusTone(status)}
                style={{ width: `${(Math.max(value, 0) / most) * 100}%` }}
              />
            </span>
            <small>{invoices(count)}</small>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Money received and still to come, what it waits for, and how fresh the files are. */
export default function Reconciliation({ path, range }) {
  // Its own request: the report takes longer than the other figures.
  const { data, error, refreshing, reload } = useOutstanding(range);
  if (error && !data) return <ErrorBanner message={error} onRetry={reload} />;

  const unpaid = data?.unpaid;
  const partly = data?.partlyPaid;
  const pending = data && unpaid.amount + partly.amount;
  const share =
    data && pending + data.received > 0 ?
      Math.floor((data.received / (pending + data.received)) * 100)
    : 0;
  /** The report on the invoices these figures were counted from. */
  const linkTo = (filters) =>
    data?.from ?
      `${path}?${new URLSearchParams({ party: data.party, ...within({ from: data.from, to: data.to ?? "" }, filters) })}`
    : path;
  // What the figures cover, said in days.
  const first = fromIsoDay(data?.from);
  const last = fromIsoDay(data?.to ?? data?.upTo.invoice);
  const covers =
    first && last ?
      `Invoices dated ${formatDate(first)} to ${formatDate(last)}`
    : "";

  return (
    <section
      className={`dash-money ${refreshing ? "is-refreshing" : ""}`}
      aria-label="Invoice reconciliation"
      aria-busy={refreshing}
    >
      {covers && <p className="dash-covers">{covers}</p>}
      <div className="money-row">
        <Money
          label="Outstanding"
          value={pending}
          hint={data && `${invoices(unpaid.count + partly.count)} to be paid`}
          to={linkTo()}
          tone="main"
        />
        <Money
          label="Unpaid"
          value={unpaid?.amount}
          hint={data && `${invoices(unpaid.count)}, nothing received yet`}
          to={linkTo()}
        />
        <Money
          label="Partly paid, balance"
          value={partly?.amount}
          hint={data && `${invoices(partly.count)}, part received`}
          to={linkTo()}
        />
        <Money
          label="Received in bank"
          value={data?.received}
          hint={
            data &&
            (pending + data.received > 0 ?
              `${share}% received, ${100 - share}% outstanding`
            : "No invoices in these dates")
          }
          to={linkTo()}
        >
          <span className="money-progress" aria-hidden="true">
            <span style={{ width: `${share}%` }} />
          </span>
        </Money>
      </div>

      <div className="money-detail">
        <div className="dash-panel">
          <div className="dash-panel-head">
            <h3>
              Received and pending, by invoice month
              {data?.months.length > 12 && " (latest 12)"}
            </h3>
            <span className="months-key">
              <span className="received">Received</span>
              <span className="pending">
                Pending<span className="months-note"> (amount below)</span>
              </span>
            </span>
          </div>
          {data ?
            // shortcut: the latest 12 months; add a year picker when older ones matter.
            <MonthChart months={data.months.slice(-12)} linkTo={linkTo} />
          : <div className="months-loading">
              <Bone width="100%" height="100%" />
            </div>
          }
        </div>

        <div className="dash-panel">
          <div className="dash-panel-head">
            <h3>What is outstanding</h3>
            <Link to={linkTo()} className="dash-open">
              Open report <ArrowRightIcon size={14} />
            </Link>
          </div>
          {data ?
            <Waiting statuses={data.statuses} linkTo={linkTo} />
          : <div className="waiting" aria-busy="true">
              {UPLOADS.map(([key]) => (
                <div key={key} className="waiting-loading">
                  <Bone width="100%" />
                </div>
              ))}
            </div>
          }
        </div>
      </div>

      <div className="dash-panel">
        <h3>Data uploaded up to</h3>
        <dl className="dash-data">
          {UPLOADS.map(([key, label]) => {
            const day = fromIsoDay(data?.upTo[key]);
            return (
              <div key={key}>
                <dt>{label}</dt>
                <dd>
                  {data ?
                    <>
                      {day ? formatDate(day) : "No data yet"}
                      <small>{day ? ago(day) : ""}</small>
                    </>
                  : <Bone width={90} line />}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
    </section>
  );
}
