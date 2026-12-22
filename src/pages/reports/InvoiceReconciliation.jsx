import { useCallback, useState } from "react";

import { Link } from "react-router-dom";

import { ChartIcon } from "../../components/Icons";
import DatePicker from "../../components/ui/DatePicker";
import EmptyState from "../../components/ui/EmptyState";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import { fetchReconciliation } from "../../lib/api";
import { formatDate, toIsoDay } from "../../lib/format";
import { paginate } from "../../lib/paginate";
import { useListParams } from "../../lib/useListParams";
import { invalidate, useResource } from "../../lib/useResource";
import { cellText } from "../uploads/uploadFormat";
import DaySettings from "./DaySettings";
import { downloadReconciliation } from "./reconciliationExcel";
import { STATUSES, statusTone } from "./reconciliationStatus";
import ReconciliationSummary from "./ReconciliationSummary";
import ReconciliationWorking from "./ReconciliationWorking";
import ReportLoader from "./ReportLoader";

import "../uploads/uploads.css";
import "./reconciliation.css";

const NUMERIC = new Set(["money", "qty"]);
const STICKY = 3; // invoice date, bill and party stay in view

/** Group titles over their columns: [{ title, span }], from each group's first column. */
function bands(columns, groups) {
  const starts = new Map(groups.map(([title, first]) => [first, title]));
  const result = [];
  for (const { name } of columns) {
    if (starts.has(name)) result.push({ title: starts.get(name), span: 0 });
    result.at(-1).span += 1;
  }
  return result;
}

/** Classes for a column's cells: stays in view, or begins a group. */
const columnClass = (c, i, starts) =>
  [
    NUMERIC.has(c.kind) ? "num" : "",
    i < STICKY ? `recon-stick recon-stick-${i}` : "",
    starts.has(c.name) && i > 0 ? "recon-gstart" : "",
  ]
    .filter(Boolean)
    .join(" ");

/** One cell: the status as a badge, long text cut, the rest as the sheet shows it. */
function Cell({ row, column, onWorking }) {
  const value = row[column.name];
  if (column.name === "Status") return <Status name={value} />;
  if (column.name === "Checks")
    return value ? <div className="recon-checks">{value}</div> : null;
  if (column.name === "Utrs")
    return value ?
        <div className="recon-checks recon-mono">{value}</div>
      : null;
  if (column.name === "BillNo")
    return (
      <button
        type="button"
        className="btn btn-link upl-open"
        title="Show how this invoice's status and paid amount were worked out"
        onClick={() => onWorking(value)}
      >
        {value}
      </button>
    );
  if (column.name === "Party")
    return (
      <div className="recon-clip" title={value}>
        {value}
      </div>
    );
  return cellText(value, column.kind);
}

const Status = ({ name }) => (
  <span className={`status-badge ${statusTone(name)}`}>{name}</span>
);

/** Invoice by invoice: received by Flipkart, paid, and seen in the bank. */
export default function InvoiceReconciliation() {
  const [problem, setProblem] = useState("");
  const { page, pageSize, get, update } = useListParams();
  // What is being typed or chosen; the report follows only when Generate is pressed.
  const [draft, setDraft] = useState({
    from: get("from"),
    to: get("to"),
    search: get("search"),
    status: get("status"),
  });
  const [needed, setNeeded] = useState("");
  const [working, setWorking] = useState(null);
  const [setting, setSetting] = useState(false);
  const asked = {
    from: get("from"),
    to: get("to"),
    search: get("search"),
    status: get("status"),
  };
  // Back and Forward change the address: the boxes follow it.
  const [followed, setFollowed] = useState(JSON.stringify(asked));
  if (followed !== JSON.stringify(asked)) {
    setFollowed(JSON.stringify(asked));
    setDraft(asked);
  }
  const key = `reconciliation:${JSON.stringify(asked)}`;
  const generated = Object.values(asked).some(Boolean);
  // True from pressing Generate until its report arrives. A status chosen in
  // the summary, or a quiet refresh, keeps what is on screen instead.
  const [running, setRunning] = useState(false);
  const fetcher = useCallback(
    () =>
      generated ?
        fetchReconciliation(
          JSON.parse(key.slice("reconciliation:".length)),
        ).finally(() => setRunning(false))
      : Promise.resolve(null),
    [key, generated],
  );
  const { data, error, loading, refreshing, reload } = useResource(
    key,
    fetcher,
    { keepPrevious: true },
  );
  const busy = generated && (running || loading);

  // No invoice is dated ahead, so neither date may be.
  const today = toIsoDay(new Date());

  function generate() {
    if (!Object.values(draft).some((value) => value.trim())) {
      setNeeded("Choose a date range, a status or enter some text first.");
      return;
    }
    setNeeded("");
    const same = Object.keys(draft).every(
      (name) => draft[name] === asked[name],
    );
    setRunning(true);
    if (same) reload();
    else {
      // Even a report made moments ago is made again.
      invalidate(`reconciliation:${JSON.stringify(draft)}`);
      update(draft);
    }
  }

  // A status in the summary narrows the report; pressed again it shows all,
  // unless the status is the only thing that was asked for.
  function pickStatus(status) {
    const others = asked.from || asked.to || asked.search;
    update({ status: asked.status === status && others ? "" : status });
  }

  const rows = data?.rows ?? [];
  const shown = paginate(rows, page, pageSize);
  const starts = new Set((data?.groups ?? []).map(([, first]) => first));

  const download = () => {
    setProblem("");
    downloadReconciliation(data, rows).catch(() =>
      setProblem("The Excel file could not be made. Reload and try again."),
    );
  };

  return (
    <div className="table-page">
      <form
        className="table-toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          generate();
        }}
      >
        <div className="toolbar-field">
          <span>Status</span>
          <Select
            label="Status"
            value={draft.status}
            options={[
              { value: "", label: "All statuses" },
              ...STATUSES.map((name) => ({ value: name, label: name })),
            ]}
            onChange={(status) => setDraft({ ...draft, status })}
          />
        </div>
        <label className="toolbar-field toolbar-grow">
          <span>Search</span>
          <input
            className="control"
            type="search"
            value={draft.search}
            placeholder="Bill no, party, IRN or UTR"
            onChange={(e) => setDraft({ ...draft, search: e.target.value })}
          />
        </label>
        <div className="toolbar-field">
          <span>Invoice date from</span>
          <DatePicker
            label="Invoice date from"
            value={draft.from}
            max={draft.to || today}
            onChange={(from) => setDraft({ ...draft, from })}
          />
        </div>
        <div className="toolbar-field">
          <span>Invoice date to</span>
          <DatePicker
            label="Invoice date to"
            value={draft.to}
            min={draft.from || undefined}
            max={today}
            onChange={(to) => setDraft({ ...draft, to })}
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Generating…" : "Generate"}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => setSetting(true)}
        >
          Settings
        </button>
      </form>

      {[needed, error, problem].filter(Boolean).map((message) => (
        <p key={message} className="page-banner page-banner-error" role="alert">
          {message}
        </p>
      ))}
      {!generated && !needed && (
        <p className="upl-sub">
          Choose a date range, a status or enter some text, then press Generate.
        </p>
      )}
      {busy && <ReportLoader />}
      {generated && data && !busy && data.counts.length === 0 && (
        <div className="recon-card">
          <EmptyState
            icon={<ChartIcon size={26} />}
            title="No invoices found"
            hint="Nothing matches these dates, status or search. If this is a new start, add the invoice, IRN, payment and bank files first."
          >
            <Link to="/data-uploads" className="btn btn-secondary">
              Go to Data Uploads
            </Link>
          </EmptyState>
        </div>
      )}
      {generated && data && !busy && data.counts.length > 0 && (
        <div aria-busy={refreshing}>
          <ReconciliationSummary
            counts={data.counts}
            today={data.today && formatDate(data.today)}
            asOf={data.asOf && formatDate(data.asOf)}
            selected={asked.status}
            onSelect={pickStatus}
          >
            <button
              type="button"
              className="btn btn-primary"
              disabled={!rows.length || refreshing}
              onClick={download}
            >
              Download Excel
            </button>
          </ReconciliationSummary>
          <div
            className="table-wrap upl-rows-wrap"
            tabIndex={0}
            role="region"
            aria-label="Invoice reconciliation"
          >
            <table className="data-table upl-rows recon-table">
              <thead>
                <tr className="recon-band">
                  {bands(data.columns, data.groups).map((band, i) => (
                    <th
                      key={band.title}
                      colSpan={band.span}
                      className={`recon-band-${i} ${i > 0 ? "recon-gstart" : ""}`}
                    >
                      {band.title}
                    </th>
                  ))}
                </tr>
                <tr>
                  {data.columns.map((c, i) => (
                    <th key={c.name} className={columnClass(c, i, starts)}>
                      {c.heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.rows.length === 0 && (
                  <tr>
                    <td colSpan={data.columns.length} className="table-empty">
                      No invoices match.
                    </td>
                  </tr>
                )}
                {shown.rows.map((row) => (
                  <tr key={row.BillNo}>
                    {data.columns.map((c, i) => (
                      <td key={c.name} className={columnClass(c, i, starts)}>
                        <Cell row={row} column={c} onWorking={setWorking} />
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
      {setting && (
        <DaySettings
          onClose={() => setSetting(false)}
          onSaved={() => {
            setSetting(false);
            // The statuses on screen were worked out with the old limits.
            if (generated) reload();
          }}
        />
      )}
      {working && (
        <ReconciliationWorking
          bill={working}
          onClose={() => setWorking(null)}
        />
      )}
    </div>
  );
}
