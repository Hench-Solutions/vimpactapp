import { Link, useNavigate } from "react-router-dom";

import { useAccess } from "../../lib/access";
import { fetchDashboard } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { useResource } from "../../lib/useResource";
import { invoiceStatusOf } from "../gatepass/invoiceStatus";
import DashboardSkeleton from "./DashboardSkeleton";
import WeekChart from "./WeekChart";
import YourPages from "./YourPages";

function Stat({ label, value, hint, to, tone }) {
  return (
    <Link to={to} className={`stat ${tone ?? ""}`}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      <span className="stat-hint">{hint}</span>
    </Link>
  );
}

/** Today's count set against yesterday's, in words. */
function sinceYesterday(daily) {
  const gap = daily.at(-1).count - (daily.at(-2)?.count ?? 0);
  if (gap === 0) return "Same as yesterday";
  return `${Math.abs(gap)} ${gap > 0 ? "more" : "fewer"} than yesterday`;
}

export default function Dashboard() {
  const access = useAccess();
  const navigate = useNavigate();
  const { data, error, loading, reload } = useResource(
    "dashboard",
    fetchDashboard,
  );

  // Links go to whatever address the page has for this role.
  const pathOf = (key) => access.pages.find((p) => p.key === key)?.path;
  const entries = pathOf("gatepass.entries");
  const users = pathOf("users.list");
  const passes = data?.gatePasses;
  const today = passes?.daily.at(-1).date;
  const dayLink = (day) => `${entries}?from=${day}&to=${day}`;
  const shortcuts = access.pages.filter((page) => page.description);
  const expectsData = !!(entries || users);

  return (
    <div className="dash-page">
      <header className="dash-header">
        <div>
          <h2>Welcome, {access.name}</h2>
          <p>
            {formatDate(new Date())} · {access.roleName}
          </p>
        </div>
        {expectsData && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={reload}
          >
            Refresh
          </button>
        )}
      </header>

      {error && (
        <div className="page-banner page-banner-error dash-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={reload}
          >
            Try again
          </button>
        </div>
      )}

      {loading && expectsData && (
        <DashboardSkeleton entries={!!entries} users={!!users} />
      )}

      {(passes || data?.users) && (
        <div className="stat-row">
          {passes && (
            <>
              <Stat
                label="Today"
                value={passes.today}
                hint={sinceYesterday(passes.daily)}
                to={dayLink(today)}
              />
              <Stat
                label="Last 7 days"
                value={passes.last7Days}
                hint={
                  passes.last7Days ?
                    `About ${Math.max(1, Math.round(passes.last7Days / 7))} a day`
                  : "None this week"
                }
                to={`${entries}?from=${passes.daily[0].date}&to=${today}`}
              />
              <Stat
                label="Waiting for invoice"
                value={passes.awaitingInvoice}
                hint={
                  passes.awaitingInvoice ?
                    "Details still to be entered"
                  : "All entered"
                }
                to={`${entries}?pending=1`}
                tone={passes.awaitingInvoice ? "attention" : ""}
              />
              <Stat
                label="Not tagged"
                value={passes.pendingReview}
                hint={
                  passes.pendingReview ?
                    "Invoice entered, not in BUSY"
                  : "All entered ones are tagged"
                }
                to={`${entries}?pending=review`}
                tone={passes.pendingReview ? "attention" : ""}
              />
              <Stat
                label="All gate passes"
                value={passes.total}
                hint="Saved so far"
                to={entries}
              />
            </>
          )}
          {data?.users && (
            <Stat
              label="Active users"
              value={data.users.active}
              hint={`${data.users.guards} ${data.users.guards === 1 ? "guard" : "guards"}`}
              to={users}
            />
          )}
        </div>
      )}

      {passes && (
        <div className="dash-columns">
          <section className="dash-panel" aria-labelledby="dash-week">
            <h3 id="dash-week">Gate passes, last 7 days</h3>
            {passes.last7Days === 0 ?
              <p className="dash-empty-box">
                No gate passes in the last 7 days.
              </p>
            : <WeekChart
                days={passes.daily}
                onSelect={(day) => navigate(dayLink(day))}
              />
            }
          </section>

          <section className="dash-panel" aria-labelledby="dash-recent">
            <div className="dash-panel-head">
              <h3 id="dash-recent">Recent gate passes</h3>
              <Link to={entries} className="btn btn-link">
                View all
              </Link>
            </div>
            {passes.recent.length === 0 && (
              <p className="dash-empty">No gate passes yet.</p>
            )}
            <ul className="dash-recent">
              {passes.recent.map((pass) => (
                <li key={pass.gatePassId}>
                  <Link
                    to={`/gatepass/detail/${pass.gatePassId}`}
                    state={{ from: pathOf("dashboard") }}
                  >
                    <span className="mono">{pass.gatePassNo}</span>
                    <span className="dash-recent-meta">
                      {pass.guardName} · {formatDate(pass.createdAt)}
                    </span>
                    <span
                      className={`status-badge ${invoiceStatusOf(pass.invoiceStatus).tone}`}
                    >
                      {invoiceStatusOf(pass.invoiceStatus).label}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {shortcuts.length > 0 && <YourPages pages={shortcuts} />}
    </div>
  );
}
