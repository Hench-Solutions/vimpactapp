import { useCallback, useEffect, useState } from "react";

import { Link } from "react-router-dom";

import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import TableTools from "../../components/ui/TableTools";
import { fetchRecords, fetchUploadTypes } from "../../lib/api";
import { skeletonRows } from "../../lib/paginate";
import { useResource } from "../../lib/useResource";
import ReportForm from "../reports/ReportForm";
import { useReportFilters } from "../reports/useReportFilters";
import InvoiceItemsModal from "./InvoiceItemsModal";
import RowsTable, { RowsSkeleton } from "./RowsTable";

import "./uploads.css";

/** Searching every document at once is the default. */
const ALL = "all";
const isGrouped = (type) =>
  type?.columns.some((c) => c.name === "ItemCount") ?? false;

/** One document's part of an all-documents search: its total and first rows. */
function DocumentResults({ doc, onOpen, onShowAll }) {
  return (
    <section className="upl-doc" aria-label={`${doc.label} results`}>
      <div className="upl-doc-head">
        <h2>{doc.label}</h2>
        <span className="upl-sub">
          {doc.total === 0 ? "Nothing found" : `${doc.total} found`}
        </span>
        {doc.total > doc.items.length && (
          <button
            type="button"
            className="btn btn-link"
            onClick={() => onShowAll(doc.key)}
          >
            Show all {doc.total}
          </button>
        )}
      </div>
      {doc.total > 0 && (
        <RowsTable
          columns={doc.columns}
          items={doc.items}
          grouped={doc.grouped}
          showUpload
          onOpen={(row) => onOpen(row, doc.columns)}
          label={`${doc.label} results`}
        />
      )}
    </section>
  );
}

/**
 * Search current records across every upload, in all documents at once or in
 * one: replaced rows and deleted uploads are left out. Invoices show one row
 * each, their items in a popup.
 */
export default function Records() {
  const [invoice, setInvoice] = useState(null);
  const form = useReportFilters(["type", "search", "from", "to"], {
    atOnce: true,
  });
  const { page, pageSize, get, update, sort, sortBy } = form;
  const { asked, draft, setDraft } = form;
  const types = useResource("file-types", fetchUploadTypes);
  const available = (types.data ?? []).filter((t) => t.available);
  const typeKey =
    available.find((t) => t.key === asked.type)?.key ?? (types.data ? ALL : "");
  const all = typeKey === ALL;
  const type = available.find((t) => t.key === typeKey);
  const grouped = isGrouped(type);
  const filters = {
    ...asked,
    type: typeKey,
    page,
    pageSize,
    sort: sort.name,
    dir: sort.down ? "down" : "",
  };
  const key = `records:${JSON.stringify(filters)}`;
  // Nothing to ask for until the document list has loaded.
  const fetcher = useCallback(() => {
    const wanted = JSON.parse(key.slice("records:".length));
    return wanted.type ? fetchRecords(wanted) : Promise.resolve(null);
  }, [key]);
  const { data, error, loading, refreshing, reload } = useResource(
    key,
    fetcher,
    { keepPrevious: true },
  );

  // A saved link can ask for a page past the last one.
  const lastPage = data?.pageSize ? Math.ceil(data.total / data.pageSize) : 0;
  const pastEnd = data?.page === page && lastPage > 0 && page > lastPage;
  useEffect(() => {
    if (pastEnd) update({ page: lastPage });
  }, [pastEnd, lastPage, update]);

  const filtered = ["search", "from", "to"].some(get);

  return (
    <div className="table-page">
      <Link to="/data-uploads" className="btn btn-link upl-back">
        ← Back to uploads
      </Link>
      <ReportForm
        filters={form}
        placeholder={
          all ? "Invoice no, IRN, check no, reference or name"
          : grouped ?
            "Bill no, PO, docket, SKU or party"
          : "Numbers, references or names"
        }
        dateName="Date"
        busy={refreshing}
        onGenerate={() => form.submit((_, same) => same && reload())}
      >
        <div className="toolbar-field">
          <span>Document</span>
          <Select
            label="Document"
            value={draft.type || ALL}
            options={[
              { value: ALL, label: "All documents" },
              ...available.map((t) => ({ value: t.key, label: t.label })),
            ]}
            onChange={(type) => setDraft({ ...draft, type })}
          />
        </div>
      </ReportForm>

      {[error, types.error].filter(Boolean).map((message) => (
        <p key={message} className="page-banner page-banner-error" role="alert">
          {message}
        </p>
      ))}
      {(loading || types.loading) &&
        (all || !types.data ?
          available.map((t) => (
            <section key={t.key} className="upl-doc" aria-busy="true">
              <div className="upl-doc-head">
                <h2>{t.label}</h2>
              </div>
              <RowsSkeleton
                columns={t.columns}
                rows={3}
                grouped={isGrouped(t)}
                showUpload
              />
            </section>
          ))
        : <RowsSkeleton
            columns={type?.columns ?? []}
            rows={skeletonRows(pageSize)}
            grouped={grouped}
            showUpload
          />)}
      {data?.documents && (
        <div
          className={`upl-docs ${refreshing ? "is-refreshing" : ""}`}
          aria-busy={refreshing}
        >
          {data.documents.map((doc) => (
            <DocumentResults
              key={doc.key}
              doc={doc}
              onOpen={(row, columns) => setInvoice({ row, columns })}
              // With the dates, so it shows what was counted.
              onShowAll={(type) => update({ ...asked, type })}
            />
          ))}
        </div>
      )}
      {data?.items && (
        <div
          className={refreshing ? "is-refreshing" : ""}
          aria-busy={refreshing}
        >
          <TableTools
            count={data.total}
            noun={data.grouped ? "invoice" : "record"}
          />
          <RowsTable
            columns={data.columns}
            items={data.items}
            grouped={data.grouped}
            start={(data.page - 1) * data.pageSize}
            sort={sort}
            onSort={sortBy}
            showUpload
            onOpen={(row) => setInvoice({ row, columns: data.columns })}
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
          dumpId={invoice.row.DumpId}
          billNo={invoice.row.BillNo}
          columns={invoice.columns}
          onClose={() => setInvoice(null)}
        />
      )}
    </div>
  );
}
