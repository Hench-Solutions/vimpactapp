import { Link, useNavigate } from "react-router-dom";

import { CardSkeleton } from "../../components/LoadingState";
import { useAccess } from "../../lib/access";
import { fetchDashboard } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { useResource } from "../../lib/useResource";
import WeekChart from "./WeekChart";

function Stat({ label, value, hint, to, tone }) {
  return (
    <Link to={to} className={`stat ${tone ?? ""}`}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      <span className="stat-hint">{hint}</span>
    </Link>
  );
}

function StatSkeletons() {
  return (
    <div className="stat-row" aria-busy="true" aria-label="Loading figures">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="stat">
          <span className="skel skel-td short" />
          <span className="skel skel-td" style={{ width: "40%", height: 26 }} />
          <span className="skel skel-td" />
        </div>
      ))}
    </div>
  );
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
        <>
          <StatSkeletons />
          {entries && (
            <div className="dash-columns">
              <CardSkeleton lines={6} tall />
              <CardSkeleton lines={6} tall />
            </div>
          )}
        </>
      )}

      {(passes || data?.users) && (
        <div className="stat-row">
          {passes && (
            <>
              <Stat
                label="Today"
                value={passes.today}
                hint="Gate passes captured"
                to={dayLink(today)}
              />
              <Stat
                label="Last 7 days"
                value={passes.last7Days}
                hint="Including today"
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
            <WeekChart
              days={passes.daily}
              onSelect={(day) => navigate(dayLink(day))}
            />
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
                      className={`status-badge ${pass.invoiceNo ? "good" : "warn"}`}
                    >
                      {pass.invoiceNo ? "Entered" : "Pending"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {shortcuts.length > 0 && (
        <section aria-labelledby="dash-pages">
          <h3 id="dash-pages" className="dash-section-title">
            Your pages
          </h3>
          <div className="dash-grid">
            {shortcuts.map((page) => (
              <Link
                key={page.key}
                to={page.path}
                className={`dash-card ${page.comingSoon ? "soon" : ""}`}
              >
                <span className="dash-card-label">
                  {page.title}
                  {page.comingSoon && <em>Soon</em>}
                </span>
                <span className="dash-card-hint">{page.description}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
