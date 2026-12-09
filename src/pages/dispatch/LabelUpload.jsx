import Select from "../../components/ui/Select";
import { downloadTemplate, LABEL_HEADERS } from "../../lib/labelExcel";
import { period } from "../uploads/uploadFormat";

export default function LabelUpload({
  file,
  reading,
  dragOver,
  setDragOver,
  inputRef,
  handleFile,
  error,
  uploads,
  chooseUpload,
}) {
  return (
    <>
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
          <h3>Upload sales Excel</h3>
          <p>
            BUSY "List of Sales Vouchers" export with <b>PO NUMBER</b>,{" "}
            <b>Docket No / Gr No</b>, <b>TRANSPORTER</b>, <b>Sku Code</b> and{" "}
            <b>CASE / BOX</b>. Drag the file here or choose it.
          </p>
          {file && (
            <p className="lbl-file-name">
              Loaded: <b>{file.name}</b>
            </p>
          )}
          {file?.replaced > 0 && (
            <p className="lbl-file-name">
              {file.replaced} line(s) were left out because a later upload
              replaced them.
            </p>
          )}
          {uploads.error && <p role="alert">{uploads.error}</p>}
        </div>
        <div className="lbl-upload-actions">
          {uploads.data?.length > 0 && (
            <Select
              label="Saved invoice upload"
              placeholder="Use a saved invoice upload"
              value={file?.dumpId ?? ""}
              options={uploads.data.map((u) => ({
                value: u.DumpId,
                label: `#${u.DumpId} · ${u.FileName} (${period({ periodFrom: u.PeriodFrom, periodTo: u.PeriodTo })})`,
              }))}
              onChange={chooseUpload}
              disabled={reading}
            />
          )}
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

      {error && (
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
