import { useState } from "react";

import { Bone } from "../../components/LoadingState";
import { isDirectLink, menuFrom, mergeStockPages } from "../../lib/access";
import { fetchPages, fetchRoles, saveRole } from "../../lib/api";
import { invalidate, useResource } from "../../lib/useResource";

/** Built-in roles: Super Admin always has every page; only Admin may hold Admin-only pages. */
const SUPER_ADMIN_ROLE = "SuperAdmin";
const ADMIN_ROLE = "Admin";
const NEW_ROLE = {
  key: null,
  name: "",
  appType: "office",
  pageKeys: [],
  canEditPages: true,
};

function roleNote(role) {
  if (role.appType !== "office") return "Guard app";
  if (role.isSystem) return "Built in";
  return `${role.userCount} ${role.userCount === 1 ? "user" : "users"}`;
}

/** Page-name widths, grouped the way the editor groups pages by section. */
const SKELETON_SECTIONS = [[96], [130, 104], [112, 140], [100], [118]];

function RolesSkeleton() {
  return (
    <div className="roles-page" aria-busy="true" aria-label="Loading">
      <section className="roles-list">
        {[0, 1, 2, 3, 4].map((i) => (
          <Bone key={i} height={42} />
        ))}
      </section>
      <div className="roles-editor">
        <div className="login-field">
          <span>Role name</span>
          <Bone height="var(--control-height)" />
        </div>
        {SKELETON_SECTIONS.map((widths) => (
          <div key={widths.join()} className="roles-section">
            <div className="skel-text">
              <Bone width={84} line />
            </div>
            {widths.map((width) => (
              <div key={width} className="roles-page-row">
                <Bone width={18} height={18} />
                <span className="skel-text">
                  <Bone width={width} line />
                </span>
              </div>
            ))}
          </div>
        ))}
        <div className="tag-modal-actions">
          <Bone width={104} height="var(--control-height)" />
          <Bone width={72} height="var(--control-height)" />
        </div>
      </div>
      <aside className="roles-preview">
        <p className="roles-preview-title">Sidebar preview</p>
        {[90, 120, 100].map((width) => (
          <Bone key={width} width={width} />
        ))}
      </aside>
    </div>
  );
}

export default function Roles() {
  const roleData = useResource("roles", fetchRoles);
  const pageData = useResource("role-pages", fetchPages);
  const roles = roleData.data;
  const pages = pageData.data ?? [];
  const [chosen, setChosen] = useState(null); // the role being viewed or edited
  const [savedKey, setSavedKey] = useState(null); // followed after a save
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Until one is picked, show the last saved role or the first editable one.
  const draft =
    chosen ??
    roles?.find((r) => r.key === savedKey) ??
    roles?.find((r) => !r.isSystem) ??
    roles?.[0] ??
    null;
  const setDraft = (next) =>
    setChosen(typeof next === "function" ? next(draft) : next);

  function open(role) {
    setDraft(role);
    setError("");
    setNotice("");
    setConfirmDelete(false);
  }

  async function submit(fields, done, nextKey) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await saveRole(fields);
      invalidate("roles");
      invalidate("dashboard");
      await roleData.reload();
      setSavedKey(nextKey ?? result?.key ?? null); // after a delete: the first role
      setChosen(null);
      setNotice(done);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  }

  function handleSave(e) {
    e.preventDefault();
    if (!draft.name.trim()) return setError("Role name is required.");
    submit(
      {
        Mode: draft.key ? "Update" : "Add",
        RoleKey: draft.key,
        Name: draft.name,
        // Only pages listed here; the API keeps the role's others.
        PageKeys: draft.pageKeys.filter((key) =>
          pages.some((page) => page.key === key),
        ),
      },
      "Saved. Users with this role see the change when their page reloads.",
      draft.key,
    );
  }

  if (!draft || !pageData.data) {
    const loadError = roleData.error || pageData.error;
    return loadError ?
        <p className="page-banner page-banner-error">{loadError}</p>
      : <RolesSkeleton />;
  }

  // The page list holds only pages this person has; the API keeps the others.
  const isSuperAdmin = draft.key === SUPER_ADMIN_ROLE;
  const isAdmin = draft.key === ADMIN_ROLE;
  const locked = !draft.canEditPages;
  const has = (page) =>
    isSuperAdmin ||
    (draft.appType === "office" && draft.pageKeys.includes(page.key));
  const preview = menuFrom(mergeStockPages(pages.filter(has)));

  function toggle(key) {
    setDraft((d) => ({
      ...d,
      pageKeys:
        d.pageKeys.includes(key) ?
          d.pageKeys.filter((k) => k !== key)
        : [...d.pageKeys, key],
    }));
  }

  return (
    <div className="roles-page">
      <section className="roles-list" aria-label="Roles">
        {roles.map((role) => (
          <button
            key={role.key}
            type="button"
            className={`roles-item ${draft.key === role.key ? "active" : ""}`}
            aria-pressed={draft.key === role.key}
            onClick={() => open(role)}
          >
            <span>{role.name}</span>
            <small>{roleNote(role)}</small>
          </button>
        ))}
        <button
          type="button"
          className={`roles-item roles-add ${draft.key === null ? "active" : ""}`}
          onClick={() => open(NEW_ROLE)}
        >
          + Add role
        </button>
      </section>

      <form className="roles-editor" onSubmit={handleSave} noValidate>
        <label className="login-field">
          <span>Role name</span>
          <input
            type="text"
            value={draft.name}
            maxLength={50}
            disabled={locked || draft.isSystem}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </label>

        {isSuperAdmin && (
          <p className="roles-note">
            Super Admin always has every page, so it can’t be changed.
          </p>
        )}
        {isAdmin && locked && (
          <p className="roles-note">
            Only a Super Admin can change the Admin role’s pages.
          </p>
        )}
        {draft.appType !== "office" && (
          <p className="roles-note">
            Guards use the guard app and have no pages here.
          </p>
        )}

        {draft.appType === "office" &&
          menuFrom(pages).map(({ section, pages: items }) => (
            <fieldset key={section} className="roles-section">
              <legend>{section}</legend>
              {items.map((page) => (
                <label key={page.key} className="roles-page-row">
                  <input
                    type="checkbox"
                    checked={has(page)}
                    disabled={locked || (page.adminOnly && !isAdmin)}
                    onChange={() => toggle(page.key)}
                  />
                  <span>{page.title}</span>
                  {page.comingSoon && <small>Coming soon</small>}
                  {page.adminOnly && !isAdmin && !isSuperAdmin && (
                    <small>Admin only</small>
                  )}
                </label>
              ))}
            </fieldset>
          ))}

        {error && (
          <p className="page-banner page-banner-error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="roles-saved" role="status">
            {notice}
          </p>
        )}

        {!locked && (
          <div className="tag-modal-actions">
            {draft.key &&
              !draft.isSystem &&
              (confirmDelete ?
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={busy}
                  onClick={() =>
                    submit(
                      { Mode: "Delete", RoleKey: draft.key },
                      "Role deleted.",
                    )
                  }
                >
                  Confirm delete
                </button>
              : <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={busy}
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete role
                </button>)}
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ?
                "Saving…"
              : draft.key ?
                "Save"
              : "Create role"}
            </button>
          </div>
        )}
      </form>

      <aside className="roles-preview" aria-label="Sidebar preview">
        <p className="roles-preview-title">Sidebar preview</p>
        {preview.length === 0 && (
          <p className="roles-preview-empty">
            {draft.appType === "office" ? "No pages yet." : "No office pages."}
          </p>
        )}
        {preview.map((group) => (
          <div key={group.section} className="roles-preview-group">
            <strong>{group.section}</strong>
            {!isDirectLink(group) &&
              group.pages.map((page) => (
                <span key={page.key}>{page.title}</span>
              ))}
          </div>
        ))}
      </aside>
    </div>
  );
}
