import { useState } from "react";

import { ListSkeleton } from "../../components/LoadingState";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import TableTools from "../../components/ui/TableTools";
import { fetchStockMasters, saveStockMasters } from "../../lib/api";
import { paginate, skeletonRows } from "../../lib/paginate";
import { invalidate, useResource } from "../../lib/useResource";
import { amount } from "../uploads/uploadFormat";

import "./stock.css";

const TABS = [
  ["groups", "Parent groups"],
  ["items", "Items"],
  ["units", "Units"],
];

export default function StockMasters() {
  const [tab, setTab] = useState("groups");
  const [search, setSearch] = useState("");
  const [groupId, setGroupId] = useState("");
  const [inactive, setInactive] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const key = `stock-masters:${search}:${groupId}:${inactive ? 1 : 0}`;
  const masters = useResource(key, () =>
    fetchStockMasters({
      search,
      groupId,
      inactive: inactive ? 1 : "",
    }),
  );
  const data = masters.data;
  const items = data?.items ?? [];
  const shown = paginate(items, page, pageSize);

  async function refresh() {
    invalidate("stock-masters:");
    await masters.reload();
  }

  return (
    <div className="table-page">
      <div className="stock-tabs" role="tablist">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {masters.error && (
        <p className="page-banner page-banner-error" role="alert">
          {masters.error}
        </p>
      )}
      {masters.loading && (
        <ListSkeleton
          headings={["#", "Name", "Status"]}
          cardLabels={["Name"]}
          rows={skeletonRows(8)}
        />
      )}
      {data && tab === "groups" && (
        <GroupsTab groups={data.groups} onSaved={refresh} />
      )}
      {data && tab === "units" && (
        <UnitsTab units={data.units} onSaved={refresh} />
      )}
      {data && tab === "items" && (
        <ItemsTab
          data={data}
          items={shown}
          total={items.length}
          page={shown.page}
          search={search}
          groupId={groupId}
          inactive={inactive}
          pageSize={pageSize}
          onSearch={(value) => {
            setSearch(value);
            setPage(1);
          }}
          onGroup={(value) => {
            setGroupId(value);
            setPage(1);
          }}
          onInactive={(value) => {
            setInactive(value);
            setPage(1);
          }}
          onPage={setPage}
          onPageSize={(value) => {
            setPageSize(Number(value));
            setPage(1);
          }}
          onSaved={refresh}
        />
      )}
    </div>
  );
}

function GroupsTab({ groups, onSaved }) {
  const [name, setName] = useState("");
  const [show, setShow] = useState(true);
  const [error, setError] = useState("");
  const [edit, setEdit] = useState(null);

  async function add(e) {
    e.preventDefault();
    setError("");
    try {
      await saveStockMasters({
        Mode: "AddGroup",
        GroupName: name,
        ShowInStockEntry: show,
      });
      setName("");
      await onSaved();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <form className="stock-add stock-panel" onSubmit={add}>
        <label className="toolbar-field">
          <span>Group name</span>
          <input
            className="control"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. SEMI FINISHED"
          />
        </label>
        <label className="stock-check">
          <input
            type="checkbox"
            checked={show}
            onChange={(e) => setShow(e.target.checked)}
          />
          Show in stock entry
        </label>
        <button className="btn btn-primary" type="submit">
          + Add
        </button>
      </form>
      {error && (
        <p className="page-banner page-banner-error" role="alert">
          {error}
        </p>
      )}
      <TableTools count={groups.length} noun="group" />
      <div className="table-wrap table-desktop table-scroll">
        <table className="data-table table-auto">
          <thead>
            <tr>
              <th>Group name</th>
              <th>In stock entry</th>
              <th>Items</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <tr key={g.groupId} className={g.isActive ? "" : "row-inactive"}>
                <td>{g.groupName}</td>
                <td>{g.showInStockEntry ? "Yes" : "No"}</td>
                <td>{g.itemCount}</td>
                <td>{g.isActive ? "Active" : "Inactive"}</td>
                <td>
                  <button
                    type="button"
                    className="btn btn-link"
                    onClick={() => setEdit(g)}
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mobile-card-list">
        {groups.map((g, i) => (
          <article
            key={g.groupId}
            className={`mobile-card ${g.isActive ? "" : "row-inactive"}`}
          >
            <div className="mobile-card-top">
              <span className="mobile-card-index">#{i + 1}</span>
              <strong className="mobile-card-id">{g.groupName}</strong>
            </div>
            <dl className="mobile-card-meta">
              <div>
                <dt>In stock entry</dt>
                <dd>{g.showInStockEntry ? "Yes" : "No"}</dd>
              </div>
              <div>
                <dt>Items</dt>
                <dd>{g.itemCount}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{g.isActive ? "Active" : "Inactive"}</dd>
              </div>
            </dl>
            <button
              type="button"
              className="btn btn-link"
              onClick={() => setEdit(g)}
            >
              Edit
            </button>
          </article>
        ))}
      </div>
      {edit && (
        <GroupModal
          group={edit}
          onCancel={() => setEdit(null)}
          onSaved={async () => {
            setEdit(null);
            await onSaved();
          }}
        />
      )}
    </>
  );
}

function GroupModal({ group, onCancel, onSaved }) {
  const [form, setForm] = useState({
    GroupName: group.groupName,
    ShowInStockEntry: group.showInStockEntry,
    IsActive: group.isActive,
  });
  const [error, setError] = useState("");
  async function save(e) {
    e.preventDefault();
    try {
      await saveStockMasters({
        Mode: "UpdateGroup",
        GroupId: group.groupId,
        ...form,
      });
      await onSaved();
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <div className="tag-modal-overlay" onClick={onCancel}>
      <form
        className="tag-modal"
        onClick={(e) => e.stopPropagation()}
        onSubmit={save}
      >
        <h3>Edit group</h3>
        <label className="login-field">
          <span>Group name</span>
          <input
            value={form.GroupName}
            onChange={(e) => setForm({ ...form, GroupName: e.target.value })}
          />
        </label>
        <label className="stock-check">
          <input
            type="checkbox"
            checked={form.ShowInStockEntry}
            onChange={(e) =>
              setForm({ ...form, ShowInStockEntry: e.target.checked })
            }
          />
          Show in stock entry
        </label>
        <label className="stock-check">
          <input
            type="checkbox"
            checked={form.IsActive}
            onChange={(e) => setForm({ ...form, IsActive: e.target.checked })}
          />
          Active
        </label>
        {error && <p className="page-banner page-banner-error">{error}</p>}
        <div className="tag-modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button className="btn btn-primary">Save</button>
        </div>
      </form>
    </div>
  );
}

function UnitsTab({ units, onSaved }) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [decimals, setDecimals] = useState(false);
  const [error, setError] = useState("");
  const [edit, setEdit] = useState(null);

  async function add(e) {
    e.preventDefault();
    setError("");
    try {
      await saveStockMasters({
        Mode: "AddUnit",
        UnitCode: code,
        UnitName: name,
        AllowsDecimals: decimals,
      });
      setCode("");
      setName("");
      await onSaved();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <form className="stock-add stock-panel" onSubmit={add}>
        <label className="toolbar-field">
          <span>Unit code</span>
          <input
            className="control"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="e.g. BOX"
          />
        </label>
        <label className="toolbar-field">
          <span>Unit name</span>
          <input
            className="control"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Box"
          />
        </label>
        <label className="stock-check">
          <input
            type="checkbox"
            checked={decimals}
            onChange={(e) => setDecimals(e.target.checked)}
          />
          Allows decimals
        </label>
        <button className="btn btn-primary" type="submit">
          + Add
        </button>
      </form>
      {error && (
        <p className="page-banner page-banner-error" role="alert">
          {error}
        </p>
      )}
      <TableTools count={units.length} noun="unit" />
      <div className="table-wrap table-desktop table-scroll">
        <table className="data-table table-auto">
          <thead>
            <tr>
              <th>Code</th>
              <th>Name</th>
              <th>Quantity typed as</th>
              <th>Items</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {units.map((u) => (
              <tr key={u.unitId} className={u.isActive ? "" : "row-inactive"}>
                <td>{u.unitCode}</td>
                <td>{u.unitName}</td>
                <td>
                  {u.allowsDecimals ? "Up to 3 decimals" : "Whole numbers only"}
                </td>
                <td>{u.itemCount}</td>
                <td>{u.isActive ? "Active" : "Inactive"}</td>
                <td>
                  <button
                    type="button"
                    className="btn btn-link"
                    onClick={() => setEdit(u)}
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mobile-card-list">
        {units.map((u, i) => (
          <article
            key={u.unitId}
            className={`mobile-card ${u.isActive ? "" : "row-inactive"}`}
          >
            <div className="mobile-card-top">
              <span className="mobile-card-index">#{i + 1}</span>
              <strong className="mobile-card-id">
                {u.unitCode} · {u.unitName}
              </strong>
            </div>
            <dl className="mobile-card-meta">
              <div>
                <dt>Quantity typed as</dt>
                <dd>
                  {u.allowsDecimals ? "Up to 3 decimals" : "Whole numbers only"}
                </dd>
              </div>
              <div>
                <dt>Items</dt>
                <dd>{u.itemCount}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{u.isActive ? "Active" : "Inactive"}</dd>
              </div>
            </dl>
            <button
              type="button"
              className="btn btn-link"
              onClick={() => setEdit(u)}
            >
              Edit
            </button>
          </article>
        ))}
      </div>
      <p className="stock-panel">
        Units are kept short on purpose. Kgs. and KG from BUSY both become KG,
        and Gms. and G both become G.
      </p>
      {edit && (
        <UnitModal
          unit={edit}
          onCancel={() => setEdit(null)}
          onSaved={async () => {
            setEdit(null);
            await onSaved();
          }}
        />
      )}
    </>
  );
}

function UnitModal({ unit, onCancel, onSaved }) {
  const [form, setForm] = useState({
    UnitName: unit.unitName,
    AllowsDecimals: unit.allowsDecimals,
    IsActive: unit.isActive,
  });
  const [error, setError] = useState("");
  async function save(e) {
    e.preventDefault();
    try {
      await saveStockMasters({
        Mode: "UpdateUnit",
        UnitId: unit.unitId,
        ...form,
      });
      await onSaved();
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <div className="tag-modal-overlay" onClick={onCancel}>
      <form
        className="tag-modal"
        onClick={(e) => e.stopPropagation()}
        onSubmit={save}
      >
        <h3>Edit {unit.unitCode}</h3>
        <label className="login-field">
          <span>Unit name</span>
          <input
            value={form.UnitName}
            onChange={(e) => setForm({ ...form, UnitName: e.target.value })}
          />
        </label>
        <label className="stock-check">
          <input
            type="checkbox"
            checked={form.AllowsDecimals}
            onChange={(e) =>
              setForm({ ...form, AllowsDecimals: e.target.checked })
            }
          />
          Allows decimals
        </label>
        <label className="stock-check">
          <input
            type="checkbox"
            checked={form.IsActive}
            onChange={(e) => setForm({ ...form, IsActive: e.target.checked })}
          />
          Active
        </label>
        {error && <p className="page-banner page-banner-error">{error}</p>}
        <div className="tag-modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button className="btn btn-primary">Save</button>
        </div>
      </form>
    </div>
  );
}

function ItemsTab({
  data,
  items,
  total,
  page,
  search,
  groupId,
  inactive,
  pageSize,
  onSearch,
  onGroup,
  onInactive,
  onPage,
  onPageSize,
  onSaved,
}) {
  const [edit, setEdit] = useState(undefined);
  return (
    <>
      <div className="stock-add stock-panel">
        <label className="toolbar-field">
          <span>Search item</span>
          <input
            className="control"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Type part of a name"
          />
        </label>
        <div className="toolbar-field">
          <span>Show group</span>
          <Select
            label="Show group"
            value={groupId}
            placeholder="All groups"
            options={[
              { value: "", label: "All groups" },
              ...data.groups.map((g) => ({
                value: String(g.groupId),
                label: g.groupName,
              })),
            ]}
            onChange={onGroup}
          />
        </div>
        <label className="stock-check">
          <input
            type="checkbox"
            checked={inactive}
            onChange={(e) => onInactive(e.target.checked)}
          />
          Show inactive
        </label>
      </div>
      <TableTools count={total} noun="item">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setEdit(null)}
        >
          + Add item
        </button>
      </TableTools>
      <div className="table-wrap table-desktop table-scroll">
        <table className="data-table table-auto">
          <thead>
            <tr>
              <th>Item name</th>
              <th>Parent group</th>
              <th>Unit</th>
              <th>Price</th>
              <th>Pcs/case</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {items.rows.length === 0 && (
              <tr>
                <td colSpan={7} className="table-empty">
                  No items yet. Upload the Stock Status file from Data Uploads,
                  or add an item.
                </td>
              </tr>
            )}
            {items.rows.map((item) => (
              <tr
                key={item.itemId}
                className={item.isActive ? "" : "row-inactive"}
              >
                <td>
                  {item.itemName}
                  {item.skuCode ? ` · ${item.skuCode}` : ""}
                </td>
                <td>{item.groupName}</td>
                <td>{item.unitCode}</td>
                <td>{amount(item.price)}</td>
                <td>{item.pcsPerCase ?? "—"}</td>
                <td>{item.isActive ? "Active" : "Inactive"}</td>
                <td>
                  <button
                    type="button"
                    className="btn btn-link"
                    onClick={() => setEdit(item)}
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mobile-card-list">
        {items.rows.length === 0 && (
          <p className="table-empty">
            No items yet. Upload the Stock Status file from Data Uploads, or add
            an item.
          </p>
        )}
        {items.rows.map((item, i) => (
          <article
            key={item.itemId}
            className={`mobile-card ${item.isActive ? "" : "row-inactive"}`}
          >
            <div className="mobile-card-top">
              <span className="mobile-card-index">#{items.start + i + 1}</span>
              <strong className="mobile-card-id">
                {item.itemName}
                {item.skuCode ? ` · ${item.skuCode}` : ""}
              </strong>
            </div>
            <dl className="mobile-card-meta">
              <div>
                <dt>Parent group</dt>
                <dd>{item.groupName}</dd>
              </div>
              <div>
                <dt>Unit</dt>
                <dd>{item.unitCode}</dd>
              </div>
              <div>
                <dt>Price</dt>
                <dd>{amount(item.price)}</dd>
              </div>
              <div>
                <dt>Pcs/case</dt>
                <dd>{item.pcsPerCase ?? "—"}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{item.isActive ? "Active" : "Inactive"}</dd>
              </div>
            </dl>
            <button
              type="button"
              className="btn btn-link"
              onClick={() => setEdit(item)}
            >
              Edit
            </button>
          </article>
        ))}
      </div>
      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        onPage={onPage}
        onPageSize={onPageSize}
      />
      {edit !== undefined && (
        <ItemModal
          item={edit}
          groups={data.groups}
          units={data.units}
          onCancel={() => setEdit(undefined)}
          onSaved={async () => {
            setEdit(undefined);
            await onSaved();
          }}
        />
      )}
    </>
  );
}

function ItemModal({ item, groups, units, onCancel, onSaved }) {
  const [form, setForm] = useState({
    ItemName: item?.itemName || "",
    SkuCode: item?.skuCode || "",
    GroupId: item ? String(item.groupId) : "",
    UnitId: item ? String(item.unitId) : "",
    Price: item ? String(item.price) : "0",
    PcsPerCase: item?.pcsPerCase ? String(item.pcsPerCase) : "",
    IsActive: item ? item.isActive : true,
  });
  const [error, setError] = useState("");
  async function save(e) {
    e.preventDefault();
    try {
      await saveStockMasters({
        Mode: item ? "UpdateItem" : "AddItem",
        ItemId: item?.itemId,
        ...form,
        GroupId: Number(form.GroupId),
        UnitId: Number(form.UnitId),
      });
      await onSaved();
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <div className="tag-modal-overlay" onClick={onCancel}>
      <form
        className="tag-modal"
        onClick={(e) => e.stopPropagation()}
        onSubmit={save}
      >
        <h3>{item ? "Edit item" : "Add item"}</h3>
        <p className="tag-modal-sub">Use the same spelling as in BUSY.</p>
        <label className="login-field">
          <span>Item name</span>
          <input
            value={form.ItemName}
            onChange={(e) => setForm({ ...form, ItemName: e.target.value })}
          />
        </label>
        <div className="login-field">
          <span>Parent group</span>
          <Select
            label="Parent group"
            value={form.GroupId}
            options={groups
              .filter((g) => g.isActive || String(g.groupId) === form.GroupId)
              .map((g) => ({ value: String(g.groupId), label: g.groupName }))}
            onChange={(GroupId) => setForm({ ...form, GroupId })}
          />
        </div>
        <label className="login-field">
          <span>SKU code (optional)</span>
          <input
            value={form.SkuCode}
            onChange={(e) => setForm({ ...form, SkuCode: e.target.value })}
          />
        </label>
        <div className="login-field">
          <span>Unit</span>
          <Select
            label="Unit"
            value={form.UnitId}
            options={units
              .filter((u) => u.isActive || String(u.unitId) === form.UnitId)
              .map((u) => ({ value: String(u.unitId), label: u.unitCode }))}
            onChange={(UnitId) => setForm({ ...form, UnitId })}
          />
        </div>
        <label className="login-field">
          <span>Price per unit</span>
          <input
            value={form.Price}
            onChange={(e) => setForm({ ...form, Price: e.target.value })}
          />
        </label>
        <label className="login-field">
          <span>Pieces per case (optional)</span>
          <input
            value={form.PcsPerCase}
            onChange={(e) => setForm({ ...form, PcsPerCase: e.target.value })}
          />
        </label>
        {item && (
          <label className="stock-check">
            <input
              type="checkbox"
              checked={form.IsActive}
              onChange={(e) => setForm({ ...form, IsActive: e.target.checked })}
            />
            Active
          </label>
        )}
        {error && <p className="page-banner page-banner-error">{error}</p>}
        <div className="tag-modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button className="btn btn-primary">Save</button>
        </div>
      </form>
    </div>
  );
}
