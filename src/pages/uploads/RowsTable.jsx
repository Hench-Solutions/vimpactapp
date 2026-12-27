import { Link } from "react-router-dom";

import { Bone } from "../../components/LoadingState";
import SortHeading from "../../components/ui/SortHeading";
import { cellText } from "./uploadFormat";

const NUMERIC = new Set(["money", "qty", "decimal"]);
/** A receipt voucher's date and number are on its first line only, as in the file. */
const ONCE = new Set(["VoucherDate", "BillNo"]);

/** A receipt voucher is shown as its file is: no column of ours before it. */
const isVoucherSheet = (columns) =>
  columns.some((c) => c.name === "PaidInBank");

const LEAD_KEYS = { Upload: "DumpId", "Excel row": "ExcelRow" };

/**
 * Columns before the file's own: the row's number on screen, the upload it
 * came from (search across uploads), and the sheet's row number (not for
 * one-row-per-invoice views).
 */
const leadHeadings = ({ grouped, showUpload, columns }) => [
  "#",
  ...(showUpload ? ["Upload"] : []),
  ...(grouped || isVoucherSheet(columns) ? [] : ["Excel row"]),
];

/** Without onSort the headings are plain. */
function Head({ sort, onSort, ...view }) {
  const heading = (key, name, text, className) =>
    onSort && name ?
      <SortHeading
        key={key}
        name={name}
        sort={sort}
        onSort={onSort}
        className={className}
      >
        {text}
      </SortHeading>
    : <th key={key} className={className}>
        {text}
      </th>;
  return (
    <thead>
      <tr>
        {leadHeadings(view).map((text) => heading(text, LEAD_KEYS[text], text))}
        {view.columns.map((c) =>
          heading(
            c.name,
            c.sortable !== false && c.name,
            c.heading,
            NUMERIC.has(c.kind) ? "num" : "",
          ),
        )}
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
      : value === "" ?
        null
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
  sort,
  onSort,
  start = 0,
}) {
  const view = { grouped, showUpload, columns };
  const vouchers = isVoucherSheet(columns);
  const again = (row, n) =>
    vouchers &&
    items[n - 1]?.DumpId === row.DumpId &&
    items[n - 1].BillNo === row.BillNo;
  return (
    <div
      className="table-wrap upl-rows-wrap"
      tabIndex={0}
      role="region"
      aria-label={label}
    >
      <table className="data-table upl-rows">
        <Head {...view} sort={sort} onSort={onSort} />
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
          {items.map((row, n) => (
            <tr
              key={
                grouped ? `${row.DumpId}:${row[columns[0].name]}` : row.RowId
              }
              className={row.ReplacedBy ? "upl-replaced" : undefined}
            >
              <td>{start + n + 1}</td>
              {showUpload && (
                <td>
                  <Link to={`/data-uploads/${row.DumpId}`}>#{row.DumpId}</Link>
                </td>
              )}
              {!grouped && !vouchers && (
                <td>
                  {row.ExcelRow}
                  <Replaced by={row.ReplacedBy} />
                </td>
              )}
              {columns.map((c, i) => (
                <Cell
                  key={c.name}
                  row={
                    again(row, n) && ONCE.has(c.name) ?
                      { ...row, [c.name]: "" }
                    : row
                  }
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
  const view = { grouped, showUpload, columns };
  return (
    <div aria-busy="true" aria-label="Loading rows">
      <div className="table-wrap upl-rows-wrap">
        <table className="data-table upl-rows data-table-skeleton">
          <Head {...view} />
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
