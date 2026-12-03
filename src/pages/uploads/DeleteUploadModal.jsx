import { useState } from "react";

import { deleteUpload } from "../../lib/api";

export default function DeleteUploadModal({ upload, onCancel, onDone }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function confirm() {
    setError("");
    setSaving(true);
    try {
      await deleteUpload(upload.dumpId);
      onDone();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="tag-modal-overlay" onClick={saving ? undefined : onCancel}>
      <div
        className="tag-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-upload"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="delete-upload">Delete upload #{upload.dumpId}?</h3>
        <p className="tag-modal-sub upl-name">
          <b>{upload.fileName}</b> ({upload.typeLabel})
        </p>
        <p className="user-status-note">
          It and its rows will no longer be shown. A record of who uploaded and
          who deleted it is kept, with the file.
        </p>
        {error && (
          <p className="page-banner page-banner-error" role="alert">
            {error}
          </p>
        )}
        <div className="tag-modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={confirm}
            disabled={saving}
          >
            {saving ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}
