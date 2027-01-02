import { useCallback, useRef, useState } from "react";

import { ChartIcon } from "../../components/Icons";
import { ListSkeleton } from "../../components/LoadingState";
import EmptyState from "../../components/ui/EmptyState";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import TableTools from "../../components/ui/TableTools";
import { useAccess } from "../../lib/access";
import {
  deleteStockEntry,
  editStockEntry,
  fetchStockDates,
  fetchStockView,
  fetchStockViewOptions,
} from "../../lib/api";
import { paginate, skeletonRows } from "../../lib/paginate";
import { useResetPage } from "../../lib/resetPage";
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
import EditEntryModal from "./EditEntryModal";
import { COLUMNS } from "./stockColumns";
import { formatQty } from "./stockQty";
import StockTable from "./StockTable";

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

const FILTERS = ["search", "group", "from", "to"];
const viewKey = (filters) => `stock-view:${JSON.stringify(filters)}`;

function rangeText({ from, to }) {
  if (from && from === to) return fileDate(from);
  if (from && to) return `${fileDate(from)} – ${fileDate(to)}`;
  if (from) return `From ${fileDate(from)}`;
  return to ? `Up to ${fileDate(to)}` : "All dates";
}

/** Published stock in a date range. */
export default function StockView() {
  const access = useAccess();
  const canChange = access.role === "Admin" || access.role === "SuperAdmin";
  const latest = useResource("stock-view-dates", fetchStockDates).data?.dates[0]
    ?.countDate;
  const reset = useResetPage();
  const [deleting, setDeleting] = useState(null);
  const [editing, setEditing] = useState(null);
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
    ...(canChange ? ["Action"] : []),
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

  const actions = (row) => (
    <div className="row-actions stock-actions">
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={() => setEditing(row)}
        aria-label={`Edit ${row.countNo}, ${row.itemName} on ${fileDate(row.countDate)}`}
      >
        Edit
      </button>
      <button
        type="button"
        className="btn btn-sm stock-delete"
        onClick={() => setDeleting(row)}
        aria-label={`Delete ${row.countNo}, ${row.itemName} on ${fileDate(row.countDate)}`}
      >
        Delete
      </button>
    </div>
  );

  return (
    <div className="table-page stock-page">
      <ReportForm
        filters={filters}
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
                  title="No stock published yet"
                  hint="Entries show here once they are published from Stock Entry."
                />
              }
            </div>
          : <StockTable
              rows={shown.rows}
              start={shown.start}
              sort={sort}
              onSort={sortBy}
              action={canChange ? actions : undefined}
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
          optionsKey="stock-entry:view"
          fetchOptions={fetchStockViewOptions}
          save={editStockEntry}
          onClose={() => {
            setEditing(null);
            invalidate("stock-view");
          }}
          onSaved={() => {
            setEditing(null);
            invalidate("stock-view");
          }}
        />
      )}

      {deleting && (
        <DeleteModal
          entry={deleting}
          onCancel={() => setDeleting(null)}
          onDone={() => {
            setDeleting(null);
            invalidate("stock-view");
          }}
        />
      )}
    </div>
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
