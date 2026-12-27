import { useCallback, useEffect } from "react";

import { Link, useLocation, useNavigate } from "react-router-dom";

import { UploadIcon } from "../../components/Icons";
import { ListSkeleton } from "../../components/LoadingState";
import ActionMenu from "../../components/ui/ActionMenu";
import DatePicker from "../../components/ui/DatePicker";
import EmptyState from "../../components/ui/EmptyState";
import Pagination from "../../components/ui/Pagination";
import SearchField from "../../components/ui/SearchField";
import Select from "../../components/ui/Select";
import { Headings } from "../../components/ui/SortHeading";
import { fetchUploads, fetchUploadTypes } from "../../lib/api";
import { formatDateTime } from "../../lib/format";
import { skeletonRows } from "../../lib/paginate";
import { useListParams } from "../../lib/useListParams";
import { useResource } from "../../lib/useResource";
import StatusBadge from "./StatusBadge";
import { isPending, pendingKey, period, uploadSize } from "./uploadFormat";
import UploadPanel from "./UploadPanel";
import { usePolling } from "./usePolling";
import { useUploadActions } from "./useUploadActions";

import "./uploads.css";

const HEADINGS = [
  "#",
  "File",
  "Type",
  "Records",
  "Dates in file",
  "Uploaded",
  "Status",
  "Action",
];

/** What the file holds, and its line count below when that is more. */
function Size({ upload }) {
  const { records, lines } = uploadSize(upload);
  return (
    <>
      <span className="upl-size">{records}</span>
      {lines && <span className="upl-sub">{lines}</span>}
    </>
  );
}

/** Why an upload failed, in short; the full reason is on its own page. */
function FailReason({ upload }) {
  if (!upload.error) return null;
  const [first] = upload.error.split("\n");
  return (
    <span className="upl-fail-reason" title={upload.error}>
      {first}
    </span>
  );
}

const SORT_KEYS = {
  "#": "id",
  File: "file",
  Type: "type",
  "Dates in file": "period",
  Uploaded: "uploaded",
  Status: "status",
};

export default function Uploads() {
  const navigate = useNavigate();
  const location = useLocation();
  const { page, pageSize, get, update, sort, sortBy } = useListParams();
  const filters = {
    page,
    pageSize,
    type: get("type"),
    search: get("search"),
    from: get("from"),
    to: get("to"),
    sort: sort.name,
    dir: sort.down ? "down" : "",
  };
  const key = `uploads:${JSON.stringify(filters)}`;
  const fetcher = useCallback(
    () => fetchUploads(JSON.parse(key.slice("uploads:".length))),
    [key],
  );
  const { data, error, loading, refreshing, reload } = useResource(
    key,
    fetcher,
    { keepPrevious: true },
  );
  const types = useResource("file-types", fetchUploadTypes);
  const actions = useUploadActions();

  const rows = data?.items ?? [];
  usePolling(pendingKey(rows), refreshing, reload);

  // Deleting the last row of the last page leaves it empty.
  const lastPage = data ? Math.ceil(data.total / data.pageSize) : 0;
  const pastEnd = data?.page === page && lastPage > 0 && page > lastPage;
  useEffect(() => {
    if (pastEnd) update({ page: lastPage });
  }, [pastEnd, lastPage, update]);

  const filtered = !!(
    filters.type ||
    filters.search ||
    filters.from ||
    filters.to
  );
  const emptyText = (
    <EmptyState
      icon={<UploadIcon size={26} />}
      title={filtered ? "No uploads match these filters" : "No uploads yet"}
      hint={
        filtered ?
          "Try a different search, type or dates."
        : "Choose a file type above, then add the Excel file to start."
      }
    />
  );

  const buttons = (row) => (
    <div className="row-actions">
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={() =>
          navigate(`/data-uploads/${row.dumpId}`, {
            state: { from: location.pathname + location.search },
          })
        }
        aria-label={`View upload ${row.dumpId}`}
      >
        View
      </button>
      {actions.itemsFor(row).length > 0 && (
        <ActionMenu
          label={`More actions for upload ${row.dumpId}`}
          items={actions.itemsFor(row)}
        />
      )}
    </div>
  );

  return (
    <div className="table-page">
      <UploadPanel
        types={types.data ?? []}
        // A new upload is first on page 1, which a filter might hide.
        onStarted={() =>
          update({
            type: "",
            search: "",
            from: "",
            to: "",
            sort: "",
            dir: "",
            page: 1,
          })
        }
      />

      <div className="table-toolbar">
        <SearchField
          label="Search"
          placeholder="File name or person"
          value={filters.search}
          onChange={(search) => update({ search })}
        />
        <div className="toolbar-field">
          <span>Type</span>
          <Select
            label="Type"
            value={filters.type}
            options={[
              { value: "", label: "All" },
              ...(types.data ?? [])
                .filter((t) => t.available)
                .map((t) => ({ value: t.key, label: t.label })),
            ]}
            onChange={(type) => update({ type })}
          />
        </div>
        <div className="toolbar-field">
          <span>Uploaded from</span>
          <DatePicker
            label="Uploaded from"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(from) => update({ from })}
          />
        </div>
        <div className="toolbar-field">
          <span>Uploaded to</span>
          <DatePicker
            label="Uploaded to"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(to) => update({ to })}
          />
        </div>
        {filtered && (
          <button
            type="button"
            className="btn btn-link"
            onClick={() => update({ type: "", search: "", from: "", to: "" })}
          >
            Clear filters
          </button>
        )}
        <Link
          to="/data-uploads/records"
          className="btn btn-secondary upl-records-link"
        >
          Search records
        </Link>
      </div>

      {[error, types.error, actions.error].filter(Boolean).map((message) => (
        <p key={message} className="page-banner page-banner-error" role="alert">
          {message}
        </p>
      ))}

      {loading && (
        <div className="upl-list">
          <ListSkeleton
            headings={HEADINGS}
            cardLabels={["Type", "Records", "Dates in file", "Uploaded"]}
            rows={skeletonRows(pageSize)}
          />
        </div>
      )}

      {data && (
        // Dimmed while new filters load, but not for the quiet status checks.
        <div
          className={`upl-list ${refreshing && !rows.some(isPending) ? "is-refreshing" : ""}`}
          aria-busy={refreshing}
        >
          <div className="table-wrap table-desktop table-scroll">
            <table className="data-table table-auto upl-history">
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
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={HEADINGS.length} className="table-empty">
                      {emptyText}
                    </td>
                  </tr>
                )}
                {rows.map((row) => (
                  <tr key={row.dumpId}>
                    <td>{row.dumpId}</td>
                    <td className="upl-name">
                      {row.fileName}
                      <FailReason upload={row} />
                    </td>
                    <td>{row.typeLabel}</td>
                    <td>
                      <Size upload={row} />
                    </td>
                    <td>{period(row)}</td>
                    <td>
                      {row.uploadedBy}
                      <span className="upl-sub">
                        {formatDateTime(row.uploadedAt)}
                      </span>
                    </td>
                    <td>
                      <StatusBadge status={row.status} />
                    </td>
                    <td>{buttons(row)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mobile-card-list">
            {rows.length === 0 && <p className="table-empty">{emptyText}</p>}
            {rows.map((row) => (
              <article className="mobile-card upl-card" key={row.dumpId}>
                <div className="mobile-card-top">
                  <span className="mobile-card-index">#{row.dumpId}</span>
                  <strong className="mobile-card-id">{row.fileName}</strong>
                  <StatusBadge status={row.status} />
                </div>
                <FailReason upload={row} />
                <dl className="mobile-card-meta">
                  <div>
                    <dt>Type</dt>
                    <dd>{row.typeLabel}</dd>
                  </div>
                  <div>
                    <dt>Records</dt>
                    <dd>
                      <Size upload={row} />
                    </dd>
                  </div>
                  <div>
                    <dt>Dates in file</dt>
                    <dd>{period(row)}</dd>
                  </div>
                  <div>
                    <dt>Uploaded</dt>
                    <dd>
                      {row.uploadedBy}, {formatDateTime(row.uploadedAt)}
                    </dd>
                  </div>
                </dl>
                {buttons(row)}
              </article>
            ))}
          </div>

          <Pagination
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            onPage={(next) => update({ page: next })}
            onPageSize={(size) => update({ size })}
          />
        </div>
      )}
      {actions.modal}
    </div>
  );
}
