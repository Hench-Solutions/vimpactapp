import { useCallback, useEffect, useState } from "react";

import { Link } from "react-router-dom";

import DatePicker from "../../components/ui/DatePicker";
import Pagination from "../../components/ui/Pagination";
import SearchField from "../../components/ui/SearchField";
import Select from "../../components/ui/Select";
import { fetchRecords, fetchUploadTypes } from "../../lib/api";
import { useListParams } from "../../lib/useListParams";
import { useResource } from "../../lib/useResource";
import InvoiceItemsModal from "./InvoiceItemsModal";
import RowsTable, { RowsSkeleton } from "./RowsTable";

import "./uploads.css";

/** Invoices first: they are what people look up most. */
const DEFAULT_TYPE = "invoice";

/**
 * Search one document's current records across every upload: replaced rows and
 * deleted uploads are left out. Invoices show one row each, items in a popup.
 */
export default function Records() {
  const [invoice, setInvoice] = useState(null);
  const { page, pageSize, get, update } = useListParams();
  const types = useResource("file-types", fetchUploadTypes);
  const available = (types.data ?? []).filter((t) => t.available);
  const typeKey =
    available.find((t) => t.key === get("type"))?.key ??
    available.find((t) => t.key === DEFAULT_TYPE)?.key ??
    available[0]?.key ??
    "";
  const type = available.find((t) => t.key === typeKey);
  const grouped = type?.columns.some((c) => c.name === "ItemCount") ?? false;
  const filters = {
    type: typeKey,
    search: get("search"),
    from: get("from"),
    to: get("to"),
    page,
    pageSize,
  };
  const key = `records:${JSON.stringify(filters)}`;
  // Nothing to ask for until the document list has loaded.
  const fetcher = useCallback(() => {
    const asked = JSON.parse(key.slice("records:".length));
    return asked.type ? fetchRecords(asked) : Promise.resolve(null);
  }, [key]);
  const { data, error, loading, refreshing } = useResource(key, fetcher, {
    keepPrevious: true,
  });

  // A saved link can ask for a page past the last one.
  const lastPage = data ? Math.ceil(data.total / data.pageSize) : 0;
  const pastEnd = data?.page === page && lastPage > 0 && page > lastPage;
  useEffect(() => {
    if (pastEnd) update({ page: lastPage });
  }, [pastEnd, lastPage, update]);

  const filtered = filters.search || filters.from || filters.to;

  return (
    <div className="table-page">
      <Link to="/data-uploads" className="btn btn-link upl-back">
        ← Back to uploads
      </Link>
      <div className="table-toolbar">
        <div className="toolbar-field">
          <span>Document</span>
          <Select
            label="Document"
            value={typeKey}
            options={available.map((t) => ({ value: t.key, label: t.label }))}
            onChange={(next) => update({ type: next })}
          />
        </div>
        <SearchField
          label="Search"
          placeholder={
            grouped ?
              "Bill no, PO, docket, SKU or party"
            : "Numbers, references or names"
          }
          value={filters.search}
          onChange={(search) => update({ search })}
        />
        <div className="toolbar-field">
          <span>Date from</span>
          <DatePicker
            label="Date from"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(from) => update({ from })}
          />
        </div>
        <div className="toolbar-field">
          <span>Date to</span>
          <DatePicker
            label="Date to"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(to) => update({ to })}
          />
        </div>
        {filtered && (
          <button
            type="button"
            className="btn btn-link"
            onClick={() => update({ search: "", from: "", to: "" })}
          >
            Clear filters
          </button>
        )}
      </div>

      {[error, types.error].filter(Boolean).map((message) => (
        <p key={message} className="page-banner page-banner-error" role="alert">
          {message}
        </p>
      ))}
      {(loading || types.loading) && (
        <RowsSkeleton
          columns={type?.columns ?? []}
          rows={pageSize}
          grouped={grouped}
          showUpload
        />
      )}
      {data && (
        <div
          className={refreshing ? "is-refreshing" : ""}
          aria-busy={refreshing}
        >
          <RowsTable
            columns={data.columns}
            items={data.items}
            grouped={data.grouped}
            showUpload
            onOpen={(row) => setInvoice(row)}
            label={`${type?.label ?? "Document"} records`}
            emptyText={
              filtered ?
                "Nothing matches these filters."
              : "Nothing has been uploaded for this document yet."
            }
          />
          <Pagination
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            onPage={(next) => update({ page: next })}
            onPageSize={(size) => update({ size })}
          />
        </div>
      )}
      {invoice && (
        <InvoiceItemsModal
          dumpId={invoice.DumpId}
          billNo={invoice.BillNo}
          columns={type?.columns ?? []}
          onClose={() => setInvoice(null)}
        />
      )}
    </div>
  );
}
