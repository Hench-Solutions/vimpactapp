import { Bone } from "../../components/LoadingState";

const PASS_FIGURES = [
  "Today",
  "Last 7 days",
  "Waiting for invoice",
  "Pending review",
  "All gate passes",
];
const BAR_HEIGHTS = [35, 60, 20, 80, 40, 95, 55];

/** The figures and panels this role will get, with the numbers still blank. */
export default function DashboardSkeleton({ entries, users }) {
  const figures = [
    ...(entries ? PASS_FIGURES : []),
    ...(users ? ["Active users"] : []),
  ];

  return (
    <>
      <div className="stat-row" aria-busy="true" aria-label="Loading figures">
        {figures.map((label) => (
          <div key={label} className="stat">
            <span className="stat-label">{label}</span>
            <span className="stat-value">
              <Bone width={48} line />
            </span>
            <span className="stat-hint">
              <Bone width="70%" line />
            </span>
          </div>
        ))}
      </div>

      {entries && (
        <div className="dash-columns" aria-busy="true" aria-label="Loading">
          <section className="dash-panel">
            <h3>Gate passes, last 7 days</h3>
            <ol className="week-chart">
              {BAR_HEIGHTS.map((height) => (
                <li key={height}>
                  <span className="week-day">
                    <span className="week-plot">
                      <span
                        className="skel skel-bar"
                        style={{ height: `${height}%` }}
                      />
                    </span>
                    <span className="week-label">
                      <Bone width={24} line />
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
          <section className="dash-panel">
            <div className="dash-panel-head">
              <h3>Recent gate passes</h3>
              <span className="btn btn-link" aria-hidden="true">
                &nbsp;
              </span>
            </div>
            <ul className="dash-recent">
              {[0, 1, 2, 3, 4].map((row) => (
                <li key={row}>
                  <a aria-hidden="true">
                    <span className="mono">
                      <Bone width={72} line />
                    </span>
                    <span className="dash-recent-meta">
                      <Bone width={130} line />
                    </span>
                    <Bone width={64} height={22} />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}
