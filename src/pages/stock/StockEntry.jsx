import { useRef, useState } from "react";

import { Link } from "react-router-dom";

import { AlertIcon, ChartIcon, CheckIcon } from "../../components/Icons";
import { ListSkeleton } from "../../components/LoadingState";
import DatePicker from "../../components/ui/DatePicker";
import EmptyState from "../../components/ui/EmptyState";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import TableTools from "../../components/ui/TableTools";
import { useAccess } from "../../lib/access";
import {
  addStock,
  editStockDraft,
  fetchStockDrafts,
  fetchStockEntryOptions,
  publishStock,
  removeStockDraft,
} from "../../lib/api";
import { toIsoDay } from "../../lib/format";
import { paginate, skeletonRows } from "../../lib/paginate";
import { useListParams } from "../../lib/useListParams";
import { invalidate, useResource } from "../../lib/useResource";
import { sortRows } from "../reports/reportRows";
import { fileDate } from "../uploads/uploadFormat";
import EditEntryModal from "./EditEntryModal";
import ItemSearch from "./ItemSearch";
import { COLUMNS } from "./stockColumns";
import { formatQty, quantityProblem, toQuantity } from "./stockQty";
import StockTable from "./StockTable";

import "./stock.css";

const entriesText = (n) => `${n} ${n === 1 ? "entry" : "entries"}`;

/** Adds stock to a review list; Publish puts the list into Stock View. */
export default function StockEntry() {
  const [added, setAdded] = useState(null); // the entry just saved
  const [asking, setAsking] = useState(null); // what is waiting for a yes
  const [published, setPublished] = useState("");
  const [editing, setEditing] = useState(null);
  const { data, error, loading, refreshing, reload } = useResource(
    "stock-drafts",
    fetchStockDrafts,
  );
  const { sort, sortBy, page, pageSize, update } = useListParams();
  const items = data?.items ?? [];
  const sorter = COLUMNS.find((c) => c.heading === sort.name);
  const rows = sorter ? sortRows(items, sorter.value, sort.down) : items;
  const shown = paginate(rows, page, pageSize);

  function askRemove(row) {
    setAsking({
      title: `Remove ${row.countNo}?`,
      detail: `${row.itemName} · ${formatQty(row.quantity)} ${row.unitCode} · ${fileDate(row.countDate)}`,
      note: "It is taken out of the review list and will not be published.",
      label: "Remove",
      busy: "Removing…",
      danger: true,
      run: async () => {
        await removeStockDraft(row.countId);
        if (row.countId === added?.countId) setAdded(null);
      },
    });
  }

  // Only the entries listed here are sent, so none added since goes with them.
  function askPublish() {
    const ids = items.map((row) => row.countId);
    setAsking({
      title: `Publish ${entriesText(ids.length)}?`,
      note:
        ids.length === 1 ?
          "It will show in Stock View. After that only an Admin can edit or delete it."
        : "They will show in Stock View. After that only an Admin can edit or delete them.",
      label: "Publish",
      busy: "Publishing…",
      run: async () => {
        const result = await publishStock(ids);
        invalidate("stock-view");
        setPublished(`${entriesText(result.published)} published.`);
        setAdded(null);
      },
    });
  }

  return (
    <div className="table-page stock-page">
      <AddStock
        added={added}
        waiting={items.length}
        onAdded={(entry) => {
          setAdded(entry);
          setPublished("");
          update({ page: 1, sort: "", dir: "" });
        }}
      />

      {published && (
        <p className="stock-status good" role="status">
          <CheckIcon size={16} />
          {published}
        </p>
      )}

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
          headings={["#", ...COLUMNS.map((c) => c.heading), "Action"]}
          cardLabels={["Date", "Parent Group", "Quantity"]}
          rows={skeletonRows(pageSize)}
        />
      )}

      {data && (
        <div>
          <TableTools
            count={rows.length}
            noun="entry"
            many="entries"
            badge={<span className="stock-range">Waiting for review</span>}
          >
            {rows.length > 0 && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={refreshing}
                onClick={askPublish}
              >
                Publish {entriesText(rows.length)}
              </button>
            )}
          </TableTools>
          {rows.length === 0 ?
            <div className="recon-card">
              <EmptyState
                icon={<ChartIcon size={26} />}
                title="Nothing to review"
                hint="Entries you add wait here until they are published."
              />
            </div>
          : <StockTable
              rows={shown.rows}
              start={shown.start}
              sort={sort}
              onSort={sortBy}
              rowClass={(row) =>
                row.countId === added?.countId ? "stock-new" : ""
              }
              action={(row) => (
                <div className="row-actions stock-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setEditing(row)}
                    aria-label={`Edit ${row.countNo}, ${row.itemName}`}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm stock-delete"
                    onClick={() => askRemove(row)}
                    aria-label={`Remove ${row.countNo}, ${row.itemName}`}
                  >
                    Remove
                  </button>
                </div>
              )}
            />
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

      {editing && (
        <EditEntryModal
          entry={editing}
          optionsKey="stock-entry"
          fetchOptions={fetchStockEntryOptions}
          save={editStockDraft}
          onClose={() => {
            setEditing(null);
            invalidate("stock-drafts");
          }}
          onSaved={() => {
            setEditing(null);
            setAdded(null);
            setPublished("");
            invalidate("stock-drafts");
          }}
        />
      )}

      {asking && (
        <ConfirmModal
          {...asking}
          onClose={() => {
            setAsking(null);
            invalidate("stock-drafts");
          }}
        />
      )}
    </div>
  );
}

/** Saves one item at a time to the review list, then is ready for the next. */
function AddStock({ added, waiting, onAdded }) {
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
  const item = all.find((row) => row.itemId === itemId);
  const problem = item && qty ? quantityProblem(qty, item.allowsDecimals) : "";
  const shownError = problem || error;
  const failed = [options].filter((r) => r.error);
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
      invalidate("stock-drafts");
      onAdded({
        countId: result.countId,
        text: `Added ${item.itemName}: ${formatQty(quantity)} ${item.unitCode} (${result.countNo})`,
      });
      focusItem();
    } catch (err) {
      setError(err.message);
      // The item may have changed, or the entry may be saved all the same.
      invalidate("stock-entry");
      invalidate("stock-drafts");
    } finally {
      sending.current = false;
      setSaving(false);
    }
  }

  const hint =
    item ?
      `${item.groupName} · ${item.allowsDecimals ? "Up to 3 decimals" : "Whole numbers only"} · Press Enter to add`
    : "Choose an item, enter the quantity and press Enter. It goes to the review list below.";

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
        {waiting > 0 && (
          <span className="stock-add-tally">{waiting} waiting for review</span>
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

function ConfirmModal({
  title,
  detail,
  note,
  label,
  busy,
  danger,
  run,
  onClose,
}) {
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
      await run();
      onClose();
    } catch (err) {
      sending.current = false;
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="tag-modal-overlay" onClick={saving ? undefined : onClose}>
      <form
        className="tag-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-stock"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && !saving && onClose()}
        onSubmit={confirm}
      >
        <h3 id="confirm-stock">{title}</h3>
        {detail && <p className="tag-modal-sub">{detail}</p>}
        <p className="user-status-note">{note}</p>
        {error && (
          <p className="page-banner page-banner-error" role="alert">
            {error}
          </p>
        )}
        <div className="tag-modal-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            className={`btn ${danger ? "btn-danger" : "btn-primary"}`}
            disabled={saving}
            autoFocus
          >
            {saving ? busy : label}
          </button>
        </div>
      </form>
    </div>
  );
}
