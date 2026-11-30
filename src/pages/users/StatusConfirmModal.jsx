import { useState } from "react";

import { setUserActive } from "../../lib/api";
import { roleName, usesGuardApp } from "./userRoles";

export default function StatusConfirmModal({ user, roles, onCancel, onDone }) {
  const activating = !user.isActive;
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function confirm() {
    setError("");
    setSaving(true);
    try {
      await setUserActive(user.userId, activating);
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
        <h3>{activating ? "Activate user?" : "Deactivate user?"}</h3>
        <p className="tag-modal-sub">
          <b>{user.name}</b> ({roleName(roles, user.role)}, {user.mobile})
        </p>
        <p className="user-status-note">
          {activating ?
            "They will be able to log in again."
          : usesGuardApp(roles, user.role) ?
            "They will not be able to log in to the Guard app, and an open session stops working immediately. Their gate passes are kept."
          : "They will not be able to log in to Vimpact App. Their records are kept."
          }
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
            className={activating ? "btn btn-primary" : "btn btn-danger"}
            onClick={confirm}
            disabled={saving}
          >
            {saving ?
              "Saving…"
            : activating ?
              "Activate"
            : "Deactivate"}
          </button>
        </div>
      </div>
    </div>
  );
}
