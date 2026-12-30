import { useCallback, useEffect, useRef, useState } from "react";

import { Link, useNavigate } from "react-router-dom";

import { AlertIcon, ChartIcon, CheckIcon } from "../../components/Icons";
import { ListSkeleton } from "../../components/LoadingState";
import DatePicker from "../../components/ui/DatePicker";
import EmptyState from "../../components/ui/EmptyState";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import SortHeading from "../../components/ui/SortHeading";
import TableTools from "../../components/ui/TableTools";
import { useAccess } from "../../lib/access";
import {
  addStock,
  deleteStockEntry,
  fetchStockDates,
  fetchStockEntryOptions,
  fetchStockView,
} from "../../lib/api";
import { toIsoDay } from "../../lib/format";
import { paginate, skeletonRows } from "../../lib/paginate";
import { ResetContext, useResetPage } from "../../lib/resetPage";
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
import { showAdded } from "./stockFilters";
import { formatQty, quantityProblem, toQuantity } from "./stockQty";

import "./stock.css";

/** The downloaded file's columns. */
const FILE_COLUMNS = [
  { heading: "Date", kind: "date", value: (r) => r.countDate },
  { heading: "Entry No.", value: (r) => r.countNo },
  { heading: "Parent Group", value: (r) => r.groupName },
  { heading: "Item", value: (r) => r.itemName },
  { heading: "Unit", value: (r) => r.unitCode },
  { heading: "Quantity", value: (r) => r.quantity },
  { heading: "Added By", value: (r) => r.submittedBy },
];

function Quantity({ row }) {
  return (
    <span className="stock-qty">
      <b>{formatQty(row.quantity)}</b> <small>{row.unitCode}</small>
    </span>
  );
}

/** The table's columns; the unit sits beside the quantity. */
const COLUMNS = [
  {
    heading: "Date",
    value: (r) => r.countDate,
    show: (r) => fileDate(r.countDate),
  },
  {
    heading: "Item",
    cell: "stock-item",
    value: (r) => r.itemName,
    show: (r) => r.itemName,
  },
  {
    heading: "Parent Group",
    cell: "stock-minor",
    value: (r) => r.groupName,
    show: (r) => r.groupName,
  },
  {
    heading: "Quantity",
    value: (r) => r.quantity,
    show: (r) => <Quantity row={r} />,
  },
  {
    heading: "Entry No.",
    cell: "stock-minor",
    value: (r) => r.countNo,
    show: (r) => r.countNo,
  },
  {
    heading: "Added By",
    cell: "stock-minor",
    value: (r) => r.submittedBy,
    show: (r) => r.submittedBy,
  },
];
const FILTERS = ["search", "group", "from", "to"];
const viewKey = (filters) => `stock-view:${JSON.stringify(filters)}`;

function rangeText({ from, to }) {
  if (from && from === to) return fileDate(from);
  if (from && to) return `${fileDate(from)} – ${fileDate(to)}`;
  if (from) return `From ${fileDate(from)}`;
  return to ? `Up to ${fileDate(to)}` : "All dates";
}

/** Every stock entry in a date range, and where new ones are added. */
export default function Stock() {
  const access = useAccess();
  const navigate = useNavigate();
  const canAdd = access.pages.some((p) => p.key === "stock.entry");
  const [added, setAdded] = useState(null); // the entry just saved
  const [round, setRound] = useState(0);
  const revealRef = useRef(null); // the list's way to bring a new entry in view
  const days = useResource("stock-view-dates", fetchStockDates);

  // Reset starts the list over and leaves what is typed in Add Stock.
  function reset() {
    invalidate("");
    navigate(".", { replace: true });
    setAdded(null);
    setRound((n) => n + 1);
  }

  return (
    <div className="table-page stock-page">
      {canAdd && (
        <AddStock
          added={added}
          days={days}
          onAdded={(entry) => {
            setAdded(entry);
            revealRef.current?.(entry.countDate);
          }}
        />
      )}
      <ResetContext.Provider value={reset}>
        <Entries
          key={round}
          canAdd={canAdd}
          canDelete={access.role === "Admin" || access.role === "SuperAdmin"}
          added={added}
          latest={days.data?.dates[0]?.countDate}
          revealRef={revealRef}
          onDeleted={(id) => id === added?.countId && setAdded(null)}
        />
      </ResetContext.Provider>
    </div>
  );
}

function Entries({ canAdd, canDelete, added, latest, revealRef, onDeleted }) {
  const reset = useResetPage();
  const [deleting, setDeleting] = useState(null);
  const filters = useReportFilters(FILTERS, { atOnce: true });
  const { page, pageSize, get, update, today, asked, draft, setDraft } =
    filters;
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
    ...(canDelete ? ["Action"] : []),
  ];
  const groups = [...new Set([...(data?.groups ?? []), draft.group])].filter(
    Boolean,
  );
  const filtered = FILTERS.some(get);

  const name = `Stock Entries ${period(asked)}`;
  const table = {
    title: "Stock Entries",
    note: `Dates: ${period(asked)} · ${rows.length} ${rows.length === 1 ? "entry" : "entries"}`,
    ...numbered(FILE_COLUMNS, rows),
  };

  // Uses the filters of now, and does nothing once the page is left.
  useEffect(() => {
    revealRef.current = (day) => update(showAdded(asked, day, today));
    return () => {
      revealRef.current = null;
    };
  }, [revealRef, update, asked, today]);

  const isNew = (row) => (row.countId === added?.countId ? "stock-new" : "");

  const actions = (row) => (
    <button
      type="button"
      className="btn btn-sm stock-delete"
      onClick={() => setDeleting(row)}
      aria-label={`Delete ${row.countNo}, ${row.itemName} on ${fileDate(row.countDate)}`}
    >
      Delete
    </button>
  );

  return (
    <>
      <ReportForm
        filters={filters}
        className="stock-filters"
        placeholder="Item, group, entry no. or person"
        searchLabel="Search entries"
        dateName="Entry"
        busy={loading || refreshing}
        onGenerate={() =>
          filters.submit((next, same) =>
            same ? reload() : invalidate(viewKey(next)),
          )
        }
      >
        <div className="toolbar-field">
          <span>Filter by group</span>
          <Select
            label="Filter by group"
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
        <div
          className="page-banner page-banner-error stock-failed"
          role="alert"
        >
          <span>{error}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={reload}
          >
            Try again
          </button>
        </div>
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
          <TableTools
            count={rows.length}
            noun="entry"
            many="entries"
            badge={<span className="stock-range">{rangeText(asked)}</span>}
          >
            {rows.length > 0 && (
              <DownloadButtons
                disabled={refreshing || Boolean(error)}
                onExcel={() => downloadExcel(name, table)}
                onPdf={() => downloadPdf(name, [table])}
              />
            )}
          </TableTools>
          {rows.length === 0 ?
            <div className="recon-card">
              {filtered ?
                <EmptyState
                  icon={<ChartIcon size={26} />}
                  title="No stock entries match these filters"
                  hint="Try other dates, another group or a shorter search."
                >
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={reset}
                  >
                    Clear filters
                  </button>
                </EmptyState>
              : latest ?
                <EmptyState
                  icon={<ChartIcon size={26} />}
                  title="No stock entries in these dates"
                  hint={`The latest entries are from ${fileDate(latest)}.`}
                >
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => update({ from: latest, to: latest })}
                  >
                    Show latest entries
                  </button>
                </EmptyState>
              : <EmptyState
                  icon={<ChartIcon size={26} />}
                  title="No stock entries yet"
                  hint={
                    canAdd ?
                      "Choose an item and enter its quantity above. Each entry shows here."
                    : "Entries show here once stock is added."
                  }
                />
              }
            </div>
          : <>
              <div className="table-wrap table-desktop table-scroll">
                <table className="data-table table-auto stock-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      {COLUMNS.map(({ heading, cell }) => (
                        <SortHeading
                          key={heading}
                          name={heading}
                          sort={sort}
                          onSort={sortBy}
                          className={cell}
                        >
                          {heading}
                        </SortHeading>
                      ))}
                      {canDelete && <th className="stock-act">Action</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {shown.rows.map((row, i) => (
                      <tr key={row.countId} className={isNew(row)}>
                        <td className="stock-index">{shown.start + i + 1}</td>
                        {COLUMNS.map((column) => (
                          <td key={column.heading} className={column.cell}>
                            {column.show(row)}
                          </td>
                        ))}
                        {canDelete && (
                          <td className="stock-act">{actions(row)}</td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mobile-card-list">
                {shown.rows.map((row, i) => (
                  <article
                    className={`mobile-card stock-card ${isNew(row)}`}
                    key={row.countId}
                  >
                    <div className="mobile-card-top">
                      <span className="mobile-card-index">
                        #{shown.start + i + 1}
                      </span>
                      <div>
                        <strong className="mobile-card-id">
                          {row.itemName}
                        </strong>
                        <small>{row.groupName}</small>
                      </div>
                    </div>
                    <Quantity row={row} />
                    <div className="stock-card-foot">
                      <small>
                        {fileDate(row.countDate)} · {row.countNo} ·{" "}
                        {row.submittedBy}
                      </small>
                      {canDelete && actions(row)}
                    </div>
                  </article>
                ))}
              </div>
            </>
          }

          <Pagination
            page={shown.page}
            pageSize={pageSize}
            total={rows.length}
            onPage={(next) => update({ page: next })}
            onPageSize={(size) => update({ size })}
          />
        </div>
      )}

      {deleting && (
        <DeleteModal
          entry={deleting}
          onCancel={() => setDeleting(null)}
          onDone={() => {
            onDeleted(deleting.countId);
            setDeleting(null);
            invalidate("stock-view");
          }}
        />
      )}
    </>
  );
}

/** Saves one item at a time, then is ready for the next. */
function AddStock({ added, days, onAdded }) {
  const access = useAccess();
  const mastersPath = access.pages.find((p) => p.key === "stock.masters")?.path;
  const today = toIsoDay(new Date());
  const [date, setDate] = useState(today);
  const [groupId, setGroupId] = useState("");
  const [itemId, setItemId] = useState(null);
  const [qty, setQty] = useState("");
  const [error, setError] = useState("");
  const [fresh, setFresh] = useState(false); // nothing edited since adding
  const [saving, setSaving] = useState(false);
  const sending = useRef(false);
  const itemPick = useRef(null);
  const qtyInput = useRef(null);

  const options = useResource("stock-entry", fetchStockEntryOptions);
  const all = options.data?.items ?? [];
  const groupItems =
    groupId ? all.filter((row) => String(row.groupId) === groupId) : all;
  const onDate =
    days.data?.dates.find((d) => d.countDate === date)?.itemCount ?? 0;
  const item = all.find((row) => row.itemId === itemId);
  const problem = item && qty ? quantityProblem(qty, item.allowsDecimals) : "";
  const shownError = problem || error;
  const failed = [options, days].filter((r) => r.error);
  const noItems = options.data && !all.length;
  const focusItem = () => itemPick.current?.querySelector("button")?.focus();

  function edit(set, value) {
    if (sending.current) return; // what is being saved stays as it is
    set(value);
    setError("");
    setFresh(false);
  }

  function refuse(message, focus) {
    setError(message);
    focus();
  }

  async function save(e) {
    e.preventDefault();
    if (sending.current) return;
    setFresh(false);
    if (!item) return refuse("Choose an item.", focusItem);
    const invalid = quantityProblem(qty, item.allowsDecimals);
    if (invalid) return refuse(invalid, () => qtyInput.current?.focus());
    sending.current = true;
    setSaving(true);
    setError("");
    const quantity = toQuantity(qty);
    try {
      const result = await addStock({
        CountDate: date,
        ItemId: item.itemId,
        Quantity: quantity,
      });
      setItemId(null);
      setQty("");
      setFresh(true);
      invalidate("stock-view");
      onAdded({
        countId: result.countId,
        countDate: date,
        text: `Added ${item.itemName}: ${formatQty(quantity)} ${item.unitCode} (${result.countNo})`,
      });
      focusItem();
    } catch (err) {
      setError(err.message);
      // The item may have changed, or the entry may be saved all the same.
      invalidate("stock-entry");
      invalidate("stock-view");
    } finally {
      sending.current = false;
      setSaving(false);
    }
  }

  const hint =
    item ?
      `${item.groupName} · ${item.allowsDecimals ? "Up to 3 decimals" : "Whole numbers only"} · Press Enter to add`
    : "Choose an item, enter the quantity and press Enter. It saves right away.";

  return (
    <form
      className="stock-add"
      aria-labelledby="add-stock"
      onSubmit={save}
      // Holding Enter down adds once.
      onKeyDown={(e) => e.repeat && e.key === "Enter" && e.preventDefault()}
      noValidate
    >
      <div className="stock-add-head">
        <span className="stock-add-icon" aria-hidden="true">
          +
        </span>
        <h2 id="add-stock">Add Stock</h2>
        {days.data && (
          <span className="stock-add-tally">
            {onDate} {onDate === 1 ? "entry" : "entries"}{" "}
            {date === today ? "today" : `on ${fileDate(date)}`}
          </span>
        )}
      </div>
      <div className="stock-add-body">
        {noItems ?
          <p className="stock-status">
            There are no items to add stock for.{" "}
            {mastersPath ?
              <Link to={mastersPath} className="btn btn-link">
                Add items in Stock Masters
              </Link>
            : "Ask an Admin to add items."}
          </p>
        : <>
            <div className="stock-add-fields">
              <div className="toolbar-field">
                <span>Date</span>
                <DatePicker
                  label="Date"
                  value={date}
                  max={today}
                  onChange={(next) => next && edit(setDate, next)}
                />
              </div>
              <div className="toolbar-field">
                <span>Parent group</span>
                <Select
                  label="Parent group"
                  value={groupId}
                  options={[
                    { value: "", label: "All groups" },
                    ...(options.data?.groups ?? []).map((g) => ({
                      value: String(g.groupId),
                      label: g.groupName,
                    })),
                  ]}
                  onChange={(next) => {
                    if (sending.current) return;
                    edit(setGroupId, next);
                    setItemId(null);
                    focusItem();
                  }}
                />
              </div>
              <div className="toolbar-field stock-add-item" ref={itemPick}>
                <span>Item</span>
                <ItemSearch
                  items={groupItems}
                  value={itemId}
                  disabled={!options.data}
                  placeholder={
                    options.loading ? "Loading items…" : "Search or choose item"
                  }
                  onChange={(next) => {
                    edit(setItemId, next);
                    qtyInput.current?.focus();
                  }}
                />
              </div>
              <label className="toolbar-field">
                <span>Quantity</span>
                <span className="control stock-add-qty">
                  <input
                    ref={qtyInput}
                    type="text"
                    inputMode={
                      item && !item.allowsDecimals ? "numeric" : "decimal"
                    }
                    enterKeyHint="done"
                    autoComplete="off"
                    placeholder="0"
                    aria-label={
                      item ? `Quantity in ${item.unitCode}` : "Quantity"
                    }
                    aria-invalid={Boolean(item && shownError)}
                    value={qty}
                    readOnly={saving}
                    onChange={(e) => edit(setQty, e.target.value)}
                  />
                  {item && <b aria-hidden="true">{item.unitCode}</b>}
                </span>
              </label>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving || !all.length}
              >
                {saving ? "Saving…" : "Add Stock"}
              </button>
            </div>
            {shownError ?
              <p className="stock-status bad" role="alert">
                <AlertIcon size={16} />
                {shownError}
              </p>
            : fresh && added ?
              <p className="stock-status good" role="status">
                <CheckIcon size={16} />
                <span>
                  {added.text}
                  <small> · Type to find the next item</small>
                </span>
              </p>
            : <p className="stock-status">{hint}</p>}
          </>
        }
        {failed.length > 0 && (
          <div
            className="page-banner page-banner-error stock-failed"
            role="alert"
          >
            <span>{failed[0].error}</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => failed.forEach((r) => r.reload())}
            >
              Try again
            </button>
          </div>
        )}
      </div>
    </form>
  );
}

function DeleteModal({ entry, onCancel, onDone }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const sending = useRef(false);

  async function confirm(e) {
    e.preventDefault();
    if (sending.current) return;
    sending.current = true;
    setError("");
    setSaving(true);
    try {
      await deleteStockEntry(entry.countId, reason.trim());
      onDone();
    } catch (err) {
      sending.current = false;
      setError(err.message);
      setSaving(false);
      invalidate("stock-view"); // someone else may have deleted it
    }
  }

  return (
    <div className="tag-modal-overlay" onClick={saving ? undefined : onCancel}>
      <form
        className="tag-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-stock"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && !saving && onCancel()}
        onSubmit={confirm}
      >
        <h3 id="delete-stock">Delete {entry.countNo}?</h3>
        <p className="tag-modal-sub">
          {entry.itemName} · {formatQty(entry.quantity)} {entry.unitCode} ·{" "}
          {fileDate(entry.countDate)}
        </p>
        <p className="user-status-note">
          It will no longer be shown. The record, your name and the reason are
          kept.
        </p>
        <label className="login-field">
          <span>Reason for deleting</span>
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
            {saving ? "Deleting…" : "Delete"}
          </button>
        </div>
      </form>
    </div>
  );
}
