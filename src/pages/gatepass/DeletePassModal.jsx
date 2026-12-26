import { useState } from "react";

import { deleteGatePass } from "../../lib/api";

export default function DeletePassModal({ pass, onCancel, onDone }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function confirm(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await deleteGatePass(pass.gatePassId, reason.trim());
      onDone();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="tag-modal-overlay" onClick={saving ? undefined : onCancel}>
      <form
        className="tag-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-pass"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && !saving && onCancel()}
        onSubmit={confirm}
      >
        <h3 id="delete-pass">Delete gate pass {pass.gatePassNo}?</h3>
        <p className="tag-modal-sub">
          {[pass.vendorName, pass.invoiceNo && `Invoice ${pass.invoiceNo}`]
            .filter(Boolean)
            .join(" · ") || "No invoice entered yet"}
        </p>
        <p className="user-status-note">
          It will no longer be shown here or in the guard app. The record, its
          photos, your name and the reason are kept.
        </p>
        <label className="login-field">
          <span>Reason for deleting</span>
          <textarea
            className="control"
            rows={3}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="For example: entered twice"
            required
            autoFocus
          />
        </label>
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
            type="submit"
            className="btn btn-danger"
            disabled={saving || !reason.trim()}
          >
            {saving ? "Deleting…" : "Delete"}
          </button>
        </div>
      </form>
    </div>
  );
}
