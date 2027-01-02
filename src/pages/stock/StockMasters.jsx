import { useState } from "react";

import { useNavigate } from "react-router-dom";

import { ListSkeleton } from "../../components/LoadingState";
import ActionMenu from "../../components/ui/ActionMenu";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import { Headings } from "../../components/ui/SortHeading";
import TableTools from "../../components/ui/TableTools";
import { fetchStockMasters, saveStockMasters } from "../../lib/api";
import { paginate, skeletonRows } from "../../lib/paginate";
import { ResetContext } from "../../lib/resetPage";
import { useListParams } from "../../lib/useListParams";
import { invalidate, useResource } from "../../lib/useResource";
import ReportForm from "../reports/ReportForm";
import { sortRows } from "../reports/reportRows";
import { useReportFilters } from "../reports/useReportFilters";

import "../uploads/uploads.css";

const STATUS_FILTERS = ["all", "active", "inactive"];
const FILTERS = ["search", "status", "only"];
const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];
const QUANTITY_KINDS = [
  { value: "no", label: "Whole numbers only" },
  { value: "yes", label: "Up to 3 decimals" },
];
const yesNo = (flag) => (flag ? "yes" : "no");
const labelOf = (options, flag) =>
  options.find((o) => o.value === yesNo(flag)).label;
const statusOf = (row) => (row.isActive ? "Active" : "Inactive");
const groupOptions = (groups) =>
  groups.map((g) => ({ value: String(g.groupId), label: g.groupName }));

/** Each master: its columns, its own filter, and the fields of its form. */
const MASTERS = [
  {
    key: "items",
    label: "Items",
    noun: "item",
    title: "Item",
    id: "ItemId",
    idOf: (r) => r.itemId,
    nameOf: (r) => r.itemName,
    sub: "Use the same spelling as in BUSY.",
    placeholder: "Item name, SKU code, group or unit",
    searched: ["itemName", "skuCode", "groupName", "unitCode"],
    empty:
      "No items yet. Upload the Stock Status file from Data Uploads, or add an item.",
    columns: [
      ["Item Name", (r) => r.itemName],
      ["SKU Code", (r) => r.skuCode],
      ["Parent Group", (r) => r.groupName],
      ["Unit", (r) => r.unitCode],
    ],
    filter: {
      label: "Parent group",
      all: "All groups",
      options: (data) => groupOptions(data.groups),
      of: (r) => String(r.groupId),
    },
    fields: [
      { name: "ItemName", label: "Item name", from: "itemName" },
      {
        name: "GroupId",
        label: "Parent group",
        from: "groupId",
        options: (data, value) =>
          groupOptions(
            data.groups.filter(
              (g) => g.isActive || String(g.groupId) === value,
            ),
          ),
      },
      {
        name: "SkuCode",
        label: "SKU code",
        from: "skuCode",
        placeholder: "Optional",
      },
      {
        name: "UnitId",
        label: "Unit",
        from: "unitId",
        options: (data, value) =>
          data.units
            .filter((u) => u.isActive || String(u.unitId) === value)
            .map((u) => ({ value: String(u.unitId), label: u.unitCode })),
      },
    ],
    off: "Stock can no longer be added for this item. Its earlier entries are kept.",
  },
  {
    key: "groups",
    label: "Parent Groups",
    noun: "group",
    title: "Group",
    id: "GroupId",
    idOf: (r) => r.groupId,
    nameOf: (r) => r.groupName,
    sub: "Items are listed under their parent group.",
    placeholder: "Group name",
    searched: ["groupName"],
    empty: "No parent groups yet.",
    columns: [
      ["Group Name", (r) => r.groupName],
      ["In Stock Entries", (r) => labelOf(YES_NO, r.showInStockEntry)],
      ["Items", (r) => r.itemCount],
    ],
    filter: {
      label: "In stock entries",
      all: "All",
      options: () => YES_NO,
      of: (r) => yesNo(r.showInStockEntry),
    },
    fields: [
      {
        name: "GroupName",
        label: "Group name",
        from: "groupName",
        placeholder: "e.g. SEMI FINISHED",
      },
      {
        name: "ShowInStockEntry",
        label: "Show in stock entries",
        from: "showInStockEntry",
        options: () => YES_NO,
        flag: "yes",
      },
    ],
    off: "New items can no longer be put in this group.",
  },
  {
    key: "units",
    label: "Units",
    noun: "unit",
    title: "Unit",
    id: "UnitId",
    idOf: (r) => r.unitId,
    nameOf: (r) => r.unitCode,
    sub: "Keep unit codes short, like KG or PCS.",
    note: "Kgs. and KG from BUSY both become KG, and Gms. and G both become G.",
    placeholder: "Unit code or name",
    searched: ["unitCode", "unitName"],
    empty: "No units yet.",
    columns: [
      ["Code", (r) => r.unitCode],
      ["Name", (r) => r.unitName],
      ["Quantity Typed As", (r) => labelOf(QUANTITY_KINDS, r.allowsDecimals)],
      ["Items", (r) => r.itemCount],
    ],
    filter: {
      label: "Quantity typed as",
      all: "All",
      options: () => QUANTITY_KINDS,
      of: (r) => yesNo(r.allowsDecimals),
    },
    fields: [
      {
        name: "UnitCode",
        label: "Unit code",
        from: "unitCode",
        placeholder: "e.g. BOX",
        fixed: true,
      },
      {
        name: "UnitName",
        label: "Unit name",
        from: "unitName",
        placeholder: "e.g. Box",
      },
      {
        name: "AllowsDecimals",
        label: "Quantity typed as",
        from: "allowsDecimals",
        options: () => QUANTITY_KINDS,
        flag: "no",
      },
    ],
    off: "New items can no longer use this unit.",
  },
];

function StatusBadge({ active }) {
  return (
    <span className={`user-status ${active ? "active" : "inactive"}`}>
      {active ? "Active" : "Inactive"}
    </span>
  );
}

export default function StockMasters() {
  const { get, update } = useListParams();
  const navigate = useNavigate();
  const [round, setRound] = useState(0);
  const master = MASTERS.find((m) => m.key === get("show")) ?? MASTERS[0];

  // Reset clears the filters but stays on the same master.
  function reset() {
    invalidate("");
    navigate(`?show=${master.key}`, { replace: true });
    setRound((n) => n + 1);
  }

  return (
    <ResetContext.Provider value={reset}>
      <MasterList
        key={`${master.key}:${round}`}
        master={master}
        onShow={(show) =>
          update({ show, search: "", status: "", only: "", sort: "", dir: "" })
        }
      />
    </ResetContext.Provider>
  );
}

function MasterList({ master, onShow }) {
  const { data, error, loading, refreshing, reload } = useResource(
    "stock-masters",
    fetchStockMasters,
  );
  const rows = data?.[master.key] ?? [];
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = add
  const [toggling, setToggling] = useState(null);
  const form = useReportFilters(FILTERS, { atOnce: true });
  const { page, pageSize, update, sort, sortBy, draft, setDraft } = form;
  const { search, only } = form.asked;
  const status =
    STATUS_FILTERS.includes(form.asked.status) ? form.asked.status : "all";

  const columns = [...master.columns, ["Status", statusOf]];
  const headings = ["#", ...columns.map(([h]) => h), "Action"];
  const sortKeys = Object.fromEntries(columns.map(([h]) => [h, h]));
  const active = rows.filter((r) => r.isActive).length;
  const counts = {
    all: rows.length,
    active,
    inactive: rows.length - active,
  };

  const term = search.trim().toLowerCase();
  const filtered = rows.filter(
    (r) =>
      (status === "all" || r.isActive === (status === "active")) &&
      (!only || master.filter.of(r) === only) &&
      (!term ||
        master.searched.some((k) => r[k]?.toLowerCase().includes(term))),
  );
  const sorter = columns.find(([h]) => h === sort.name);
  const sorted = sorter ? sortRows(filtered, sorter[1], sort.down) : filtered;
  const shown = paginate(sorted, page, pageSize);
  const emptyText =
    rows.length === 0 ?
      master.empty
    : `No ${master.noun}s match these filters.`;
  const cell = ([, value], row) => value(row) ?? "—";

  function afterChange() {
    setEditing(undefined);
    setToggling(null);
    invalidate("stock-masters");
    invalidate("stock-entry");
  }

  const actions = (row) => (
    <div className="row-actions">
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={() => setEditing(row)}
        aria-label={`Edit ${master.nameOf(row)}`}
      >
        Edit
      </button>
      <ActionMenu
        label={`More actions for ${master.nameOf(row)}`}
        items={[
          {
            label: row.isActive ? "Deactivate" : "Activate",
            danger: row.isActive,
            onSelect: () => setToggling(row),
          },
        ]}
      />
    </div>
  );

  return (
    <div className="table-page">
      <div className="table-tools">
        <div className="rv-shows" role="group" aria-label="Master to show">
          {MASTERS.map((m) => (
            <button
              key={m.key}
              type="button"
              aria-pressed={m === master}
              onClick={() => onShow(m.key)}
            >
              {m.label}{" "}
              {data && <b>{data[m.key].length.toLocaleString("en-IN")}</b>}
            </button>
          ))}
        </div>
        <div className="table-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!data}
            onClick={() => setEditing(null)}
          >
            + Add {master.title}
          </button>
        </div>
      </div>

      <ReportForm
        filters={form}
        placeholder={master.placeholder}
        busy={refreshing}
        onGenerate={() => form.submit((_, same) => same && reload())}
      >
        <div className="toolbar-field">
          <span>{master.filter.label}</span>
          <Select
            label={master.filter.label}
            value={draft.only}
            options={[
              { value: "", label: master.filter.all },
              ...(data ? master.filter.options(data) : []),
            ]}
            onChange={(next) => setDraft({ ...draft, only: next })}
          />
        </div>
        <div className="toolbar-field">
          <span>Status</span>
          <Select
            label="Status"
            value={draft.status || "all"}
            options={STATUS_FILTERS.map((value) => ({
              value,
              label:
                value[0].toUpperCase() +
                value.slice(1) +
                (data ? ` (${counts[value]})` : ""),
            }))}
            onChange={(next) =>
              setDraft({ ...draft, status: next === "all" ? "" : next })
            }
          />
        </div>
      </ReportForm>

      {error && (
        <p className="page-banner page-banner-error" role="alert">
          {error}
        </p>
      )}

      {loading && (
        <ListSkeleton
          headings={headings}
          cardLabels={master.columns.slice(1).map(([h]) => h)}
          rows={skeletonRows(pageSize)}
        />
      )}

      {data && (
        <div>
          <TableTools
            count={filtered.length}
            noun={master.noun}
            note={master.note}
          />
          <div className="table-wrap table-desktop table-scroll">
            <table className="data-table table-auto">
              <thead>
                <tr>
                  <Headings
                    headings={headings}
                    keys={sortKeys}
                    sort={sort}
                    onSort={sortBy}
                  />
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={headings.length} className="table-empty">
                      {emptyText}
                    </td>
                  </tr>
                )}
                {shown.rows.map((row, i) => (
                  <tr
                    key={master.idOf(row)}
                    className={row.isActive ? "" : "row-inactive"}
                  >
                    <td>{shown.start + i + 1}</td>
                    {master.columns.map((column) => (
                      <td key={column[0]}>{cell(column, row)}</td>
                    ))}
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
                key={master.idOf(row)}
                className={`mobile-card ${row.isActive ? "" : "row-inactive"}`}
              >
                <div className="mobile-card-top">
                  <span className="mobile-card-index">
                    #{shown.start + i + 1}
                  </span>
                  <strong className="mobile-card-id">
                    {master.nameOf(row)}
                  </strong>
                  <StatusBadge active={row.isActive} />
                </div>
                <dl className="mobile-card-meta">
                  {master.columns.slice(1).map((column) => (
                    <div key={column[0]}>
                      <dt>{column[0]}</dt>
                      <dd>{cell(column, row)}</dd>
                    </div>
                  ))}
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

      {editing !== undefined && (
        <MasterFormModal
          master={master}
          initial={editing}
          data={data}
          onCancel={() => setEditing(undefined)}
          onSaved={afterChange}
        />
      )}
      {toggling && (
        <StatusConfirmModal
          master={master}
          row={toggling}
          onCancel={() => setToggling(null)}
          onDone={afterChange}
        />
      )}
    </div>
  );
}

function MasterFormModal({ master, initial, data, onCancel, onSaved }) {
  const [form, setForm] = useState(() =>
    Object.fromEntries(
      master.fields.map((f) => [
        f.name,
        f.flag ?
          initial ? yesNo(initial[f.from])
          : f.flag
        : String(initial?.[f.from] ?? ""),
      ]),
    ),
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (name, value) => setForm((prev) => ({ ...prev, [name]: value }));

  async function save(e) {
    e.preventDefault();
    if (saving) return;
    setError("");
    const missing = master.fields.find((f) => f.options && !form[f.name]);
    if (missing) return setError(`Choose a ${missing.label.toLowerCase()}.`);
    setSaving(true);
    try {
      await saveStockMasters({
        Mode: `${initial ? "Update" : "Add"}${master.title}`,
        ...(initial && { [master.id]: master.idOf(initial) }),
        ...Object.fromEntries(
          master.fields.map((f) => [
            f.name,
            f.flag ? form[f.name] === "yes" : form[f.name],
          ]),
        ),
      });
      onSaved();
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
        aria-labelledby="master-form"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="master-form">
          {initial ? "Edit" : "Add"} {master.title}
        </h3>
        <p className="tag-modal-sub">{master.sub}</p>
        <form onSubmit={save} noValidate>
          {master.fields.map((f, i) =>
            f.options ?
              <div className="login-field" key={f.name}>
                <span>{f.label}</span>
                <Select
                  label={f.label}
                  placeholder={`Choose a ${f.label.toLowerCase()}`}
                  value={form[f.name]}
                  options={f.options(data, form[f.name])}
                  onChange={(value) => set(f.name, value)}
                />
              </div>
            : <label className="login-field" key={f.name}>
                <span>{f.label}</span>
                <input
                  type="text"
                  value={form[f.name]}
                  placeholder={f.placeholder}
                  disabled={!!initial && f.fixed}
                  onChange={(e) => set(f.name, e.target.value)}
                  autoFocus={i === (initial && master.fields[0].fixed ? 1 : 0)}
                />
              </label>,
          )}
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
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function StatusConfirmModal({ master, row, onCancel, onDone }) {
  const activating = !row.isActive;
  const verb = activating ? "Activate" : "Deactivate";
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function confirm() {
    setError("");
    setSaving(true);
    try {
      await saveStockMasters({
        Mode: `Update${master.title}`,
        [master.id]: master.idOf(row),
        IsActive: activating,
      });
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
        <h3>
          {verb} {master.noun}?
        </h3>
        <p className="tag-modal-sub">
          <b>{master.nameOf(row)}</b>
        </p>
        <p className="user-status-note">
          {activating ? `This ${master.noun} can be used again.` : master.off}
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
            className={activating ? "btn btn-primary" : "btn btn-danger"}
            onClick={confirm}
            disabled={saving}
          >
            {saving ? "Saving…" : verb}
          </button>
        </div>
      </div>
    </div>
  );
}
