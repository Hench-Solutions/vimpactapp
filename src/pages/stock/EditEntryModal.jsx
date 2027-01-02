import { useRef, useState } from "react";

import DatePicker from "../../components/ui/DatePicker";
import { toIsoDay } from "../../lib/format";
import { useResource } from "../../lib/useResource";
import ItemSearch from "./ItemSearch";
import { formatQty, quantityProblem, toQuantity } from "./stockQty";

/**
 * Corrects one entry's date, item or quantity. optionsKey and fetchOptions give
 * the items it can be moved to; save sends the change.
 */
export default function EditEntryModal({
  entry,
  optionsKey,
  fetchOptions,
  save,
  onClose,
  onSaved,
}) {
  const [date, setDate] = useState(entry.countDate);
  const [itemId, setItemId] = useState(entry.itemId);
  const [qty, setQty] = useState(String(entry.quantity));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const sending = useRef(false);
  const options = useResource(optionsKey, fetchOptions);

  const all = options.data?.items ?? [];
  const listed = all.find((row) => row.itemId === entry.itemId);
  // The entry keeps its own names and unit while its item stays, even if the
  // item has since changed on the masters. The server checks the quantity.
  const current = {
    ...entry,
    skuCode: listed?.skuCode,
    allowsDecimals:
      listed?.unitCode === entry.unitCode ? listed.allowsDecimals : true,
  };
  const items = [current, ...all.filter((row) => row.itemId !== entry.itemId)];
  const item = items.find((row) => row.itemId === itemId);
  const problem = qty ? quantityProblem(qty, item.allowsDecimals) : "";

  async function submit(e) {
    e.preventDefault();
    if (sending.current) return;
    const invalid = quantityProblem(qty, item.allowsDecimals);
    if (invalid) return setError(invalid);
    sending.current = true;
    setSaving(true);
    setError("");
    try {
      await save({
        CountId: entry.countId,
        CountDate: date,
        ItemId: itemId,
        Quantity: toQuantity(qty),
      });
      onSaved();
    } catch (err) {
      sending.current = false;
      setSaving(false);
      setError(err.message);
    }
  }

  // Escape in the item list or the calendar closes only that.
  const onKey = (e) =>
    e.key === "Escape" &&
    !saving &&
    !e.target.closest("[popover]") &&
    onClose();

  return (
    <div className="tag-modal-overlay" onClick={saving ? undefined : onClose}>
      <form
        className="tag-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-stock"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={onKey}
        onSubmit={submit}
        noValidate
      >
        <h3 id="edit-stock">Edit {entry.countNo}</h3>
        <p className="tag-modal-sub">
          Now: {entry.itemName} · {formatQty(entry.quantity)} {entry.unitCode}
        </p>
        <div className="login-field">
          <span>Date</span>
          <DatePicker
            label="Date"
            value={date}
            max={toIsoDay(new Date())}
            onChange={(next) => next && setDate(next)}
          />
        </div>
        <div className="login-field">
          <span>Item</span>
          <ItemSearch
            items={items}
            value={itemId}
            disabled={!options.data}
            placeholder="Search or choose item"
            onChange={(next) => {
              setItemId(next);
              setError("");
            }}
          />
        </div>
        <label className="login-field">
          <span>Quantity ({item.unitCode})</span>
          <input
            className="control"
            type="text"
            inputMode={item.allowsDecimals ? "decimal" : "numeric"}
            autoComplete="off"
            value={qty}
            aria-invalid={Boolean(problem || error)}
            onChange={(e) => {
              setQty(e.target.value);
              setError("");
            }}
            autoFocus
          />
        </label>
        {(problem || error || options.error) && (
          <p className="page-banner page-banner-error" role="alert">
            {problem || error || options.error}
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
            className="btn btn-primary"
            disabled={saving || !qty.trim()}
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
