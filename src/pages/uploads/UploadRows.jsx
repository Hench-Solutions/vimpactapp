import { useCallback, useEffect, useState } from "react";

import Pagination from "../../components/ui/Pagination";
import SearchField from "../../components/ui/SearchField";
import { fetchUploadRows } from "../../lib/api";
import { skeletonRows } from "../../lib/paginate";
import { useListParams } from "../../lib/useListParams";
import { useResource } from "../../lib/useResource";
import InvoiceItemsModal from "./InvoiceItemsModal";
import RowsTable, { RowsSkeleton } from "./RowsTable";

/**
 * The saved rows of one upload. Its columns depend on the file type; invoices
 * show one row each, and their items open in a popup.
 */
export default function UploadRows({ dumpId, columns, grouped }) {
  const [invoice, setInvoice] = useState(null);
  const { page, pageSize, get, update, sort, sortBy } = useListParams();
  const dir = sort.down ? "down" : "";
  const search = get("search");
  const key = `upload-rows:${dumpId}:${JSON.stringify([page, pageSize, search, sort.name, dir])}`;
  const fetcher = useCallback(
    () =>
      fetchUploadRows(dumpId, {
        page,
        pageSize,
        search,
        sort: sort.name,
        dir,
      }),
    [dumpId, page, pageSize, search, sort.name, dir],
  );
  const { data, error, loading, refreshing } = useResource(key, fetcher, {
    keepPrevious: true,
  });

  // A saved link can ask for a page past the last one.
  const lastPage = data ? Math.ceil(data.total / data.pageSize) : 0;
  const pastEnd = data?.page === page && lastPage > 0 && page > lastPage;
  useEffect(() => {
    if (pastEnd) update({ page: lastPage });
  }, [pastEnd, lastPage, update]);

  return (
    <>
      <div className="table-toolbar">
        <SearchField
          label="Search rows"
          placeholder={
            grouped ?
              "Bill no, PO, docket, SKU or party"
            : "References and names in this file"
          }
          value={search}
          onChange={(next) => update({ search: next })}
        />
      </div>
      {error && (
        <p className="page-banner page-banner-error" role="alert">
          {error}
        </p>
      )}
      {loading && (
        <RowsSkeleton
          columns={columns}
          rows={skeletonRows(pageSize)}
          grouped={grouped}
        />
      )}
      {data && (
        <div
          className={refreshing ? "is-refreshing" : ""}
          aria-busy={refreshing}
        >
          {/* A wide table that scrolls both ways, on phones too: it mirrors the sheet. */}
          <RowsTable
            columns={data.columns}
            items={data.items}
            grouped={data.grouped}
            sort={sort}
            onSort={sortBy}
            onOpen={(row) => setInvoice(row.BillNo)}
            label={grouped ? "Invoices in this upload" : "Rows in this upload"}
            emptyText={
              grouped ?
                "No invoices match the search."
              : "No rows match the search."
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
      {invoice !== null && (
        <InvoiceItemsModal
          dumpId={dumpId}
          billNo={invoice}
          columns={columns}
          onClose={() => setInvoice(null)}
        />
      )}
    </>
  );
}
