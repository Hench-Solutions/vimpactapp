import { useCallback, useMemo, useRef, useState } from "react";

import { Link } from "react-router-dom";

import { ChartIcon } from "../../components/Icons";
import EmptyState from "../../components/ui/EmptyState";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import SortHeading from "../../components/ui/SortHeading";
import {
  fetchOperational,
  fetchReconciliation,
  fetchReconciliationParties,
} from "../../lib/api";
import { formatDate } from "../../lib/format";
import { paginate } from "../../lib/paginate";
import { invalidate, useResource } from "../../lib/useResource";
import { cellText } from "../uploads/uploadFormat";
import DaySettings from "./DaySettings";
import DownloadButtons from "./DownloadButtons";
import { downloadReconciliation } from "./reconciliationExcel";
import { reconciliationPdf } from "./reconciliationPdf";
import { STATUSES, statusTone } from "./reconciliationStatus";
import ReconciliationSummary from "./ReconciliationSummary";
import ReconciliationWorking from "./ReconciliationWorking";
import ReportForm from "./ReportForm";
import ReportLoader from "./ReportLoader";
import { sortRows } from "./reportRows";
import { useReportFilters } from "./useReportFilters";

import "../uploads/uploads.css";
import "./reconciliation.css";

const NUMERIC = new Set(["money", "qty", "decimal"]);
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

/** Short names for the jump buttons over the table, by each group's first column. */
const JUMPS = {
  SNo: "Invoice",
  IrnId: "IRN",
  ErpId: "Payments",
  BankAmount: "Bank",
  ReturnNos: "Returns",
  Status: "Result",
};
/** The statuses the operational team follows up. */
const FOLLOW_UP = ["IRN Pending", "Payment Due"];
/** Which band colour each group takes. */
const BAND_OF = {
  "BUSY INVOICE": 0,
  "IRN (receipt)": 1,
  "PAYMENTS & DEBIT NOTES": 2,
  "BANK STATEMENT": 3,
  "SALES RETURN": 4,
  RESULT: 5,
};
/** Under this many rupees an amount is rounding, not something to look at. */
const SMALL = 10;
/** The sums a row leads to stand out from the figures behind them. */
const MARKS = {
  NetPayable: "recon-mark recon-mark-net",
  Paid: "recon-mark recon-mark-paid",
  Outstanding: "recon-mark recon-mark-due",
  ToReceive: "recon-mark recon-mark-due",
};

/** Classes for a column's cells: stays in view, or begins a group. */
const columnClass = (c, i, starts) =>
  [
    NUMERIC.has(c.kind) ? "num" : "",
    MARKS[c.name] ?? "",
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
  if (column.name === "Utrs" || column.name === "BankRefs")
    return value ?
        <div className="recon-checks recon-mono">{value}</div>
      : null;
  if (column.name === "BillNo")
    return (
      <>
        {onWorking ?
          <button
            type="button"
            className="btn btn-link upl-open"
            title="Show how this invoice's status and paid amount were worked out"
            onClick={() => onWorking(value)}
          >
            {value}
          </button>
        : <b>{value}</b>}
        {/* The Status column is far to the right; here it is always in view. */}
        <small className={`recon-dot ${statusTone(row.Status)}`}>
          {row.Status}
        </small>
      </>
    );
  if (["Party", "Transporter", "RejectionReason"].includes(column.name))
    return (
      <div className="recon-clip" title={value}>
        {value || <span className="recon-none">–</span>}
      </div>
    );
  const text = cellText(value, column.kind);
  if (text === "—") return <span className="recon-none">–</span>;
  if (MARKS[column.name] && Math.abs(value) < SMALL)
    return <span className="recon-small">{text}</span>;
  return column.kind === "money" && value < 0 ?
      <span className="recon-minus">{text}</span>
    : text;
}

const Status = ({ name }) => (
  <span className={`status-badge ${statusTone(name)}`}>{name}</span>
);

/**
 * Invoice by invoice: received by the party, paid, and seen in the bank.
 * operational: the same screen for the team that follows up overdue invoices;
 * the server sends it no payment, bank or return figures.
 */
export default function InvoiceReconciliation({ operational = false }) {
  const source = operational ? "operational" : "reconciliation";
  const filters = useReportFilters(["from", "to", "search", "status", "party"]);
  const { page, pageSize, update, asked, generated, draft, setDraft } = filters;
  const { sort, sortBy } = filters;
  const { data: parties } = useResource(
    "recon-parties",
    fetchReconciliationParties,
  );
  const [working, setWorking] = useState(null);
  const [setting, setSetting] = useState(false);
  const key = `${source}:${JSON.stringify(asked)}`;
  // True from pressing Generate until its report arrives. A status chosen in
  // the summary, or a quiet refresh, keeps what is on screen instead.
  const [running, setRunning] = useState(false);
  const fetcher = useCallback(
    () =>
      generated ?
        (operational ? fetchOperational : fetchReconciliation)(
          JSON.parse(key.slice(source.length + 1)),
        ).finally(() => setRunning(false))
      : Promise.resolve(null),
    [key, generated, operational, source],
  );
  const { data, error, loading, refreshing, reload } = useResource(
    key,
    fetcher,
    { keepPrevious: true },
  );
  const busy = generated && (running || loading);

  const generate = () =>
    filters.submit((wanted, same) => {
      setRunning(true);
      if (same) reload();
      // Even a report made moments ago is made again.
      else invalidate(`${source}:${JSON.stringify(wanted)}`);
    });

  // A status in the summary narrows the report; pressed again it shows all,
  // unless the status is the only thing that was asked for.
  function pickStatus(status) {
    const others = asked.from || asked.to || asked.search || asked.party;
    update({ status: asked.status === status && others ? "" : status });
  }

  const rows = useMemo(() => {
    const all = data?.rows ?? [];
    return sort.name ? sortRows(all, (r) => r[sort.name], sort.down) : all;
  }, [data, sort.name, sort.down]);
  const shown = paginate(rows, page, pageSize);
  const starts = new Set((data?.groups ?? []).map(([, first]) => first));

  const wrapRef = useRef(null);
  const [section, setSection] = useState(0);
  /** Where each group begins, from the table's left edge. */
  const groupStarts = () => {
    const ths = [...wrapRef.current.querySelectorAll(".recon-band th")];
    return ths.map((th) => th.offsetLeft - ths[0].offsetLeft);
  };
  /** How much of the table the fixed columns cover; on a small screen none are fixed. */
  const fixedWidth = () => {
    const last = wrapRef.current.querySelector("tbody .recon-stick-2");
    return last && getComputedStyle(last).position === "sticky" ?
        last.offsetWidth + parseFloat(getComputedStyle(last).left)
      : 0;
  };
  const jump = (i) =>
    wrapRef.current.scrollTo({
      left: i && groupStarts()[i] - fixedWidth(),
      behavior:
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ?
          "auto"
        : "smooth",
    });
  const followScroll = () => {
    const edge = wrapRef.current.scrollLeft + fixedWidth() + 40;
    setSection(
      Math.max(
        0,
        groupStarts().findLastIndex((start) => start <= edge),
      ),
    );
  };

  const note = [
    asked.from && `From ${formatDate(asked.from)}`,
    asked.to && `up to ${formatDate(asked.to)}`,
    asked.status,
    asked.search && `Search: ${asked.search}`,
    data?.bankUpTo && `Bank statement up to ${formatDate(data.bankUpTo)}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="table-page">
      <ReportForm
        filters={filters}
        className="recon-filters"
        placeholder={operational ? "Bill, PO, docket…" : "Bill, PO, UTR…"}
        dateName="Invoice date"
        question={
          operational ?
            "Which pending invoices do you want to see?"
          : "Which invoices do you want to reconcile?"
        }
        busy={busy}
        onGenerate={generate}
        actions={
          !operational && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setSetting(true)}
            >
              Settings
            </button>
          )
        }
      >
        <div className="toolbar-field">
          <span>Party</span>
          <Select
            label="Party"
            value={draft.party}
            options={[
              { value: "", label: "All parties" },
              ...(parties ?? []).map((name) => ({ value: name, label: name })),
            ]}
            onChange={(party) => setDraft({ ...draft, party })}
          />
        </div>
        <div className="toolbar-field">
          <span>Status</span>
          <Select
            label="Status"
            value={draft.status}
            options={[
              { value: "", label: "All statuses" },
              ...(operational ? FOLLOW_UP : STATUSES).map((name) => ({
                value: name,
                label: name,
              })),
            ]}
            onChange={(status) => setDraft({ ...draft, status })}
          />
        </div>
      </ReportForm>

      {error && (
        <p className="page-banner page-banner-error" role="alert">
          {error}
        </p>
      )}
      {busy && <ReportLoader party={asked.party} operational={operational} />}
      {generated && data && !busy && data.counts.length === 0 && (
        <div className="recon-card">
          <EmptyState
            icon={<ChartIcon size={26} />}
            title="No invoices found"
            hint={
              operational ?
                "Nothing is overdue for these dates, party, status or search."
              : "Nothing matches these dates, party, status or search. If this is a new start, add the invoice, IRN, payment, bank and sales return files first."
            }
          >
            {!operational && (
              <Link to="/data-uploads" className="btn btn-secondary">
                Go to Data Uploads
              </Link>
            )}
          </EmptyState>
        </div>
      )}
      {generated && data && !busy && data.counts.length > 0 && (
        <div aria-busy={refreshing}>
          <ReconciliationSummary
            counts={data.counts}
            limited={data.limited}
            party={asked.party}
            selected={asked.status}
            onSelect={pickStatus}
          />
          <div className="recon-tools">
            <div>
              <span>
                <b>
                  {rows.length.toLocaleString("en-IN")} invoice
                  {rows.length === 1 ? "" : "s"}
                </b>
                {asked.status && (
                  <button
                    type="button"
                    className={`status-badge recon-filter ${statusTone(asked.status)}`}
                    title="Show every status"
                    aria-label={`${asked.status}, show every status`}
                    onClick={() => pickStatus(asked.status)}
                  >
                    {asked.status} <span aria-hidden="true">×</span>
                  </button>
                )}
              </span>
              <small title="Days are counted to today. The files may not reach that far.">
                {data.asOf && `IRN up to ${formatDate(data.asOf)}`}
                {data.asOf && data.bankUpTo && " · "}
                {data.bankUpTo && `Bank up to ${formatDate(data.bankUpTo)}`}
              </small>
            </div>
            <nav className="recon-jumps" aria-label="Go to a part of the table">
              {data.groups.map(([title, first], i) => (
                <button
                  key={first}
                  type="button"
                  title={title}
                  aria-current={i === section ? "true" : undefined}
                  onClick={() => jump(i)}
                >
                  {JUMPS[first] ?? title}
                </button>
              ))}
            </nav>
            <DownloadButtons
              disabled={!rows.length || refreshing}
              onExcel={() => downloadReconciliation(data, rows, asked.party)}
              onPdf={() => reconciliationPdf(data, rows, asked.party, note)}
            />
          </div>
          <div
            ref={wrapRef}
            onScroll={followScroll}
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
                      // By its own group, so a group keeps its colour in both reports.
                      className={`recon-band-${BAND_OF[band.title] ?? i} ${i > 0 ? "recon-gstart" : ""}`}
                    >
                      <span>{band.title}</span>
                    </th>
                  ))}
                </tr>
                <tr>
                  {data.columns.map((c, i) => (
                    <SortHeading
                      key={c.name}
                      name={c.name}
                      sort={sort}
                      onSort={sortBy}
                      className={columnClass(c, i, starts)}
                    >
                      {c.heading}
                    </SortHeading>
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
                        <Cell
                          row={row}
                          column={c}
                          onWorking={operational ? null : setWorking}
                        />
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
