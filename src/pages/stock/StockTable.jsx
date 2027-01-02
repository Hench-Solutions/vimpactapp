import SortHeading from "../../components/ui/SortHeading";
import { fileDate } from "../uploads/uploadFormat";
import Quantity from "./Quantity";
import { COLUMNS } from "./stockColumns";

/**
 * Stock entries as a table, and as cards on a narrow screen.
 * start: rows on earlier pages. action: a row's button, if the user has one.
 */
export default function StockTable({
  rows,
  start,
  sort,
  onSort,
  action,
  rowClass = () => "",
}) {
  return (
    <>
      <div className="table-wrap table-desktop table-scroll">
        <table className="data-table table-auto stock-table">
          <thead>
            <tr>
              <th>#</th>
              {COLUMNS.map(({ heading, cell }) => (
                <SortHeading
                  key={heading}
                  name={heading}
                  sort={sort}
                  onSort={onSort}
                  className={cell}
                >
                  {heading}
                </SortHeading>
              ))}
              {action && <th className="stock-act">Action</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={row.countId} className={rowClass(row)}>
                <td className="stock-index">{start + i + 1}</td>
                {COLUMNS.map((column) => (
                  <td key={column.heading} className={column.cell}>
                    {column.show(row)}
                  </td>
                ))}
                {action && <td className="stock-act">{action(row)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mobile-card-list">
        {rows.map((row, i) => (
          <article
            className={`mobile-card stock-card ${rowClass(row)}`}
            key={row.countId}
          >
            <div className="mobile-card-top">
              <span className="mobile-card-index">#{start + i + 1}</span>
              <div>
                <strong className="mobile-card-id">{row.itemName}</strong>
                <small>{row.groupName}</small>
              </div>
            </div>
            <Quantity row={row} />
            <div className="stock-card-foot">
              <small>
                {fileDate(row.countDate)} · {row.countNo} · {row.submittedBy}
              </small>
              {action?.(row)}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
