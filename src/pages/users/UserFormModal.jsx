import { useState } from "react";

import Select from "../../components/ui/Select";
import { addUser, updateUser } from "../../lib/api";
import { EMPTY_FORM, usesGuardApp } from "./userRoles";

export default function UserFormModal({ initial, roles, onCancel, onSaved }) {
  const isEdit = !!initial;
  const [form, setForm] = useState(
    initial ?
      {
        Name: initial.name,
        Mobile: initial.mobile,
        Role: initial.role,
        GateName: initial.gateName || "",
        Designation: initial.designation || "",
        Email: initial.email || "",
        Username: initial.username || "",
        Password: "",
        Pin: "",
      }
    : EMPTY_FORM,
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const isGuardRole = usesGuardApp(roles, form.Role);
  const canLogin = !!form.Role && !isGuardRole;
  // The password is tied to the username, so a new username needs a new password.
  const renamed = isEdit && form.Username.trim() !== (initial.username || "");

  // A guard new to the job, or with a new mobile, needs a PIN.
  const needsPin =
    isGuardRole &&
    (!isEdit ||
      form.Mobile !== initial.mobile ||
      !usesGuardApp(roles, initial.role));

  function set(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!form.Role) return setError("Choose a role.");
    if (canLogin && !form.Username.trim())
      return setError("Username is required for this role.");
    if (canLogin && !isEdit && !form.Password)
      return setError("Password is required for this role.");
    if (canLogin && renamed && !form.Password.trim())
      return setError(
        "Enter a new password too: the password is tied to the username.",
      );

    if (isGuardRole && (needsPin || form.Pin) && !/^\d{4}$/.test(form.Pin))
      return setError("Enter a 4-digit PIN for this guard.");

    setSaving(true);
    try {
      const payload = {
        Name: form.Name.trim(),
        Mobile: form.Mobile.trim(),
        Role: form.Role,
        GateName: isGuardRole ? form.GateName.trim() || null : null,
        Designation: form.Designation.trim() || null,
        Email: form.Email.trim() || null,
        Username: canLogin ? form.Username.trim() : null,
        // Blank password on edit means "leave unchanged"; on add it's already required above.
        Password: canLogin && form.Password ? form.Password : null,
        Pin: isGuardRole && form.Pin ? form.Pin : null,
      };
      if (isEdit) await updateUser(initial.userId, payload);
      else await addUser(payload);
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="tag-modal-overlay" onClick={onCancel}>
      <div className="tag-modal" onClick={(e) => e.stopPropagation()}>
        <h3>{isEdit ? "Edit User" : "Add User"}</h3>
        <p className="tag-modal-sub">Basic employee information and role.</p>

        <form onSubmit={handleSubmit} noValidate>
          <label className="login-field">
            <span>Name</span>
            <input
              type="text"
              value={form.Name}
              onChange={(e) => set("Name", e.target.value)}
              autoFocus
              required
            />
          </label>

          <label className="login-field">
            <span>Mobile</span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={10}
              value={form.Mobile}
              onChange={(e) => set("Mobile", e.target.value.replace(/\D/g, ""))}
              required
            />
          </label>

          <div className="login-field">
            <span>Role</span>
            <Select
              label="Role"
              placeholder="Choose a role"
              value={form.Role}
              options={roles.map((r) => ({ value: r.key, label: r.name }))}
              onChange={(role) => set("Role", role)}
            />
          </div>

          {isGuardRole && (
            <label className="login-field">
              <span>Gate</span>
              <input
                type="text"
                value={form.GateName}
                onChange={(e) => set("GateName", e.target.value)}
                placeholder="e.g. Gate 1"
              />
            </label>
          )}

          {isGuardRole && (
            <label className="login-field">
              <span>
                4-digit PIN{needsPin ? "" : " (leave blank to keep unchanged)"}
              </span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                value={form.Pin}
                onChange={(e) => set("Pin", e.target.value.replace(/\D/g, ""))}
              />
            </label>
          )}

          <label className="login-field">
            <span>Designation</span>
            <input
              type="text"
              value={form.Designation}
              onChange={(e) => set("Designation", e.target.value)}
              placeholder="Optional"
            />
          </label>

          <label className="login-field">
            <span>Email</span>
            <input
              type="email"
              value={form.Email}
              onChange={(e) => set("Email", e.target.value)}
              placeholder="Optional"
            />
          </label>

          {canLogin && (
            <>
              <label className="login-field">
                <span>
                  Username{" "}
                  <em
                    style={{
                      fontStyle: "normal",
                      color: "var(--ink-faint)",
                      fontWeight: 500,
                    }}
                  >
                    to log in to Vimpact App
                  </em>
                </span>
                <input
                  type="text"
                  value={form.Username}
                  onChange={(e) => set("Username", e.target.value)}
                  autoComplete="off"
                />
              </label>

              <label className="login-field">
                <span>
                  Password{" "}
                  {isEdit && (
                    <em
                      style={{
                        fontStyle: "normal",
                        color: "var(--ink-faint)",
                        fontWeight: 500,
                      }}
                    >
                      {renamed ?
                        "required for a new username"
                      : "leave blank to keep unchanged"}
                    </em>
                  )}
                </span>
                <input
                  type="password"
                  value={form.Password}
                  onChange={(e) => set("Password", e.target.value)}
                  autoComplete="new-password"
                />
              </label>
            </>
          )}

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
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
