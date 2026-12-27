import { TagIcon } from "../../components/Icons";
import DatePicker from "../../components/ui/DatePicker";
import EmptyState from "../../components/ui/EmptyState";
import { downloadTemplate, LABEL_HEADERS } from "../../lib/labelExcel";

export default function LabelUpload({
  file,
  reading,
  dragOver,
  setDragOver,
  inputRef,
  handleFile,
  error,
  dates,
  setDates,
  findInvoices,
  saved,
  search,
  setSearch,
  reset,
}) {
  return (
    <>
      <section className="lbl-find" aria-label="Find saved invoices">
        <div>
          <h3>Find invoices by date</h3>
          <p>
            Choose the invoice dates and press Generate. Invoices from every
            saved sales Excel in those dates are loaded for printing.
          </p>
          {!dates.from && !dates.to && (
            <small className="lbl-find-hint">Choose at least one date.</small>
          )}
        </div>
        {/* No form: Enter in the search box must not replace a loaded file. */}
        <div className="lbl-find-form">
          <label className="lbl-search toolbar-field">
            <span>Search</span>
            <input
              type="search"
              placeholder="Invoice, party, item, Sku code, PO, docket or transporter"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <div className="toolbar-field">
            <span>Invoice date from</span>
            <DatePicker
              label="Invoice date from"
              value={dates.from}
              max={dates.to || undefined}
              onChange={(from) => setDates({ ...dates, from })}
            />
          </div>
          <div className="toolbar-field">
            <span>Invoice date to</span>
            <DatePicker
              label="Invoice date to"
              value={dates.to}
              min={dates.from || undefined}
              onChange={(to) => setDates({ ...dates, to })}
            />
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={reading || (!dates.from && !dates.to)}
            onClick={findInvoices}
          >
            {reading ? "Generating…" : "Generate"}
          </button>
          <button type="button" className="btn btn-secondary" onClick={reset}>
            Reset
          </button>
        </div>
      </section>

      {/* Upload */}
      <section
        className={`lbl-upload ${dragOver ? "drag" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFile(e.dataTransfer.files?.[0]);
        }}
      >
        <div>
          <h3>Or upload a sales Excel</h3>
          <p>
            BUSY "List of Sales Vouchers" export with <b>PO NUMBER</b>,{" "}
            <b>Docket No / Gr No</b>, <b>TRANSPORTER</b>, <b>Sku Code</b> and{" "}
            <b>CASE / BOX</b>. Drag the file here or choose it; it is also saved
            for invoice reconciliation.
          </p>
          {file && (
            <p className="lbl-file-name">
              Loaded: <b>{file.name}</b>
            </p>
          )}
          {saved && (
            <p
              className={`lbl-file-name ${saved.ok === false ? "lbl-saved-bad" : ""}`}
              role="status"
            >
              {saved.message}
            </p>
          )}
        </div>
        <div className="lbl-upload-actions">
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls"
            hidden
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => inputRef.current?.click()}
            disabled={reading}
          >
            {reading ?
              "Reading…"
            : file ?
              "Choose another file"
            : "Choose Excel file"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={downloadTemplate}
          >
            Download blank template
          </button>
        </div>
      </section>

      {error?.empty && (
        <EmptyState
          icon={<TagIcon size={26} />}
          title="No saved invoices in these dates"
          hint="Try other dates, or upload a sales Excel above to load its invoices for printing."
        />
      )}
      {error && !error.empty && (
        <div className="page-banner page-banner-error lbl-reject" role="alert">
          <b>
            {error.fromUpload ? "Not loaded" : "File rejected"}
            {error.fileName ? `: ${error.fileName}` : ""}
          </b>
          <p>{error.message}</p>
          {error.details.length > 0 && (
            <ul>
              {error.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
          {!error.fromUpload && (
            <p className="lbl-reject-hint">
              Upload the BUSY "List of Sales Vouchers" export with these columns
              in this order:{" "}
              <span className="mono">{LABEL_HEADERS.join(" | ")}</span>
            </p>
          )}
        </div>
      )}
    </>
  );
}
