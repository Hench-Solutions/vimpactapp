export function TableSkeleton({ columns = 6, rows = 5 }) {
  return (
    <div
      className="table-wrap table-desktop"
      aria-busy="true"
      aria-label="Loading"
    >
      <table className="data-table data-table-skeleton">
        <thead>
          <tr>
            {Array.from({ length: columns }, (_, i) => (
              <th key={i}>
                <span className="skel skel-th" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, r) => (
            <tr key={r}>
              {Array.from({ length: columns }, (_, c) => (
                <td key={c}>
                  <span className={`skel skel-td ${c === 0 ? "short" : ""}`} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function MobileCardSkeleton({ cards = 3 }) {
  return (
    <div className="mobile-card-list" aria-busy="true" aria-label="Loading">
      {Array.from({ length: cards }, (_, i) => (
        <article className="mobile-card mobile-card-skel" key={i}>
          <span className="skel skel-td" style={{ width: "40%" }} />
          <span className="skel skel-td" style={{ width: "70%" }} />
          <span className="skel skel-td short" />
        </article>
      ))}
    </div>
  );
}

/** Placeholder lines in the shape of a card, for anything that is not a table. */
export function CardSkeleton({ lines = 4, tall = false }) {
  return (
    <div
      className={`card-skel ${tall ? "tall" : ""}`}
      aria-busy="true"
      aria-label="Loading"
    >
      {Array.from({ length: lines }, (_, i) => (
        <span
          key={i}
          className={`skel skel-td ${i % 3 === 0 ? "short" : ""}`}
        />
      ))}
    </div>
  );
}

/** A page with a card or two still on the way. */
export function PageSkeleton() {
  return (
    <div className="page-skel">
      <CardSkeleton lines={3} />
      <CardSkeleton lines={6} />
    </div>
  );
}
