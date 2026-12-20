import { useCallback, useEffect, useState } from "react";

import { fetchReportSettings, saveReportSettings } from "../../lib/api";
import { invalidate, useResource } from "../../lib/useResource";
import { statusTone } from "./reconciliationStatus";

// steps: the statuses an invoice moves through, given the typed number of days.
const FIELDS = [
  {
    key: "irnDays",
    label: "Waiting for IRN",
    from: "counted from the invoice date",
    max: 11,
    steps: (n) => [
      ["Awaiting IRN", `0–${n} days`],
      ["IRN Pending", `${n + 1}–12 days`],
      ["IRN missing (> 12 days)", "13+ days"],
    ],
  },
  {
    key: "paymentDays",
    label: "Waiting for payment",
    from: "counted from the IRN date",
    max: 365,
    steps: (n) => [
      ["Awaiting payment", `0–${n} days`],
      ["Payment Due", `${n + 1}+ days`],
    ],
  },
];

/** What the typed number means: each status and the days it covers. */
function Steps({ field, value }) {
  const days = Number(value);
  if (!Number.isInteger(days) || days < 1 || days > field.max)
    return (
      <p className="day-note">Enter a whole number from 1 to {field.max}.</p>
    );
  return (
    <ol className="day-steps">
      {field.steps(days).map(([status, range]) => (
        <li key={status}>
          <span className={`status-badge ${statusTone(status)}`}>{status}</span>
          <small>{range}</small>
        </li>
      ))}
    </ol>
  );
}

/** The two day limits of the report, for everyone who uses it. */
export default function DaySettings({ onClose, onSaved }) {
  const { data, error, loading } = useResource(
    "report-settings",
    fetchReportSettings,
    { freshMs: 0 },
  );
  // Only what was typed; the rest shows what is saved.
  const [typed, setTyped] = useState({});
  const [problem, setProblem] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const close = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  const value = (key) => typed[key] ?? data?.[key] ?? "";
  const focus = useCallback((input) => input?.focus(), []);

  async function save(e) {
    e.preventDefault();
    setProblem("");
    setSaving(true);
    try {
      await saveReportSettings(
        Object.fromEntries(FIELDS.map((f) => [f.key, Number(value(f.key))])),
      );
      invalidate("report-settings");
      invalidate("recon-working");
      onSaved();
    } catch (err) {
      setProblem(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="tag-modal-overlay" onClick={onClose}>
      <form
        className="tag-modal recon-settings"
        role="dialog"
        aria-modal="true"
        aria-labelledby="day-settings"
        onClick={(e) => e.stopPropagation()}
        onSubmit={save}
      >
        <div>
          <h3 id="day-settings">Day limits</h3>
          <p className="tag-modal-sub">
            When a waiting invoice moves to the next status.
          </p>
        </div>
        {[error, problem].filter(Boolean).map((message) => (
          <p
            key={message}
            className="page-banner page-banner-error"
            role="alert"
          >
            {message}
          </p>
        ))}
        {loading && <p role="status">Loading…</p>}
        {data &&
          FIELDS.map((f, i) => (
            <div key={f.key} className="day-field">
              <label>
                <span>
                  <b>{f.label}</b>
                  <small>{f.from}</small>
                </span>
                <span className="day-input">
                  <input
                    ref={i === 0 ? focus : undefined}
                    className="control"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max={f.max}
                    step="1"
                    required
                    value={value(f.key)}
                    onChange={(e) =>
                      setTyped({ ...typed, [f.key]: e.target.value })
                    }
                  />
                  days
                </span>
              </label>
              <Steps field={f} value={value(f.key)} />
            </div>
          ))}
        <div className="tag-modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={!data || saving}
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
