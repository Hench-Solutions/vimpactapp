import { useCallback, useState } from "react";

import DatePicker from "../../components/ui/DatePicker";
import Pagination from "../../components/ui/Pagination";
import SearchField from "../../components/ui/SearchField";
import Select from "../../components/ui/Select";
import { fetchReconciliation } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { paginate } from "../../lib/paginate";
import { useListParams } from "../../lib/useListParams";
import { useResource } from "../../lib/useResource";
import { cellText } from "../uploads/uploadFormat";
import { downloadMis } from "./misExcel";

import "../uploads/uploads.css";

const NUMERIC = new Set(["money", "qty"]);

/** Invoice by invoice: received by Flipkart, paid, and seen in the bank. */
export default function Mis() {
  const [problem, setProblem] = useState("");
  const { page, pageSize, get, update } = useListParams();
  const from = get("from");
  const to = get("to");
  const search = get("search");
  const status = get("status");
  const fetcher = useCallback(
    () => fetchReconciliation({ from, to }),
    [from, to],
  );
  const { data, error, loading, refreshing } = useResource(
    `mis:${from}:${to}`,
    fetcher,
    { keepPrevious: true },
  );

  const all = data?.rows ?? [];
  const counts = {};
  for (const row of all) counts[row.Status] = (counts[row.Status] ?? 0) + 1;
  const wanted = search.trim().toLowerCase();
  const rows = all.filter(
    (row) =>
      (!status || row.Status === status) &&
      (!wanted ||
        [row.BillNo, row.Party, row.IrnId, row.Utrs].some((value) =>
          value?.toLowerCase().includes(wanted),
        )),
  );
  const shown = paginate(rows, page, pageSize);
  const filtered = from || to || search || status;

  const download = () => {
    setProblem("");
    downloadMis(data, rows).catch(() =>
      setProblem("The Excel file could not be made. Reload and try again."),
    );
  };

  return (
    <div className="table-page">
      <div className="table-toolbar">
        <div className="toolbar-field">
          <span>Status</span>
          <Select
            label="Status"
            value={status}
            options={[
              { value: "", label: `All (${all.length})` },
              ...Object.entries(counts).map(([name, count]) => ({
                value: name,
                label: `${name} (${count})`,
              })),
            ]}
            onChange={(next) => update({ status: next })}
          />
        </div>
        <SearchField
          label="Search"
          placeholder="Bill no, party, IRN or UTR"
          value={search}
          onChange={(next) => update({ search: next })}
        />
        <div className="toolbar-field">
          <span>Invoice date from</span>
          <DatePicker
            label="Invoice date from"
            value={from}
            max={to || undefined}
            onChange={(next) => update({ from: next })}
          />
        </div>
        <div className="toolbar-field">
          <span>Invoice date to</span>
          <DatePicker
            label="Invoice date to"
            value={to}
            min={from || undefined}
            onChange={(next) => update({ to: next })}
          />
        </div>
        {filtered && (
          <button
            type="button"
            className="btn btn-link"
            onClick={() => update({ from: "", to: "", search: "", status: "" })}
          >
            Clear filters
          </button>
        )}
        <button
          type="button"
          className="btn btn-primary"
          disabled={!rows.length || refreshing}
          onClick={download}
        >
          Download Excel
        </button>
      </div>

      {[error, problem].filter(Boolean).map((message) => (
        <p key={message} className="page-banner page-banner-error" role="alert">
          {message}
        </p>
      ))}
      {loading && <p role="status">Preparing the reconciliation…</p>}
      {data && (
        <div
          className={refreshing ? "is-refreshing" : ""}
          aria-busy={refreshing}
        >
          {data.asOf && (
            <p className="upl-sub">
              Status as of {formatDate(data.asOf)}, the newest IRN date
              uploaded.
            </p>
          )}
          <div
            className="table-wrap upl-rows-wrap"
            tabIndex={0}
            role="region"
            aria-label="Reconciliation"
          >
            <table className="data-table upl-rows">
              <thead>
                <tr>
                  {data.columns.map((c) => (
                    <th
                      key={c.name}
                      className={NUMERIC.has(c.kind) ? "num" : ""}
                    >
                      {c.heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.rows.length === 0 && (
                  <tr>
                    <td colSpan={data.columns.length} className="table-empty">
                      {filtered ?
                        "Nothing matches these filters."
                      : "Upload the invoice, IRN, payment and bank files to see this report."
                      }
                    </td>
                  </tr>
                )}
                {shown.rows.map((row) => (
                  <tr key={row.BillNo}>
                    {data.columns.map((c) => (
                      <td
                        key={c.name}
                        className={NUMERIC.has(c.kind) ? "num" : ""}
                      >
                        {c.name === "Utrs" || c.name === "Checks" ?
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
            page={shown.page}
            pageSize={pageSize}
            total={rows.length}
            onPage={(next) => update({ page: next })}
            onPageSize={(size) => update({ size })}
          />
        </div>
      )}
    </div>
  );
}
