import { Link } from "react-router-dom";

import {
  AlertIcon,
  ChartIcon,
  TicketIcon,
  UsersIcon,
} from "../../components/Icons";
import { Bone } from "../../components/LoadingState";
import DatePicker from "../../components/ui/DatePicker";
import Select from "../../components/ui/Select";
import { useAccess } from "../../lib/access";
import { fetchStockDates } from "../../lib/api";
import { formatDate, toIsoDay } from "../../lib/format";
import { useListParams } from "../../lib/useListParams";
import { invalidate, useResource } from "../../lib/useResource";
import { amount, fileDate } from "../uploads/uploadFormat";
import ErrorBanner from "./ErrorBanner";
import { periodRange, PERIODS, within } from "./period";
import Reconciliation from "./Reconciliation";
import { useCounts, useOutstanding } from "./useFigures";
import YourPages from "./YourPages";

/** One figure that opens its page; blank while it is on the way. `share` (0-100) draws a bar. */
function Stat({ icon: Icon, label, value, hint, share, to, tone }) {
  const loading = value === undefined;
  return (
    <Link to={to} className={`stat ${tone ?? ""}`} aria-busy={loading}>
      <span className="page-tile-mark" aria-hidden="true">
        <Icon size={18} />
      </span>
      <span className="stat-label">{label}</span>
      <span className="stat-value">
        {loading ?
          <Bone width="60%" line />
        : value}
      </span>
      {share !== undefined && (
        <span className="money-progress" aria-hidden="true">
          <span style={{ width: `${loading ? 0 : share}%` }} />
        </span>
      )}
      <span className="stat-hint">
        {loading ?
          <Bone width="80%" line />
        : hint}
      </span>
    </Link>
  );
}

const percent = (part, whole) =>
  whole > 0 ? Math.round((part / whole) * 100) : 0;

/** Money that has waited too long. The section above shows any error. */
function Overdue({ path, range }) {
  const { data, error } = useOutstanding(range);
  if (error && !data) return null;
  const overdue = data?.overdue;
  const share =
    overdue &&
    percent(overdue.amount, data.unpaid.amount + data.partlyPaid.amount);
  return (
    <Stat
      icon={AlertIcon}
      label={`Pending over ${overdue?.days ?? 60} days`}
      value={overdue && `₹${amount(overdue.amount)}`}
      hint={
        overdue?.count ?
          `${overdue.count} ${overdue.count === 1 ? "invoice" : "invoices"}, ${share}% of outstanding`
        : "Nothing has waited this long"
      }
      share={share ?? 0}
      to={
        overdue?.count ?
          `${path}?${new URLSearchParams({ from: data.from, to: overdue.to, party: data.party })}`
        : path
      }
      tone={overdue?.count ? "attention" : ""}
    />
  );
}

export default function Dashboard() {
  const access = useAccess();
  const { get, update } = useListParams();
  const today = toIsoDay(new Date());
  const period = PERIODS.find((p) => p.value === get("period"))?.value ?? "all";
  const { from, to } = periodRange(period, today, {
    from: get("from"),
    to: get("to"),
  });
  const range = { from, to };
  const figures = useCounts(range);

  function choosePeriod(next) {
    // Custom dates start as the ones on screen.
    const dates =
      next === "custom" ?
        { from: from || periodRange("year", today).from, to: to || today }
      : { from: "", to: "" };
    update({ period: next === "all" ? "" : next, ...dates });
  }

  // Links go to whatever address the page has for this role.
  const pathOf = (key) => access.pages.find((p) => p.key === key)?.path;
  const entries = pathOf("gatepass.entries");
  const users = pathOf("users.list");
  const report = pathOf("reports.mis");
  const stockPath = pathOf("stock.entry") ?? pathOf("stock.view");
  const stock = useResource(
    stockPath ? "stock-view-dates" : "stock-view-dates:skip",
    () => (stockPath ? fetchStockDates() : Promise.resolve({ dates: [] })),
  );
  const latestStock = stock.data?.dates?.[0];
  const failed = figures.error && !figures.data;
  const passes = figures.data?.gatePasses;
  const people = figures.data?.users;
  const shortcuts = access.pages.filter((page) => page.description);

  return (
    <div className="dash-page">
      <header className="dash-header">
        <div>
          <h2>Welcome, {access.name}</h2>
          <p>
            {formatDate(new Date())} · {access.roleName}
          </p>
        </div>
        <div className="dash-controls">
          {(entries || report) && (
            <div className="dash-period">
              <Select
                label="Period"
                value={period}
                options={PERIODS}
                onChange={choosePeriod}
              />
              {period === "custom" && (
                <>
                  <DatePicker
                    label="From"
                    value={from}
                    max={to || today}
                    onChange={(day) => update({ from: day })}
                  />
                  <DatePicker
                    label="To"
                    value={to}
                    min={from || undefined}
                    max={today}
                    onChange={(day) => update({ to: day })}
                  />
                </>
              )}
            </div>
          )}
          {(entries || users || report || stockPath) && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                invalidate("dashboard");
                invalidate("stock-view-dates");
              }}
            >
              Refresh
            </button>
          )}
        </div>
      </header>

      {figures.error && (
        <ErrorBanner message={figures.error} onRetry={figures.reload} />
      )}

      {report && <Reconciliation path={report} range={range} />}

      <div className="stat-row">
        {report && <Overdue path={report} range={range} />}
        {entries && !failed && (
          <Stat
            icon={TicketIcon}
            label="Un-tagged gate passes"
            value={passes?.untagged}
            hint={
              passes?.untagged ?
                `of ${passes.total}, oldest ${formatDate(passes.oldest)}`
              : passes?.total === 0 ?
                "No gate passes in these dates"
              : "All are tagged with BUSY"
            }
            share={passes ? percent(passes.untagged, passes.total) : 0}
            to={`${entries}?${new URLSearchParams(within(range, { pending: "untagged" }))}`}
            tone={passes?.untagged ? "attention" : ""}
          />
        )}
        {users && !failed && (
          <Stat
            icon={UsersIcon}
            label="Active users now"
            value={people?.active}
            hint={`${people?.active - people?.guards} office, ${people?.guards} ${people?.guards === 1 ? "guard" : "guards"}`}
            to={users}
          />
        )}
        {stockPath && (
          <Stat
            icon={ChartIcon}
            label="Latest stock entries"
            value={
              latestStock ?
                `${latestStock.itemCount} ${latestStock.itemCount === 1 ? "entry" : "entries"}`
              : stock.loading ?
                undefined
              : "—"
            }
            hint={
              latestStock ? fileDate(latestStock.countDate)
              : stock.error ?
                "Could not load stock entries"
              : "No stock added yet"
            }
            to={
              latestStock ?
                `${stockPath}?${new URLSearchParams({ from: latestStock.countDate, to: latestStock.countDate })}`
              : stockPath
            }
          />
        )}
      </div>

      {shortcuts.length > 0 && <YourPages pages={shortcuts} />}
    </div>
  );
}
