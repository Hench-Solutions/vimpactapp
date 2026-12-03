import { useCallback, useEffect } from "react";

import { Bone } from "../../components/LoadingState";
import Pagination from "../../components/ui/Pagination";
import SearchField from "../../components/ui/SearchField";
import { fetchUploadRows } from "../../lib/api";
import { useListParams } from "../../lib/useListParams";
import { useResource } from "../../lib/useResource";
import { cellText } from "./uploadFormat";

const NUMERIC = new Set(["money", "qty", "decimal"]);

/** A heading row: the sheet's row number, then the file's own columns. */
function Head({ columns }) {
  return (
    <thead>
      <tr>
        <th>Excel row</th>
        {columns.map((c) => (
          <th key={c.name} className={NUMERIC.has(c.kind) ? "num" : ""}>
            {c.heading}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function RowsSkeleton({ columns, rows }) {
  return (
    <div aria-busy="true" aria-label="Loading rows">
      <div className="table-wrap upl-rows-wrap">
        <table className="data-table upl-rows data-table-skeleton">
          <Head columns={columns} />
          <tbody>
            {Array.from({ length: rows }, (_, row) => (
              <tr key={row}>
                <td>
                  <Bone width={24} line />
                </td>
                {columns.map((c) => (
                  <td key={c.name}>
                    <Bone width={64} line />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="pagination">
        <p className="pagination-count">
          <Bone width={130} line />
        </p>
        <Bone width={170} height="var(--control-height-sm)" />
        <Bone width={190} height="var(--control-height-sm)" />
      </div>
    </div>
  );
}

/** The saved rows of one upload. Its columns depend on the file type. */
export default function UploadRows({ dumpId, columns }) {
  const { page, pageSize, get, update } = useListParams();
  const search = get("search");
  const key = `upload-rows:${dumpId}:${JSON.stringify([page, pageSize, search])}`;
  const fetcher = useCallback(
    () => fetchUploadRows(dumpId, { page, pageSize, search }),
    [dumpId, page, pageSize, search],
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
          placeholder="References and names in this file"
          value={search}
          onChange={(next) => update({ search: next })}
        />
      </div>
      {error && (
        <p className="page-banner page-banner-error" role="alert">
          {error}
        </p>
      )}
      {loading && <RowsSkeleton columns={columns} rows={pageSize} />}
      {data && (
        <div
          className={refreshing ? "is-refreshing" : ""}
          aria-busy={refreshing}
        >
          {/* A wide table that scrolls sideways, on phones too: it mirrors the sheet. */}
          <div
            className="table-wrap upl-rows-wrap"
            tabIndex={0}
            role="region"
            aria-label="Rows in this upload"
          >
            <table className="data-table upl-rows">
              <Head columns={columns} />
              <tbody>
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={columns.length + 1} className="table-empty">
                      No rows match the search.
                    </td>
                  </tr>
                )}
                {data.items.map((row) => (
                  <tr
                    key={row.RowId}
                    className={row.ReplacedBy ? "upl-replaced" : undefined}
                  >
                    <td>
                      {row.ExcelRow}
                      {row.ReplacedBy && (
                        <div className="upl-replaced-by">
                          Replaced by #{row.ReplacedBy}
                        </div>
                      )}
                    </td>
                    {columns.map((c) => (
                      <td
                        key={c.name}
                        className={NUMERIC.has(c.kind) ? "num" : ""}
                      >
                        {c.kind === "long" && row[c.name] ?
                          <div className="upl-long">{row[c.name]}</div>
                        : cellText(row[c.name], c.kind)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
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
    </>
  );
}
