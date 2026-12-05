import { Link } from "react-router-dom";

import { Bone } from "../../components/LoadingState";
import { cellText } from "./uploadFormat";

const NUMERIC = new Set(["money", "qty", "decimal"]);

/**
 * Columns before the file's own: the upload a row came from (search across
 * uploads), and the sheet's row number (not for one-row-per-invoice views).
 */
const leadHeadings = ({ grouped, showUpload }) => [
  ...(showUpload ? ["Upload"] : []),
  ...(grouped ? [] : ["Excel row"]),
];

function Head({ columns, ...view }) {
  return (
    <thead>
      <tr>
        {leadHeadings(view).map((heading) => (
          <th key={heading}>{heading}</th>
        ))}
        {columns.map((c) => (
          <th key={c.name} className={NUMERIC.has(c.kind) ? "num" : ""}>
            {c.heading}
          </th>
        ))}
      </tr>
    </thead>
  );
}

const Replaced = ({ by }) =>
  by ? <div className="upl-replaced-by">Replaced by #{by}</div> : null;

function Cell({ row, column, grouped, onOpen, first }) {
  const value = row[column.name];
  // In the invoice view the bill number opens the invoice's items.
  if (grouped && first)
    return (
      <td>
        <button
          type="button"
          className="btn btn-link upl-open"
          onClick={() => onOpen(row)}
        >
          {value}
        </button>
        <Replaced by={row.ReplacedBy} />
      </td>
    );
  return (
    <td className={NUMERIC.has(column.kind) ? "num" : ""}>
      {column.kind === "long" && value ?
        <div className="upl-long">{value}</div>
      : cellText(value, column.kind)}
    </td>
  );
}

/**
 * Saved rows as the sheet had them, or one row per invoice when `grouped`.
 * The table scrolls both ways inside the page, with its headings in view.
 */
export default function RowsTable({
  columns,
  items,
  grouped = false,
  showUpload = false,
  onOpen,
  label,
  emptyText = "No rows match the search.",
}) {
  const view = { grouped, showUpload };
  return (
    <div
      className="table-wrap upl-rows-wrap"
      tabIndex={0}
      role="region"
      aria-label={label}
    >
      <table className="data-table upl-rows">
        <Head columns={columns} {...view} />
        <tbody>
          {items.length === 0 && (
            <tr>
              <td
                colSpan={columns.length + leadHeadings(view).length}
                className="table-empty"
              >
                {emptyText}
              </td>
            </tr>
          )}
          {items.map((row) => (
            <tr
              key={
                grouped ? `${row.DumpId}:${row[columns[0].name]}` : row.RowId
              }
              className={row.ReplacedBy ? "upl-replaced" : undefined}
            >
              {showUpload && (
                <td>
                  <Link to={`/data-uploads/${row.DumpId}`}>#{row.DumpId}</Link>
                </td>
              )}
              {!grouped && (
                <td>
                  {row.ExcelRow}
                  <Replaced by={row.ReplacedBy} />
                </td>
              )}
              {columns.map((c, i) => (
                <Cell
                  key={c.name}
                  row={row}
                  column={c}
                  grouped={grouped}
                  onOpen={onOpen}
                  first={i === 0}
                />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The same table while rows load, with the real headings. */
export function RowsSkeleton({ columns, rows, grouped, showUpload }) {
  const view = { grouped, showUpload };
  return (
    <div aria-busy="true" aria-label="Loading rows">
      <div className="table-wrap upl-rows-wrap">
        <table className="data-table upl-rows data-table-skeleton">
          <Head columns={columns} {...view} />
          <tbody>
            {Array.from({ length: rows }, (_, row) => (
              <tr key={row}>
                {leadHeadings(view).map((heading) => (
                  <td key={heading}>
                    <Bone width={24} line />
                  </td>
                ))}
                {columns.map((c) => (
                  <td key={c.name}>
                    <Bone width={64} line />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="pagination">
        <p className="pagination-count">
          <Bone width={130} line />
        </p>
        <Bone width={170} height="var(--control-height-sm)" />
        <Bone width={190} height="var(--control-height-sm)" />
      </div>
    </div>
  );
}
