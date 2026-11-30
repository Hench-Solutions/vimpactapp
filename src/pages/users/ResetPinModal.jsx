import { useState } from "react";

import { resetGuardPin } from "../../lib/api";

export default function ResetPinModal({ user, onCancel, onDone }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function confirm() {
    setError("");
    setSaving(true);
    try {
      await resetGuardPin(user.userId);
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
        onClick={(e) => e.stopPropagation()}
      >
        <h3>Reset PIN?</h3>
        <p className="tag-modal-sub">
          <b>{user.name}</b> ({user.mobile})
        </p>
        <p className="user-status-note">
          The guard sets a new PIN at the next sign-in. Do this only when they
          are ready: until then, anyone with this mobile number could set it.
        </p>

        {error && (
          <p className="login-field" style={{ color: "var(--crit)" }}>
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
            className="btn btn-primary"
            onClick={confirm}
            disabled={saving}
          >
            {saving ? "Saving…" : "Reset PIN"}
          </button>
        </div>
      </div>
    </div>
  );
}
