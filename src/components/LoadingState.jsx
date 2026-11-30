/**
 * Placeholders. They are built with the loaded page's own layout classes and
 * keep its fixed text (headings, column names, field labels), so only the data
 * is missing and nothing moves when it arrives.
 */

/** A grey bar. `line` sits inside a line of text without changing its height. */
export function Bone({ width, height, line = false }) {
  return (
    <span
      className={`skel ${line ? "skel-line" : ""}`}
      style={{ width, height }}
      aria-hidden="true"
    />
  );
}

const SMALL_CONTROL = "var(--control-height-sm)";
const CELL_WIDTHS = [72, 56, 64, 48];

/** A table (desktop) or cards (phone), then the page controls. */
export function ListSkeleton({ headings, cardLabels, rows = 10 }) {
  return (
    <div className="skel-block" aria-busy="true" aria-label="Loading">
      <div className="table-wrap table-desktop table-scroll">
        <table className="data-table table-auto data-table-skeleton">
          <thead>
            <tr>
              {headings.map((heading) => (
                <th key={heading}>{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }, (_, row) => (
              <tr key={row}>
                {headings.map((heading, column) => (
                  <td key={heading}>
                    {column === headings.length - 1 ?
                      // The row's button gives real rows their height.
                      <Bone width={60} height={SMALL_CONTROL} />
                    : <Bone
                        width={
                          column === 0 ? 18 : (
                            CELL_WIDTHS[(row + column) % CELL_WIDTHS.length]
                          )
                        }
                      />
                    }
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mobile-card-list">
        {Array.from({ length: 3 }, (_, card) => (
          <article className="mobile-card" key={card}>
            <div className="mobile-card-top skel-spread">
              <Bone width={120} height={18} />
              <Bone width={72} height={22} />
            </div>
            <dl className="mobile-card-meta">
              {cardLabels.map((label) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    <Bone width="70%" line />
                  </dd>
                </div>
              ))}
            </dl>
            <Bone height={SMALL_CONTROL} />
          </article>
        ))}
      </div>

      <div className="pagination">
        <p className="pagination-count">
          <Bone width={130} line />
        </p>
        <Bone width={170} height={SMALL_CONTROL} />
        <Bone width={190} height={SMALL_CONTROL} />
      </div>
    </div>
  );
}

function CardSkeleton({ lines }) {
  return (
    <div className="card-skel">
      {Array.from({ length: lines }, (_, i) => (
        <span
          key={i}
          className={`skel skel-td ${i % 3 === 0 ? "short" : ""}`}
        />
      ))}
    </div>
  );
}

/** For when the page itself is not known yet. */
export function PageSkeleton() {
  return (
    <div className="page-skel" aria-busy="true" aria-label="Loading">
      <CardSkeleton lines={3} />
      <CardSkeleton lines={6} />
    </div>
  );
}
