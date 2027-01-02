import { useState } from "react";

import { ListSkeleton } from "../../components/LoadingState";
import ActionMenu from "../../components/ui/ActionMenu";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import { Headings } from "../../components/ui/SortHeading";
import TableTools from "../../components/ui/TableTools";
import { fetchRoles, fetchUserList } from "../../lib/api";
import { paginate, skeletonRows } from "../../lib/paginate";
import { getSession } from "../../lib/session";
import { invalidate, useResource } from "../../lib/useResource";
import ReportForm from "../reports/ReportForm";
import { sortRows } from "../reports/reportRows";
import { useReportFilters } from "../reports/useReportFilters";
import ResetPinModal from "./ResetPinModal";
import StatusConfirmModal from "./StatusConfirmModal";
import UserFormModal from "./UserFormModal";
import { roleName, usesGuardApp } from "./userRoles";

function StatusBadge({ active }) {
  return (
    <span className={`user-status ${active ? "active" : "inactive"}`}>
      {active ? "Active" : "Inactive"}
    </span>
  );
}

const STATUS_FILTERS = ["all", "active", "inactive"];
const HEADINGS = [
  "#",
  "Name",
  "Mobile",
  "Role",
  "Gate",
  "Designation",
  "Status",
  "Action",
];

const SORT_KEYS = {
  Name: "name",
  Mobile: "mobile",
  Role: "role",
  Gate: "gateName",
  Designation: "designation",
  Status: "status",
};

export default function Users() {
  const users = useResource("users", fetchUserList);
  const roleData = useResource("roles", fetchRoles);
  const rows = users.data ?? [];
  const roles = roleData.data ?? [];
  const loading = users.loading || roleData.loading;
  const error = users.error || roleData.error;
  const [modalUser, setModalUser] = useState(undefined); // undefined = closed, null = add, object = edit
  const [statusUser, setStatusUser] = useState(null); // user awaiting activate/deactivate confirmation
  const [pinUser, setPinUser] = useState(null); // guard awaiting PIN reset
  const form = useReportFilters(["search", "status"], { atOnce: true });
  const { page, pageSize, update, sort, sortBy, draft, setDraft } = form;
  const { search } = form.asked;
  const statusFilter =
    STATUS_FILTERS.includes(form.asked.status) ? form.asked.status : "all";
  const myUserId = getSession()?.userId;

  const counts = {
    all: rows.length,
    active: rows.filter((r) => r.isActive).length,
    inactive: rows.filter((r) => !r.isActive).length,
  };

  const term = search.trim().toLowerCase();
  const filtered = rows.filter(
    (r) =>
      (statusFilter === "all" || r.isActive === (statusFilter === "active")) &&
      (!term ||
        [
          r.name,
          r.mobile,
          roleName(roles, r.role),
          r.gateName,
          r.designation,
        ].some((v) => v?.toLowerCase().includes(term))),
  );
  const sortValue = {
    role: (r) => roleName(roles, r.role),
    status: (r) => (r.isActive ? "Active" : "Inactive"),
  };
  const sorted =
    sort.name ?
      sortRows(
        filtered,
        sortValue[sort.name] ?? ((r) => r[sort.name]),
        sort.down,
      )
    : filtered;
  const shown = paginate(sorted, page, pageSize);

  function afterChange() {
    invalidate("users");
    invalidate("roles"); // each role shows how many users it has
    invalidate("dashboard");
  }

  function handleSaved() {
    setModalUser(undefined);
    afterChange();
  }

  function handleStatusDone() {
    setStatusUser(null);
    afterChange();
  }

  /** One line per row: Edit, and the less common actions in a menu. */
  function actions(row) {
    const items = [];
    if (usesGuardApp(roles, row.role))
      items.push({ label: "Set PIN", onSelect: () => setPinUser(row) });
    if (row.userId !== myUserId)
      // you can't deactivate yourself
      items.push({
        label: row.isActive ? "Deactivate" : "Activate",
        danger: row.isActive,
        onSelect: () => setStatusUser(row),
      });
    return (
      <div className="row-actions">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setModalUser(row)}
          aria-label={`Edit ${row.name}`}
        >
          Edit
        </button>
        {items.length > 0 ?
          <ActionMenu label={`More actions for ${row.name}`} items={items} />
        : <span className="row-actions-gap" />}
      </div>
    );
  }

  const emptyText =
    rows.length === 0 ? "No users yet." : "No users match these filters.";

  return (
    <div className="table-page">
      <div className="table-tools">
        <div className="table-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!users.data || !roleData.data}
            onClick={() => setModalUser(null)}
          >
            + Add User
          </button>
        </div>
      </div>

      <ReportForm
        filters={form}
        placeholder="Name, mobile, role or gate"
        busy={users.refreshing}
        onGenerate={() => form.submit((_, same) => same && users.reload())}
      >
        <div className="toolbar-field">
          <span>Status</span>
          <Select
            label="Status"
            value={draft.status || "all"}
            options={[
              ...STATUS_FILTERS.map((value) => ({
                value,
                // No counts until the list has arrived: "All (0)" reads as empty.
                label:
                  value[0].toUpperCase() +
                  value.slice(1) +
                  (users.data ? ` (${counts[value]})` : ""),
              })),
            ]}
            onChange={(status) =>
              setDraft({ ...draft, status: status === "all" ? "" : status })
            }
          />
        </div>
      </ReportForm>

      {error && <p className="page-banner page-banner-error">{error}</p>}

      {loading && (
        <ListSkeleton
          headings={HEADINGS}
          cardLabels={["Mobile", "Role", "Gate", "Designation"]}
          rows={skeletonRows(pageSize)}
        />
      )}

      {users.data && roleData.data && (
        <div>
          <TableTools count={filtered.length} noun="user" />
          <div className="table-wrap table-desktop table-scroll">
            <table className="data-table table-auto">
              <thead>
                <tr>
                  <Headings
                    headings={HEADINGS}
                    keys={SORT_KEYS}
                    sort={sort}
                    onSort={sortBy}
                  />
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={8} className="table-empty">
                      {emptyText}
                    </td>
                  </tr>
                )}
                {shown.rows.map((row, i) => (
                  <tr
                    key={row.userId}
                    className={row.isActive ? "" : "row-inactive"}
                  >
                    <td>{shown.start + i + 1}</td>
                    <td>
                      {row.name}
                      {row.userId === myUserId && (
                        <span className="user-you"> (you)</span>
                      )}
                    </td>
                    <td className="mono">{row.mobile}</td>
                    <td>{roleName(roles, row.role)}</td>
                    <td>{row.gateName || "—"}</td>
                    <td>{row.designation || "—"}</td>
                    <td>
                      <StatusBadge active={row.isActive} />
                    </td>
                    <td>{actions(row)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mobile-card-list">
            {filtered.length === 0 && (
              <p className="table-empty">{emptyText}</p>
            )}
            {shown.rows.map((row, i) => (
              <article
                className={`mobile-card ${row.isActive ? "" : "row-inactive"}`}
                key={row.userId}
              >
                <div className="mobile-card-top">
                  <span className="mobile-card-index">
                    #{shown.start + i + 1}
                  </span>
                  <strong className="mobile-card-id">{row.name}</strong>
                  <StatusBadge active={row.isActive} />
                </div>
                <dl className="mobile-card-meta">
                  <div>
                    <dt>Mobile</dt>
                    <dd className="mono">{row.mobile}</dd>
                  </div>
                  <div>
                    <dt>Role</dt>
                    <dd>{roleName(roles, row.role)}</dd>
                  </div>
                  <div>
                    <dt>Gate</dt>
                    <dd>{row.gateName || "—"}</dd>
                  </div>
                  <div>
                    <dt>Designation</dt>
                    <dd>{row.designation || "—"}</dd>
                  </div>
                </dl>
                {actions(row)}
              </article>
            ))}
          </div>

          <Pagination
            page={shown.page}
            pageSize={pageSize}
            total={filtered.length}
            onPage={(next) => update({ page: next })}
            onPageSize={(size) => update({ size })}
          />
        </div>
      )}

      {modalUser !== undefined && (
        <UserFormModal
          initial={modalUser}
          roles={roles}
          onCancel={() => setModalUser(undefined)}
          onSaved={handleSaved}
        />
      )}
      {pinUser && (
        <ResetPinModal
          user={pinUser}
          onCancel={() => setPinUser(null)}
          onDone={() => setPinUser(null)}
        />
      )}
      {statusUser && (
        <StatusConfirmModal
          user={statusUser}
          roles={roles}
          onCancel={() => setStatusUser(null)}
          onDone={handleStatusDone}
        />
      )}
    </div>
  );
}
