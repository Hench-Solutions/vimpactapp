import { useState } from "react";

import { setGuardPin } from "../../lib/api";

export default function ResetPinModal({ user, onCancel, onDone }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [pin, setPin] = useState("");

  async function confirm(e) {
    e.preventDefault();
    if (pin.length !== 4) return setError("Enter a 4-digit PIN.");
    setError("");
    setSaving(true);
    try {
      await setGuardPin(user.userId, pin);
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
        <h3>Set PIN</h3>
        <p className="tag-modal-sub">
          <b>{user.name}</b> ({user.mobile})
        </p>
        <p className="user-status-note">
          Tell the guard the new PIN. This also unlocks the account after too
          many wrong tries.
        </p>

        <form onSubmit={confirm}>
          <label className="login-field">
            <span>New 4-digit PIN</span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              autoFocus
            />
          </label>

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
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving…" : "Set PIN"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
