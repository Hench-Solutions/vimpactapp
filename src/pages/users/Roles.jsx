import { useEffect, useState } from "react";

import { PlusIcon } from "../../components/Icons";
import { Bone } from "../../components/LoadingState";
import Select from "../../components/ui/Select";
import { fetchPages, fetchRoles, saveRole } from "../../lib/api";
import { invalidate, useResource } from "../../lib/useResource";
import { Section, SidebarPreview } from "./RoleAccess";
import {
  ADMIN_ROLE,
  effectiveKeys,
  isBarred,
  isOn,
  keysToSave,
  pagesOf,
  sameKeys,
  sectionsOf,
  SUPER_ADMIN_ROLE,
  withPage,
} from "./roleKeys";

import "./roles.css";

const NEW_ROLE = {
  key: null,
  name: "",
  appType: "office",
  pageKeys: [],
  canEditPages: true,
};

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function roleNote(role) {
  if (role.appType !== "office") return "Guard app";
  if (role.isSystem) return "Built in";
  return plural(role.userCount, "user");
}

/** Page-name widths, grouped the way the editor groups pages by section. */
const SKELETON_SECTIONS = [[96], [130, 104], [112, 140], [100], [118], [90]];

function RolesSkeleton() {
  return (
    <div className="roles-page" aria-busy="true" aria-label="Loading">
      <section className="roles-list">
        <div className="roles-list-head">
          <h2 className="roles-heading">Roles</h2>
          <Bone width={96} height="var(--control-height-sm)" />
        </div>
        <div className="roles-items">
          {[0, 1, 2, 3, 4].map((i) => (
            <Bone key={i} height={46} />
          ))}
        </div>
      </section>
      <div className="roles-editor">
        <div className="roles-head">
          <div className="toolbar-field roles-name">
            <span>Role name</span>
            <Bone height="var(--control-height)" />
          </div>
        </div>
        <div className="roles-body">
          <div className="roles-sections">
            {SKELETON_SECTIONS.map((widths) => (
              <div key={widths.join()} className="roles-section">
                <Bone width={110} />
                {widths.map((width) => (
                  <div key={width} className="roles-page-row">
                    <Bone width={18} height={18} />
                    <Bone width={width} />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="roles-foot">
          <Bone width={120} height="var(--control-height)" />
        </div>
      </div>
      <aside className="roles-preview">
        <h2 className="roles-heading">Sidebar preview</h2>
        {[90, 120, 100].map((width) => (
          <Bone key={width} width={width} />
        ))}
      </aside>
    </div>
  );
}

function Confirm({
  title,
  children,
  action,
  cancel,
  busy,
  error,
  onYes,
  onNo,
}) {
  const close = busy ? undefined : onNo;
  return (
    <div className="tag-modal-overlay" onClick={close}>
      <div
        className="tag-modal roles-confirm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="roles-confirm"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && close?.()}
      >
        <h3 id="roles-confirm">{title}</h3>
        <p className="user-status-note">{children}</p>
        {error && (
          <p className="page-banner page-banner-error" role="alert">
            {error}
          </p>
        )}
        <div className="tag-modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onNo}
            disabled={busy}
            autoFocus
          >
            {cancel}
          </button>
          {action && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={onYes}
              disabled={busy}
            >
              {busy ? "Deleting…" : action}
            </button>
          )}
        </div>
      </div>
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
  const [asking, setAsking] = useState(null); // "delete", or { leaveFor: role }

  // Until one is picked, show the last saved role or the first editable one.
  const draft =
    chosen ??
    roles?.find((r) => r.key === savedKey) ??
    roles?.find((r) => !r.isSystem) ??
    roles?.[0] ??
    null;
  const saved =
    (draft?.key && roles?.find((r) => r.key === draft.key)) || NEW_ROLE;
  const savedKeys = effectiveKeys(saved, pages);
  const keys = effectiveKeys(draft ?? NEW_ROLE, pages);
  const dirty =
    !!chosen && (chosen.name !== saved.name || !sameKeys(keys, savedKeys));

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function edit(change) {
    setChosen((now) => {
      const role = now ?? draft;
      return { ...role, ...change(effectiveKeys(role, pages)) };
    });
    setError("");
    setNotice("");
  }

  function open(role) {
    setChosen(role);
    setError("");
    setNotice("");
    setAsking(null);
  }

  function goTo(role) {
    if (busy || role.key === draft.key) return;
    if (dirty) setAsking({ leaveFor: role });
    else open(role);
  }

  function ask(what) {
    setError("");
    setAsking(what);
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
      setAsking(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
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
        PageKeys: keysToSave(draft, pages),
      },
      draft.key ?
        "Saved. Users with this role see the change when their page reloads."
      : "Role created. You can now give it to users.",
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
  const isOffice = draft.appType === "office";
  const locked = !draft.canEditPages;
  const sections = sectionsOf(pages, draft.key);
  const hidesSome = pages.some((page) => isBarred(draft.key, page));
  const deleting = asking === "delete";

  return (
    <div className="roles-page">
      <section className="roles-list" aria-label="Roles">
        <div className="roles-list-head">
          <h2 className="roles-heading">Roles</h2>
          <div className="roles-picker">
            <Select
              label="Role"
              value={draft.key ?? ""}
              options={[
                ...roles.map((role) => ({ value: role.key, label: role.name })),
                ...(draft.key ? [] : [{ value: "", label: "New role" }]),
              ]}
              onChange={(key) => goTo(roles.find((r) => r.key === key))}
            />
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm roles-add"
            onClick={() => goTo(NEW_ROLE)}
          >
            <PlusIcon />
            Add role
          </button>
        </div>
        <div className="roles-items">
          {(draft.key ? roles : [NEW_ROLE, ...roles]).map((role) => (
            <button
              key={role.key ?? ""}
              type="button"
              className={`roles-item ${draft.key === role.key ? "active" : ""}`}
              aria-pressed={draft.key === role.key}
              onClick={() => goTo(role)}
            >
              <span>
                {role.key ? role.name : draft.name.trim() || "New role"}
              </span>
              <small>{role.key ? roleNote(role) : "Not saved yet"}</small>
            </button>
          ))}
        </div>
      </section>

      <form className="roles-editor" onSubmit={handleSave} noValidate>
        <div className="roles-head">
          {locked || draft.isSystem ?
            <h2 className="roles-title">{draft.name}</h2>
          : <label className="toolbar-field roles-name">
              <span>Role name</span>
              <input
                key={draft.key ?? "new"}
                className="control"
                type="text"
                value={draft.name}
                maxLength={50}
                placeholder="For example: Store Keeper"
                autoFocus={!draft.key}
                onChange={(e) => edit(() => ({ name: e.target.value }))}
              />
            </label>
          }
          {draft.key && !draft.isSystem && !locked && (
            <button
              type="button"
              className="btn btn-secondary btn-sm roles-delete"
              disabled={busy}
              onClick={() => ask("delete")}
            >
              Delete role
            </button>
          )}
        </div>

        <div className="roles-body">
          {isSuperAdmin && (
            <p className="roles-note">
              Super Admin always has every page, so it can’t be changed.
            </p>
          )}
          {draft.key === ADMIN_ROLE && locked && (
            <p className="roles-note">
              Only a Super Admin can change the Admin role’s pages.
            </p>
          )}
          {isOffice ?
            <>
              {!locked && (
                <h2 className="roles-heading">Pages this role can open</h2>
              )}
              <div className="roles-sections">
                {sections.map((group) => (
                  <Section
                    key={group.section}
                    group={group}
                    has={(page) => isOn(page, keys)}
                    locked={locked}
                    onToggle={(page, on) =>
                      edit((now) => ({
                        pageKeys: withPage(now, page, on, savedKeys),
                      }))
                    }
                  />
                ))}
              </div>
              {hidesSome && (
                <p className="roles-hint">
                  Pages only Admins can use aren’t shown.
                </p>
              )}
            </>
          : <p className="roles-note">
              Guards use the guard app and have no pages here.
            </p>
          }
        </div>

        {(!locked || notice) && (
          <div className="roles-foot">
            <div className="roles-state">
              {error && !deleting ?
                <p className="page-banner page-banner-error" role="alert">
                  {error}
                </p>
              : <p
                  role="status"
                  className={notice ? "roles-saved" : "roles-unsaved"}
                >
                  {notice || (dirty ? "Unsaved changes" : "")}
                </p>
              }
            </div>
            {!locked && (
              <div className="roles-actions">
                {(dirty || !draft.key) && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={busy}
                    onClick={() => open(draft.key ? saved : null)}
                  >
                    {draft.key ? "Discard" : "Cancel"}
                  </button>
                )}
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy || (!!draft.key && !dirty)}
                >
                  {busy && !deleting ?
                    "Saving…"
                  : draft.key ?
                    "Save"
                  : "Create role"}
                </button>
              </div>
            )}
          </div>
        )}
      </form>

      <SidebarPreview
        pages={pagesOf(keys, pages)}
        empty={isOffice ? "No pages yet." : "No office pages."}
      />

      {deleting &&
        (saved.userCount > 0 ?
          <Confirm
            title={`${saved.name} can’t be deleted yet`}
            cancel="Close"
            onNo={() => ask(null)}
          >
            {saved.userCount === 1 ?
              "1 user still has this role. Give them another role on the Users page first."
            : `${plural(saved.userCount, "user")} still have this role. Move them to another role on the Users page first.`
            }
          </Confirm>
        : <Confirm
            title={`Delete ${saved.name}?`}
            action="Delete role"
            cancel="Cancel"
            busy={busy}
            error={error}
            onNo={() => ask(null)}
            onYes={() =>
              submit({ Mode: "Delete", RoleKey: draft.key }, "Role deleted.")
            }
          >
            The role and its page choices are removed for good.
          </Confirm>)}
      {asking?.leaveFor && (
        <Confirm
          title="Discard unsaved changes?"
          action="Discard changes"
          cancel="Keep editing"
          onNo={() => setAsking(null)}
          onYes={() => open(asking.leaveFor)}
        >
          Your changes to {saved.name || "the new role"} haven’t been saved.
        </Confirm>
      )}
    </div>
  );
}
