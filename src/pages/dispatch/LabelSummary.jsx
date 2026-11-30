export default function LabelSummary({ file, summary }) {
  return (
    <>
      {file.totalCheck && !file.totalCheck.ok && (
        <p className="page-banner page-banner-error">
          The file's Total row does not match its items:{" "}
          {[
            file.totalCheck.boxesFile !== file.totalCheck.boxesTotal &&
              `CASE / BOX adds up to ${file.totalCheck.boxesFile} but Total says ${file.totalCheck.boxesTotal}`,
            Math.abs(file.totalCheck.qtyFile - file.totalCheck.qtyTotal) >=
              0.001 &&
              `Qty adds up to ${file.totalCheck.qtyFile} but Total says ${file.totalCheck.qtyTotal}`,
          ]
            .filter(Boolean)
            .join("; ")}
          . Check the export before printing.
        </p>
      )}
      {!file.totalCheck && (
        <p className="page-banner page-banner-warn">
          No "Total" row found at the end of the sheet, so the file could not be
          checked for missing rows.
        </p>
      )}

      {/* Summary */}
      <div className="lbl-stats">
        <div>
          <span>Invoices</span>
          <b>{summary.invoices}</b>
        </div>
        <div>
          <span>Items (SKU rows)</span>
          <b>{summary.skus}</b>
          {file.returnsSkipped > 0 && (
            <small>{file.returnsSkipped} sales return line(s) skipped</small>
          )}
        </div>
        <div className={summary.errorRows ? "crit" : ""}>
          <span>Rows with missing data</span>
          <b>{summary.errorRows}</b>
        </div>
        <div
          className={
            file.totalCheck ?
              file.totalCheck.ok ?
                "good"
              : "crit"
            : ""
          }
        >
          <span>Total row check</span>
          <b>
            {file.totalCheck ?
              file.totalCheck.ok ?
                `✓ ${file.totalCheck.boxesTotal} boxes`
              : "✗ Mismatch"
            : "—"}
          </b>
        </div>
        <div className="good">
          <span>Labels to print</span>
          <b>{summary.labels}</b>
        </div>
      </div>
    </>
  );
}
