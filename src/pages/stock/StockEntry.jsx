import { useEffect, useMemo, useRef, useState } from "react";

import DatePicker from "../../components/ui/DatePicker";
import Select from "../../components/ui/Select";
import { fetchStockEntryOptions, submitStockCount } from "../../lib/api";
import { toIsoDay } from "../../lib/format";
import { getSession } from "../../lib/session";
import { invalidate, useResource } from "../../lib/useResource";
import { amount } from "../uploads/uploadFormat";
import ItemSearch from "./ItemSearch";
import { formatQty, lineAmount, quantityProblem } from "./stockQty";

import "./stock.css";

const draftKey = (date) =>
  `vimpactapp:stock-draft:${getSession()?.userId || "anon"}:${date}`;

function loadDraft(date) {
  try {
    return JSON.parse(localStorage.getItem(draftKey(date)) || "[]");
  } catch {
    return [];
  }
}

export default function StockEntry() {
  const today = toIsoDay(new Date());
  const [date, setDate] = useState(today);
  const [pendingDate, setPendingDate] = useState("");
  const [groupId, setGroupId] = useState("");
  const [itemId, setItemId] = useState(null);
  const [qty, setQty] = useState("");
  const [lines, setLines] = useState(() => loadDraft(today));
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState("");
  const [review, setReview] = useState(false);
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const itemPick = useRef(null);

  const options = useResource(`stock-entry:${date}`, () =>
    fetchStockEntryOptions({
      date,
      tz: -new Date().getTimezoneOffset(),
    }),
  );
  const data = options.data;
  const groupItems = useMemo(() => {
    const counted = new Set((data?.counted ?? []).map((c) => c.itemId));
    return (data?.items ?? []).filter(
      (item) =>
        (!groupId || String(item.groupId) === groupId) &&
        !counted.has(item.itemId) &&
        !lines.some(
          (line) => line.itemId === item.itemId && line.itemId !== editId,
        ),
    );
  }, [data, groupId, lines, editId]);
  const item = data?.items.find((row) => row.itemId === itemId);
  const qtyError = item && qty ? quantityProblem(qty, item.allowsDecimals) : "";
  const previewAmount =
    item && qty && !qtyError ? lineAmount(qty, item.price) : null;
  const total =
    lines.reduce((sum, line) => sum + Math.round(line.amount * 100), 0) / 100;

  useEffect(() => {
    localStorage.setItem(draftKey(date), JSON.stringify(lines));
  }, [date, lines]);

  useEffect(() => {
    const onLeave = (e) => {
      if (!lines.length) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [lines.length]);

  function applyDate(next) {
    setDate(next);
    setLines(loadDraft(next));
    setItemId(null);
    setQty("");
    setError("");
    setSaved("");
    setEditId(null);
    setPendingDate("");
  }

  function changeDate(next) {
    if (next === date) return;
    if (lines.length) setPendingDate(next);
    else applyDate(next);
  }

  function startEdit(line) {
    setEditId(line.itemId);
    setItemId(line.itemId);
    setGroupId(
      String(
        data.items.find((row) => row.itemId === line.itemId)?.groupId || "",
      ),
    );
    setQty(String(line.quantity));
    setError("");
  }

  function removeLine(itemIdToRemove) {
    setLines((prev) => prev.filter((row) => row.itemId !== itemIdToRemove));
    if (editId === itemIdToRemove) {
      setEditId(null);
      setItemId(null);
      setQty("");
    }
  }

  function addLine() {
    setError("");
    if (!item) return setError("Choose an item.");
    const problem = quantityProblem(qty, item.allowsDecimals);
    if (problem) return setError(problem);
    const already = data.counted.find((c) => c.itemId === item.itemId);
    if (already)
      return setError(`${item.itemName} is already on ${already.countNo}.`);
    const line = {
      itemId: item.itemId,
      groupName: item.groupName,
      itemName: item.itemName,
      unitCode: item.unitCode,
      price: item.price,
      quantity: Number(qty),
      amount: lineAmount(qty, item.price),
    };
    setLines((prev) =>
      editId ?
        prev.map((row) => (row.itemId === editId ? line : row))
      : [...prev, line],
    );
    setItemId(null);
    setQty("");
    setEditId(null);
    itemPick.current?.querySelector("button")?.focus();
  }

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const result = await submitStockCount({
        CountDate: date,
        tz: -new Date().getTimezoneOffset(),
        Lines: lines.map((line) => ({
          ItemId: line.itemId,
          Quantity: line.quantity,
        })),
      });
      localStorage.removeItem(draftKey(date));
      setLines([]);
      setReview(false);
      setSaved(`Saved as ${result.countNo}.`);
      invalidate("stock-entry:");
      invalidate("stock-view");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="table-page">
      <div className="stock-entry-card">
        <div className="stock-date-row">
          <div className="toolbar-field">
            <span>Counting date</span>
            <DatePicker
              label="Counting date"
              value={date}
              max={today}
              onChange={changeDate}
            />
          </div>
          <p className="stock-hint">
            The date the stock was counted on paper. It applies to every item in
            this entry.
          </p>
        </div>
        <div className="stock-entry-grid">
          <div className="toolbar-field">
            <span>Parent group</span>
            <Select
              label="Parent group"
              value={groupId}
              placeholder="All groups"
              options={[
                { value: "", label: "All groups" },
                ...(data?.groups ?? []).map((g) => ({
                  value: String(g.groupId),
                  label: g.groupName,
                })),
              ]}
              onChange={(next) => {
                setGroupId(next);
                setItemId(null);
              }}
            />
          </div>
          <div className="toolbar-field" ref={itemPick}>
            <span>Item</span>
            <ItemSearch
              items={groupItems}
              value={itemId}
              disabled={!data}
              onChange={setItemId}
            />
          </div>
          <label className="toolbar-field">
            <span>Quantity{item ? ` (${item.unitCode})` : ""}</span>
            <input
              className="control"
              inputMode="decimal"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addLine();
                }
              }}
            />
          </label>
          <button
            type="button"
            className="btn btn-primary stock-entry-add"
            onClick={addLine}
          >
            {editId ? "Update" : "+ Add"}
          </button>
        </div>
        {qtyError && (
          <p className="page-banner page-banner-error" role="alert">
            {qtyError}
          </p>
        )}
        <div className="stock-quiet">
          <div>
            <span>Unit</span>
            <b>{item?.unitCode || "—"}</b>
          </div>
          <div>
            <span>Price from master</span>
            <b>{item ? amount(item.price) : "—"}</b>
          </div>
          <div>
            <span>Amount</span>
            <b>{previewAmount == null ? "—" : amount(previewAmount)}</b>
          </div>
        </div>
      </div>

      {(error || options.error) && (
        <p className="page-banner page-banner-error" role="alert">
          {error || options.error}
        </p>
      )}
      {saved && (
        <p className="page-banner" role="status">
          {saved}
        </p>
      )}

      <div className="table-wrap table-desktop table-scroll">
        <table className="data-table table-auto">
          <thead>
            <tr>
              <th>#</th>
              <th>Parent group</th>
              <th>Item</th>
              <th>Quantity</th>
              <th>Unit</th>
              <th>Price</th>
              <th>Amount</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {lines.length === 0 && (
              <tr>
                <td colSpan={8} className="table-empty">
                  No items added yet. Choose a group and item, enter the
                  quantity, then Add.
                </td>
              </tr>
            )}
            {lines.map((line, i) => (
              <tr key={line.itemId}>
                <td>{i + 1}</td>
                <td>{line.groupName}</td>
                <td>{line.itemName}</td>
                <td>{formatQty(line.quantity)}</td>
                <td>{line.unitCode}</td>
                <td>{amount(line.price)}</td>
                <td>{amount(line.amount)}</td>
                <td>
                  <button
                    type="button"
                    className="btn btn-link"
                    onClick={() => startEdit(line)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-link"
                    onClick={() => removeLine(line.itemId)}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mobile-card-list">
        {lines.length === 0 && (
          <p className="table-empty">
            No items added yet. Choose a group and item, enter the quantity,
            then Add.
          </p>
        )}
        {lines.map((line, i) => (
          <article className="mobile-card" key={line.itemId}>
            <div className="mobile-card-top">
              <span className="mobile-card-index">#{i + 1}</span>
              <strong className="mobile-card-id">{line.itemName}</strong>
            </div>
            <dl className="mobile-card-meta">
              <div>
                <dt>Parent group</dt>
                <dd>{line.groupName}</dd>
              </div>
              <div>
                <dt>Quantity</dt>
                <dd>
                  {formatQty(line.quantity)} {line.unitCode}
                </dd>
              </div>
              <div>
                <dt>Price</dt>
                <dd>{amount(line.price)}</dd>
              </div>
              <div>
                <dt>Amount</dt>
                <dd>{amount(line.amount)}</dd>
              </div>
            </dl>
            <button
              type="button"
              className="btn btn-link"
              onClick={() => startEdit(line)}
            >
              Edit
            </button>
            <button
              type="button"
              className="btn btn-link"
              onClick={() => removeLine(line.itemId)}
            >
              Remove
            </button>
          </article>
        ))}
      </div>

      <div className="stock-foot">
        <span>
          {lines.length} {lines.length === 1 ? "item" : "items"}
        </span>
        <strong>Total amount {amount(total)}</strong>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!lines.length}
          onClick={() => setReview(true)}
        >
          Review & Submit
        </button>
      </div>

      {data?.entries?.length > 0 && (
        <div className="stock-panel">
          <h3>Already submitted for this date</h3>
          {data.entries.map((entry) => (
            <p key={entry.countId}>
              {entry.countNo} · {entry.submittedBy} · {entry.itemCount}{" "}
              {entry.itemCount === 1 ? "item" : "items"} ·{" "}
              {amount(entry.totalAmount)}
            </p>
          ))}
        </div>
      )}

      {pendingDate && (
        <div className="tag-modal-overlay" onClick={() => setPendingDate("")}>
          <div
            className="tag-modal"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Switch counting date?</h3>
            <p className="tag-modal-sub">
              This date’s draft stays in the browser. The other date opens its
              own draft.
            </p>
            <div className="tag-modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setPendingDate("")}
              >
                Stay
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => applyDate(pendingDate)}
              >
                Switch
              </button>
            </div>
          </div>
        </div>
      )}

      {review && (
        <div className="tag-modal-overlay" onClick={() => setReview(false)}>
          <div
            className="tag-modal"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Submit this count?</h3>
            <p className="tag-modal-sub">
              {lines.length} {lines.length === 1 ? "item" : "items"} on {date}.
              Price is taken from the master.
            </p>
            <ul className="stock-review-lines">
              {lines.map((line) => (
                <li key={line.itemId}>
                  <span>
                    {line.itemName}
                    <small>
                      {line.groupName} · {formatQty(line.quantity)}{" "}
                      {line.unitCode}
                    </small>
                  </span>
                  <b>{amount(line.amount)}</b>
                </li>
              ))}
            </ul>
            <p>
              Total amount <b>{amount(total)}</b>
            </p>
            <div className="tag-modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setReview(false)}
              >
                Back
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={submit}
              >
                {busy ? "Submitting…" : "Submit"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
