import Pagination from "../../components/ui/Pagination";
import SortHeading from "../../components/ui/SortHeading";
import TableTools from "../../components/ui/TableTools";

export default function LabelTable({
  setTablePage,
  printSelected,
  summary,
  printJob,
  allVisibleSelected,
  toggleAllVisible,
  selectableVisible,
  visibleRows,
  shown,
  rangeById,
  previewRow,
  setPreviewId,
  selected,
  toggleRow,
  ranges,
  setRange,
  pageSize,
  setPageSize,
  sort,
  sortBy,
}) {
  const order = { sort, onSort: sortBy };
  return (
    <div className="lbl-rows">
      <TableTools count={visibleRows.length} noun="item">
        <button
          type="button"
          className="btn btn-primary"
          onClick={printSelected}
          disabled={!summary.labels || !!printJob}
        >
          Print {summary.labels} label{summary.labels === 1 ? "" : "s"}
        </button>
      </TableTools>

      <div className="table-wrap lbl-table-wrap">
        <table className="data-table lbl-table">
          <thead>
            <tr>
              <th className="col-check">
                <input
                  type="checkbox"
                  aria-label="Select all"
                  checked={allVisibleSelected}
                  onChange={toggleAllVisible}
                  disabled={!selectableVisible.length}
                />
              </th>
              <th className="col-no">#</th>
              <SortHeading name="bill" className="col-bill" {...order}>
                Invoice / Party
              </SortHeading>
              <SortHeading name="item" {...order}>
                Item
              </SortHeading>
              <SortHeading name="fsn" className="col-fsn" {...order}>
                Sku Code (FSN)
              </SortHeading>
              <SortHeading name="po" className="col-po" {...order}>
                PO / Docket / Transporter
              </SortHeading>
              <SortHeading name="boxes" className="col-boxes" {...order}>
                Boxes
              </SortHeading>
              <th className="col-range">Print box no.</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.length === 0 && (
              <tr>
                <td colSpan={8} className="table-empty">
                  No rows match the search.
                </td>
              </tr>
            )}
            {shown.rows.map((row, n) => {
              const range = rangeById[row.id];
              const bad = row.errors.length > 0;
              return (
                <tr
                  key={row.id}
                  className={`${bad ? "row-error" : ""} ${previewRow?.id === row.id ? "row-preview" : ""}`}
                  onClick={() => !bad && setPreviewId(row.id)}
                >
                  <td
                    className="col-check"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      aria-label={`Select ${row.bill} ${row.item}`}
                      checked={selected.has(row.id)}
                      disabled={bad}
                      onChange={() => toggleRow(row.id)}
                    />
                  </td>
                  <td className="col-no">{shown.start + n + 1}</td>
                  <td className="col-bill">
                    <div className="mono">{row.bill}</div>
                    {row.party && (
                      <div className="lbl-muted lbl-party-cell">
                        {row.party}
                      </div>
                    )}
                  </td>
                  <td>
                    <div className="lbl-cell-item">{row.item}</div>
                    {bad && (
                      <div className="lbl-cell-error">
                        Missing: {row.errors.join(", ")} (Excel row{" "}
                        {row.excelRow})
                      </div>
                    )}
                  </td>
                  <td className="mono col-fsn">{row.fsn || "—"}</td>
                  <td className="mono col-po">
                    <div>{row.po || "—"}</div>
                    <div className="lbl-muted">{row.docket || "—"}</div>
                    {row.transporter && (
                      <div className="lbl-muted lbl-transporter">
                        {row.transporter}
                      </div>
                    )}
                  </td>
                  <td className="col-boxes">{row.boxes || "—"}</td>
                  <td
                    className="col-range"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {range ?
                      <div
                        className={`lbl-range ${range.valid ? "" : "invalid"}`}
                      >
                        <input
                          type="number"
                          min={range.min}
                          max={range.max}
                          placeholder={range.min}
                          value={ranges[row.id]?.from ?? ""}
                          onChange={(e) =>
                            setRange(row.id, "from", e.target.value)
                          }
                          aria-label="From box"
                        />
                        <span>to</span>
                        <input
                          type="number"
                          min={range.min}
                          max={range.max}
                          placeholder={range.max}
                          value={ranges[row.id]?.to ?? ""}
                          onChange={(e) =>
                            setRange(row.id, "to", e.target.value)
                          }
                          aria-label="To box"
                        />
                      </div>
                    : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pagination
        page={shown.page}
        pageSize={pageSize}
        total={visibleRows.length}
        onPage={setTablePage}
        onPageSize={(size) => {
          setPageSize(size);
          setTablePage(1);
        }}
      />
    </div>
  );
}
