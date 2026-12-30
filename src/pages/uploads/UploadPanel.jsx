import { useRef, useState } from "react";

import Select from "../../components/ui/Select";
import { uploadDataFile } from "../../lib/api";
import { checkFileHeadings } from "./headingCheck";
import { fileProblem } from "./uploadFormat";
import { refreshUploads } from "./useUploadActions";

/** Choose a type, then a file: by button or by dropping it here. */
export default function UploadPanel({ types, onStarted }) {
  const [typeKey, setTypeKey] = useState("");
  const [sending, setSending] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef(null);
  const type = types.find((t) => t.key === typeKey);
  const ready = !!type?.available && !sending;

  async function send(file) {
    if (!file || !ready) return;
    const problem = fileProblem(file);
    setError(problem);
    setSent("");
    if (problem) return;
    setSending(file.name);
    try {
      // A file with the wrong headings is refused here, before it is sent.
      const headings = await checkFileHeadings(file, type, types);
      if (headings) {
        setError([headings.message, ...(headings.details ?? [])].join("\n"));
        return;
      }
      try {
        await uploadDataFile(typeKey, file, refreshUploads);
        setSent(file.name);
        onStarted();
      } finally {
        refreshUploads(); // its status, or its removal if sending failed
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSending("");
    }
  }

  return (
    <section
      className={`upl-panel ${dragOver && ready ? "drag" : ""}`}
      aria-label="Upload a file"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        // Moving over the panel's own contents is not leaving it.
        if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (sending) return;
        if (!type?.available)
          setError(
            "Choose a file type that can be uploaded, then drop the file.",
          );
        else if (e.dataTransfer.files.length > 1)
          setError("Drop one file at a time.");
        else send(e.dataTransfer.files[0]);
      }}
    >
      <div className="toolbar-field upl-type">
        <span>File type</span>
        <Select
          label="File type"
          placeholder="Choose a file type"
          value={typeKey}
          disabled={!!sending}
          options={types.map((t) => ({
            value: t.key,
            label: t.available ? t.label : `${t.label} (${t.note})`,
          }))}
          onChange={(next) => {
            setTypeKey(next);
            setError("");
            setSent("");
          }}
        />
      </div>
      <p className="upl-hint">
        {sending ?
          `Checking and sending ${sending}. Keep this tab open until it is processing.`
        : !type ?
          "Choose what you are uploading, then choose or drop the Excel file."
        : !type.available ?
          `${type.label} files cannot be uploaded yet: ${type.note.toLowerCase()}.`
        : type.key === "stock" ?
          "Choose or drop the Stock Status Excel file. This updates stock masters only; it does not add stock entries."
        : `Choose or drop the ${type.label} Excel file (.xlsx up to 20 MB, or .xls up to 10 MB).`
        }
      </p>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls"
        hidden
        onChange={(e) => {
          const [file] = e.target.files;
          e.target.value = ""; // the same file can be chosen again
          send(file);
        }}
      />
      <button
        type="button"
        className="btn btn-primary"
        disabled={!ready}
        onClick={() => inputRef.current?.click()}
      >
        {sending ? "Uploading…" : "Choose Excel file"}
      </button>
      {sent && (
        <p className="page-banner upl-sent" role="status">
          {sent} was sent. It is being checked and saved; its status is shown
          below.
        </p>
      )}
      {error && (
        <p
          className="page-banner page-banner-error upl-panel-error"
          role="alert"
        >
          {error}
        </p>
      )}
    </section>
  );
}
