import { useCallback, useRef, useState } from "react";

import { Link } from "react-router-dom";

import { ListSkeleton } from "../../components/LoadingState";
import DatePicker from "../../components/ui/DatePicker";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import SortHeading from "../../components/ui/SortHeading";
import TableTools from "../../components/ui/TableTools";
import { useAccess } from "../../lib/access";
import {
  addStock,
  fetchStockEntryOptions,
  fetchStockView,
  voidStockCount,
} from "../../lib/api";
import { toIsoDay } from "../../lib/format";
import { paginate, skeletonRows } from "../../lib/paginate";
import { invalidate, useResource } from "../../lib/useResource";
import DownloadButtons from "../reports/DownloadButtons";
import {
  downloadExcel,
  downloadPdf,
  numbered,
  period,
} from "../reports/reportFile";
import ReportForm from "../reports/ReportForm";
import { sortRows } from "../reports/reportRows";
import { useReportFilters } from "../reports/useReportFilters";
import { fileDate } from "../uploads/uploadFormat";
import ItemSearch from "./ItemSearch";
import { formatQty, quantityProblem } from "./stockQty";

import "../uploads/uploads.css";
import "./stock.css";

const changeText = (change) =>
  change == null ? "—" : `${change > 0 ? "+" : ""}${formatQty(change)}`;

const COLUMNS = [
  { heading: "Date", kind: "date", value: (r) => r.countDate },
  { heading: "Entry No.", value: (r) => r.countNo },
  { heading: "Parent Group", value: (r) => r.groupName },
  { heading: "Item", value: (r) => r.itemName },
  { heading: "Unit", value: (r) => r.unitCode },
  { heading: "Quantity", value: (r) => r.quantity, right: true },
  { heading: "Change vs Previous", value: (r) => r.change, right: true },
  { heading: "Added By", value: (r) => r.submittedBy },
];
const FILTERS = ["search", "group", "from", "to"];
const keyOf = (r) => `${r.countId}-${r.itemId}`;
const viewKey = (filters) => `stock-view:${JSON.stringify(filters)}`;

function show({ heading, kind, right, value }, row) {
  const v = value(row);
  if (kind === "date") return fileDate(v);
  if (heading === "Change vs Previous")
    return (
      <span
        className={`stock-change ${
          v > 0 ? "up"
          : v < 0 ? "down"
          : ""
        }`}
      >
        {changeText(v)}
      </span>
    );
  return right ? formatQty(v) : v;
}

/** Every stock count in a date range, and where new ones are added. */
export default function Stock() {
  const access = useAccess();
  const canAdd = access.pages.some((p) => p.key === "stock.entry");
  const canVoid = access.role === "Admin" || access.role === "SuperAdmin";
  const [voiding, setVoiding] = useState(null);
  const [voids, setVoids] = useState(0);
  const filters = useReportFilters(FILTERS, { atOnce: true });
  const { page, pageSize, get, update, asked, draft, setDraft } = filters;
  const { sort, sortBy } = filters;
  const key = viewKey(asked);
  const fetcher = useCallback(
    () => fetchStockView(JSON.parse(key.slice("stock-view:".length))),
    [key],
  );
  const { data, error, loading, refreshing, reload } = useResource(
    key,
    fetcher,
    { keepPrevious: true },
  );

  const sorter = COLUMNS.find((c) => c.heading === sort.name);
  const items = data?.items ?? [];
  const rows = sorter ? sortRows(items, sorter.value, sort.down) : items;
  const shown = paginate(rows, page, pageSize);
  const headings = [
    "#",
    ...COLUMNS.map((c) => c.heading),
    ...(canVoid ? ["Action"] : []),
  ];
  const groups = [...new Set([...(data?.groups ?? []), draft.group])].filter(
    Boolean,
  );
  const emptyText =
    FILTERS.some(get) ? "No stock counts match these filters."
    : canAdd ? "No stock counts yet. Add one above."
    : "No stock counts yet.";

  const name = `Stock Count ${period(asked)}`;
  const table = {
    title: "Stock Count",
    note: `Dates: ${period(asked)} · ${rows.length} entries`,
    ...numbered(COLUMNS, rows),
  };

  function afterAdd(day) {
    invalidate("stock-view");
    // The new entry is first on page 1, which a filter might hide.
    const outside =
      (asked.from && day < asked.from) || (asked.to && day > asked.to);
    update({
      search: "",
      group: "",
      sort: "",
      dir: "",
      ...(outside && { from: day, to: day }),
    });
  }

  const actions = (row) => (
    <div className="gp-actions">
      <button
        type="button"
        className="btn btn-secondary btn-sm gp-delete"
        onClick={() => setVoiding(row)}
        aria-label={`Void ${row.itemName} on ${fileDate(row.countDate)}`}
      >
        Void
      </button>
    </div>
  );

  return (
    <div className="table-page">
      {canAdd && <AddStock onAdded={afterAdd} voids={voids} />}
      <ReportForm
        filters={filters}
        placeholder="Item, group, entry no. or person"
        dateName="Count date"
        busy={loading || refreshing}
        onGenerate={() =>
          filters.submit((next, same) =>
            same ? reload() : invalidate(viewKey(next)),
          )
        }
      >
        <div className="toolbar-field">
          <span>Parent group</span>
          <Select
            label="Parent group"
            value={draft.group}
            options={[
              { value: "", label: "All groups" },
              ...groups.map((g) => ({ value: g, label: g })),
            ]}
            onChange={(group) => setDraft({ ...draft, group })}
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
          cardLabels={["Date", "Parent Group", "Quantity"]}
          rows={skeletonRows(pageSize)}
        />
      )}

      {data && (
        <div
          className={refreshing ? "is-refreshing" : ""}
          aria-busy={refreshing}
        >
          <TableTools count={rows.length} noun="entry" many="entries">
            <DownloadButtons
              disabled={!rows.length || refreshing}
              onExcel={() => downloadExcel(name, table)}
              onPdf={() => downloadPdf(name, [table])}
            />
          </TableTools>
          <div className="table-wrap table-desktop table-scroll">
            <table className="data-table table-auto upl-rows">
              <thead>
                <tr>
                  <th>#</th>
                  {COLUMNS.map(({ heading, right }) => (
                    <SortHeading
                      key={heading}
                      name={heading}
                      sort={sort}
                      onSort={sortBy}
                      className={right ? "num rv-head" : "rv-head"}
                    >
                      {heading}
                    </SortHeading>
                  ))}
                  {canVoid && <th>Action</th>}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={headings.length} className="table-empty">
                      {emptyText}
                    </td>
                  </tr>
                )}
                {shown.rows.map((row, i) => (
                  <tr key={keyOf(row)}>
                    <td>{shown.start + i + 1}</td>
                    {COLUMNS.map((column) => (
                      <td
                        key={column.heading}
                        className={column.right ? "num" : ""}
                      >
                        {column.heading === "Item" ?
                          <div className="upl-long pv-supplier">
                            {row.itemName}
                          </div>
                        : show(column, row)}
                      </td>
                    ))}
                    {canVoid && <td>{actions(row)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mobile-card-list">
            {rows.length === 0 && <p className="table-empty">{emptyText}</p>}
            {shown.rows.map((row, i) => (
              <article className="mobile-card" key={keyOf(row)}>
                <div className="mobile-card-top">
                  <span className="mobile-card-index">
                    #{shown.start + i + 1}
                  </span>
                  <strong className="mobile-card-id">{row.itemName}</strong>
                </div>
                <dl className="mobile-card-meta">
                  {COLUMNS.filter((c) => c.heading !== "Item").map((column) => (
                    <div key={column.heading}>
                      <dt>{column.heading}</dt>
                      <dd>{show(column, row)}</dd>
                    </div>
                  ))}
                </dl>
                {canVoid && actions(row)}
              </article>
            ))}
          </div>

          <Pagination
            page={shown.page}
            pageSize={pageSize}
            total={rows.length}
            onPage={(next) => update({ page: next })}
            onPageSize={(size) => update({ size })}
          />
        </div>
      )}

      {voiding && (
        <VoidModal
          entry={voiding}
          onCancel={() => setVoiding(null)}
          onDone={() => {
            setVoiding(null);
            setVoids((n) => n + 1);
            invalidate("stock-view");
          }}
        />
      )}
    </div>
  );
}

/** Saves one item at a time, then is ready for the next. */
function AddStock({ onAdded, voids }) {
  const access = useAccess();
  const mastersPath = access.pages.find((p) => p.key === "stock.masters")?.path;
  const today = toIsoDay(new Date());
  const [date, setDate] = useState(today);
  const [groupId, setGroupId] = useState("");
  const [itemId, setItemId] = useState(null);
  const [qty, setQty] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  // "Added …" is out of date once an entry is voided.
  const [seenVoids, setSeenVoids] = useState(voids);
  if (seenVoids !== voids) {
    setSeenVoids(voids);
    setDone("");
  }
  const [saving, setSaving] = useState(false);
  const sending = useRef(false);
  const itemPick = useRef(null);
  const qtyInput = useRef(null);

  const options = useResource("stock-entry", fetchStockEntryOptions);
  const onDay = useResource(viewKey({ from: date, to: date }), () =>
    fetchStockView({ from: date, to: date }),
  );
  const all = options.data?.items ?? [];
  const groupItems =
    groupId ? all.filter((row) => String(row.groupId) === groupId) : all;
  const counted = new Set((onDay.data?.items ?? []).map((r) => r.itemId));
  const item = all.find((row) => row.itemId === itemId);
  const problem =
    !item ? ""
    : counted.has(item.itemId) ?
      `${item.itemName} is already counted on ${fileDate(date)}.`
    : qty ? quantityProblem(qty, item.allowsDecimals)
    : "";
  const shownError = problem || error;
  const failed = [options, onDay].filter((r) => r.error);

  function edit(set, value) {
    set(value);
    setError("");
    setDone("");
  }

  async function save(e) {
    e.preventDefault();
    if (sending.current) return;
    setDone("");
    if (!item) return setError("Choose an item.");
    const invalid = problem || quantityProblem(qty, item.allowsDecimals);
    if (invalid) return setError(invalid);
    sending.current = true;
    setSaving(true);
    setError("");
    const quantity = Number(qty.replace(/,/g, ""));
    try {
      const result = await addStock({
        CountDate: date,
        ItemId: item.itemId,
        Quantity: quantity,
      });
      setItemId(null);
      setQty("");
      setDone(
        `Added ${item.itemName}: ${formatQty(quantity)} ${item.unitCode} (${result.countNo}).`,
      );
      onAdded(date);
      itemPick.current?.querySelector("button")?.focus();
    } catch (err) {
      setError(err.message);
      // Someone else may have added it meanwhile.
      invalidate("stock-view");
    } finally {
      sending.current = false;
      setSaving(false);
    }
  }

  return (
    <form
      className="table-toolbar stock-add"
      aria-labelledby="add-stock"
      onSubmit={save}
      noValidate
    >
      <div className="stock-add-head">
        <h2 id="add-stock">Add Stock</h2>
        <span>Each item is saved as soon as you add it.</span>
      </div>
      {options.data && !all.length ?
        <p className="upl-hint">
          There are no items to add stock for.{" "}
          {mastersPath ?
            <Link to={mastersPath} className="btn btn-link">
              Add items in Stock Masters
            </Link>
          : "Ask an Admin to add items."}
        </p>
      : <>
          <div className="toolbar-field">
            <span>Counting date</span>
            <DatePicker
              label="Counting date"
              value={date}
              max={today}
              onChange={(next) => next && edit(setDate, next)}
            />
          </div>
          <div className="toolbar-field stock-add-group">
            <span>Parent group</span>
            <Select
              label="Parent group of item"
              value={groupId}
              options={[
                { value: "", label: "All groups" },
                ...(options.data?.groups ?? []).map((g) => ({
                  value: String(g.groupId),
                  label: g.groupName,
                })),
              ]}
              onChange={(next) => {
                edit(setGroupId, next);
                setItemId(null);
              }}
            />
          </div>
          <div className="toolbar-field toolbar-grow" ref={itemPick}>
            <span>Item</span>
            <ItemSearch
              items={groupItems}
              counted={counted}
              value={itemId}
              disabled={!options.data}
              placeholder={options.loading ? "Loading items…" : "Choose item"}
              onChange={(next) => {
                edit(setItemId, next);
                qtyInput.current?.focus();
              }}
            />
          </div>
          <label className="toolbar-field stock-add-qty">
            <span>Quantity{item && ` (${item.unitCode})`}</span>
            <input
              ref={qtyInput}
              className="control"
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={qty}
              onChange={(e) => edit(setQty, e.target.value)}
            />
          </label>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={saving || !all.length}
          >
            {saving ? "Saving…" : "+ Add Stock"}
          </button>
        </>
      }
      {shownError && (
        <p className="page-banner page-banner-error" role="alert">
          {shownError}
        </p>
      )}
      {failed.length > 0 && (
        <div className="page-banner page-banner-error" role="alert">
          {failed[0].error}{" "}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => failed.forEach((r) => r.reload())}
          >
            Try again
          </button>
        </div>
      )}
      {done && (
        <p className="page-banner upl-sent" role="status">
          {done}
        </p>
      )}
    </form>
  );
}

function VoidModal({ entry, onCancel, onDone }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function confirm(e) {
    e.preventDefault();
    if (saving) return;
    setError("");
    setSaving(true);
    try {
      await voidStockCount(entry.countId, reason.trim());
      onDone();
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
        aria-labelledby="void-stock"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && !saving && onCancel()}
        onSubmit={confirm}
      >
        <h3 id="void-stock">Void {entry.countNo}?</h3>
        <p className="tag-modal-sub">
          {entry.itemName} · {formatQty(entry.quantity)} {entry.unitCode} ·{" "}
          {fileDate(entry.countDate)}
        </p>
        <p className="user-status-note">
          {entry.entryItems > 1 ?
            `All ${entry.entryItems} items in this entry will no longer be shown and can`
          : "It will no longer be shown and the item can"}{" "}
          be counted again on this date. The record, your name and the reason
          are kept.
        </p>
        <label className="login-field">
          <span>Reason for voiding</span>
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
            type="submit"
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
