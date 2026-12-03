import { useRef, useState } from "react";

import Select from "../../components/ui/Select";
import { uploadDataFile } from "../../lib/api";
import { fileProblem } from "./uploadFormat";
import { refreshUploads } from "./useUploadActions";

/** Choose a type, then a file: by button or by dropping it here. */
export default function UploadPanel({ types, onStarted }) {
  const [typeKey, setTypeKey] = useState("");
  const [sending, setSending] = useState("");
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef(null);
  const type = types.find((t) => t.key === typeKey);
  const ready = !!type?.available && !sending;

  async function send(file) {
    if (!file || !ready) return;
    const problem = fileProblem(file);
    setError(problem);
    if (problem) return;
    setSending(file.name);
    try {
      await uploadDataFile(typeKey, file, refreshUploads);
      onStarted();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending("");
      refreshUploads();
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
          }}
        />
      </div>
      <p className="upl-hint">
        {sending ?
          `Sending ${sending}. Keep this tab open until it is processing.`
        : !type ?
          "Choose what you are uploading, then choose or drop the Excel file."
        : !type.available ?
          `${type.label} files cannot be uploaded yet: ${type.note.toLowerCase()}.`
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
