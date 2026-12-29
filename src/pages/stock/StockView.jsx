import { useMemo, useState } from "react";

import { Link } from "react-router-dom";

import { ChartIcon } from "../../components/Icons";
import { ListSkeleton } from "../../components/LoadingState";
import EmptyState from "../../components/ui/EmptyState";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import TableTools from "../../components/ui/TableTools";
import { useAccess } from "../../lib/access";
import { fetchStockDates, fetchStockView, voidStockCount } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { paginate } from "../../lib/paginate";
import { invalidate, useResource } from "../../lib/useResource";
import { downloadExcel, numbered } from "../reports/reportFile";
import { amount } from "../uploads/uploadFormat";
import { formatQty } from "./stockQty";

import "./stock.css";

const COLUMNS = [
  { heading: "Parent group", value: (r) => r.groupName },
  { heading: "Item", value: (r) => r.itemName },
  { heading: "Unit", value: (r) => r.unitCode },
  { heading: "Quantity", value: (r) => r.quantity },
  { heading: "Change vs previous count", value: (r) => r.change },
  { heading: "Price", kind: "money", value: (r) => r.price },
  { heading: "Amount", kind: "money", value: (r) => r.amount },
  { heading: "Entry no.", value: (r) => r.countNo },
];

function changeClass(change) {
  if (change == null) return "";
  if (change > 0) return "stock-change up";
  if (change < 0) return "stock-change down";
  return "";
}

function changeText(change) {
  if (change == null) return "—";
  return `${change > 0 ? "+" : ""}${formatQty(change)}`;
}

export default function StockView() {
  const access = useAccess();
  const canVoid = access.pages.some((page) => page.key === "stock.masters");
  const entryPath = access.pages.find(
    (page) => page.key === "stock.entry",
  )?.path;
  const [month, setMonth] = useState("");
  const [date, setDate] = useState("");
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [voiding, setVoiding] = useState(null);

  const dates = useResource(`stock-view-dates:${month}`, () =>
    fetchStockDates({ month }),
  );
  const list = dates.data?.dates ?? [];
  const selected = date || list[0]?.countDate || "";
  const view = useResource(
    selected ? `stock-view:${selected}:${search}:${group}` : "stock-view:none",
    () =>
      selected ?
        fetchStockView({ date: selected, search, group })
      : Promise.resolve({ items: [], totalAmount: 0 }),
  );
  const allOnDate = useResource(
    selected ? `stock-view:${selected}::` : "stock-view-groups:none",
    () =>
      selected ?
        fetchStockView({ date: selected })
      : Promise.resolve({ items: [], totalAmount: 0 }),
  );
  const items = useMemo(() => view.data?.items ?? [], [view.data]);
  const shown = paginate(items, page, pageSize);
  const groups = useMemo(
    () => [
      ...new Set((allOnDate.data?.items ?? []).map((row) => row.groupName)),
    ],
    [allOnDate.data],
  );
  const current = list.find((d) => d.countDate === selected);

  const grouped = [];
  let last = "";
  for (const row of shown.rows) {
    if (row.groupName !== last) {
      grouped.push({ group: row.groupName });
      last = row.groupName;
    }
    grouped.push(row);
  }

  function chooseDate(next) {
    setDate(next);
    setPage(1);
  }

  return (
    <div className="table-page">
      {(dates.error || view.error) && (
        <p className="page-banner page-banner-error" role="alert">
          {dates.error || view.error}
        </p>
      )}
      {dates.loading && (
        <ListSkeleton
          headings={["Item", "Quantity", "Amount"]}
          cardLabels={["Quantity"]}
          rows={6}
        />
      )}
      {dates.data && list.length === 0 && (
        <EmptyState
          icon={<ChartIcon size={22} />}
          title="No stock counts yet"
          hint={
            entryPath ?
              "Enter a count on Stock Entry. Submitted counts appear here by date."
            : "Submitted counts appear here by date."
          }
        >
          {entryPath && (
            <Link to={entryPath} className="btn btn-primary">
              Open Stock Entry
            </Link>
          )}
        </EmptyState>
      )}
      {list.length > 0 && (
        <div className="stock-view">
          <aside className="stock-dates">
            <label className="toolbar-field">
              <span>Month</span>
              <input
                className="control"
                type="month"
                value={month}
                onChange={(e) => {
                  setMonth(e.target.value);
                  setDate("");
                  setPage(1);
                }}
              />
            </label>
            {list.map((row) => (
              <button
                key={row.countDate}
                type="button"
                aria-current={row.countDate === selected}
                onClick={() => chooseDate(row.countDate)}
              >
                <b>{formatDate(row.countDate)}</b>
                <small>
                  {amount(row.totalAmount)} · {row.itemCount}{" "}
                  {row.itemCount === 1 ? "item" : "items"} ·{" "}
                  {row.people.join(", ")}
                </small>
              </button>
            ))}
          </aside>
          <section>
            <div className="stock-add">
              <label className="toolbar-field">
                <span>Search item</span>
                <input
                  className="control"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Type any part of the name"
                />
              </label>
              <div className="toolbar-field">
                <span>Parent group</span>
                <Select
                  label="Parent group"
                  value={group}
                  placeholder="All groups"
                  options={[
                    { value: "", label: "All groups" },
                    ...groups.map((name) => ({ value: name, label: name })),
                  ]}
                  onChange={(next) => {
                    setGroup(next);
                    setPage(1);
                  }}
                />
              </div>
            </div>
            <TableTools
              count={items.length}
              noun="item"
              note={selected ? `Count of ${formatDate(selected)}` : ""}
            >
              <button
                type="button"
                className="btn btn-secondary"
                disabled={!items.length}
                onClick={() =>
                  downloadExcel(`Stock ${selected}`, {
                    title: "Stock",
                    ...numbered(COLUMNS, items),
                  })
                }
              >
                Export Excel
              </button>
            </TableTools>
            <div className="table-wrap table-desktop table-scroll">
              <table className="data-table table-auto">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Unit</th>
                    <th>Quantity</th>
                    <th>Change vs previous count</th>
                    <th>Price</th>
                    <th>Amount</th>
                    <th>Entry no.</th>
                  </tr>
                </thead>
                <tbody>
                  {grouped.map((row, i) =>
                    row.group ?
                      <tr key={`g-${row.group}`} className="stock-group-row">
                        <td colSpan={7}>{row.group}</td>
                      </tr>
                    : <tr key={`${row.countNo}-${row.itemId}-${i}`}>
                        <td>{row.itemName}</td>
                        <td>{row.unitCode}</td>
                        <td>{formatQty(row.quantity)}</td>
                        <td className={changeClass(row.change)}>
                          {changeText(row.change)}
                        </td>
                        <td>{amount(row.price)}</td>
                        <td>{amount(row.amount)}</td>
                        <td>{row.countNo}</td>
                      </tr>,
                  )}
                </tbody>
              </table>
            </div>
            <div className="mobile-card-list">
              {grouped.map((row, i) =>
                row.group ?
                  <p key={`g-${row.group}`} className="stock-group-card">
                    {row.group}
                  </p>
                : <article
                    className="mobile-card"
                    key={`${row.countNo}-${row.itemId}-${i}`}
                  >
                    <div className="mobile-card-top">
                      <strong className="mobile-card-id">{row.itemName}</strong>
                    </div>
                    <dl className="mobile-card-meta">
                      <div>
                        <dt>Unit</dt>
                        <dd>{row.unitCode}</dd>
                      </div>
                      <div>
                        <dt>Quantity</dt>
                        <dd>{formatQty(row.quantity)}</dd>
                      </div>
                      <div>
                        <dt>Change vs previous count</dt>
                        <dd className={changeClass(row.change)}>
                          {changeText(row.change)}
                        </dd>
                      </div>
                      <div>
                        <dt>Price</dt>
                        <dd>{amount(row.price)}</dd>
                      </div>
                      <div>
                        <dt>Amount</dt>
                        <dd>{amount(row.amount)}</dd>
                      </div>
                      <div>
                        <dt>Entry no.</dt>
                        <dd>{row.countNo}</dd>
                      </div>
                    </dl>
                  </article>,
              )}
            </div>
            <Pagination
              page={shown.page}
              pageSize={pageSize}
              total={items.length}
              onPage={setPage}
              onPageSize={(value) => {
                setPageSize(Number(value));
                setPage(1);
              }}
            />
            <div className="stock-foot">
              <span>
                {items.length} {items.length === 1 ? "item" : "items"} shown
              </span>
              <strong>Amount {amount(view.data?.totalAmount || 0)}</strong>
            </div>
            {canVoid && current && (
              <div className="stock-panel">
                <h3>Entries on this date</h3>
                {current.entries.map((entry) => (
                  <p key={entry.countId}>
                    {entry.countNo} · {entry.submittedBy} · {entry.itemCount}{" "}
                    {entry.itemCount === 1 ? "item" : "items"}{" "}
                    <button
                      type="button"
                      className="btn btn-link"
                      onClick={() => setVoiding(entry)}
                    >
                      Void
                    </button>
                  </p>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
      {voiding && (
        <VoidModal
          entry={voiding}
          onCancel={() => setVoiding(null)}
          onDone={async () => {
            setVoiding(null);
            invalidate("stock-view");
            invalidate("stock-entry:");
            await dates.reload();
            await view.reload();
          }}
        />
      )}
    </div>
  );
}

function VoidModal({ entry, onCancel, onDone }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  async function save(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await voidStockCount(entry.countId, reason.trim());
      await onDone();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }
  return (
    <div className="tag-modal-overlay" onClick={saving ? undefined : onCancel}>
      <form
        className="tag-modal"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        onSubmit={save}
      >
        <h3>Void {entry.countNo}?</h3>
        <p className="tag-modal-sub">
          Those items can be counted again on this date. The record is kept.
        </p>
        <label className="login-field">
          <span>Reason</span>
          <textarea
            className="control"
            rows={3}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="For example: wrong quantity"
            required
            autoFocus
          />
        </label>
        {error && <p className="page-banner page-banner-error">{error}</p>}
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
            className="btn btn-danger"
            disabled={saving || !reason.trim()}
          >
            {saving ? "Voiding…" : "Void"}
          </button>
        </div>
      </form>
    </div>
  );
}
