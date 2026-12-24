import { useCallback, useRef, useState } from "react";

import { Link } from "react-router-dom";

import { ChartIcon } from "../../components/Icons";
import DatePicker from "../../components/ui/DatePicker";
import EmptyState from "../../components/ui/EmptyState";
import Pagination from "../../components/ui/Pagination";
import Select from "../../components/ui/Select";
import { fetchReconciliation, fetchReconciliationParties } from "../../lib/api";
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
/** Under this many rupees an amount is rounding, not something to look at. */
const SMALL = 10;
/** The sums a row leads to stand out from the figures behind them. */
const MARKS = {
  NetPayable: "recon-mark recon-mark-net",
  Paid: "recon-mark recon-mark-paid",
  Outstanding: "recon-mark recon-mark-due",
  ToReceive: "recon-mark recon-mark-due",
};

/** 1 April of the financial year a day falls in, as "YYYY-MM-DD". */
const yearStart = (day) => {
  const [year, month] = day.split("-").map(Number);
  return `${month < 4 ? year - 1 : year}-04-01`;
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
        <button
          type="button"
          className="btn btn-link upl-open"
          title="Show how this invoice's status and paid amount were worked out"
          onClick={() => onWorking(value)}
        >
          {value}
        </button>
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
    party: get("party"),
  });
  const { data: parties } = useResource(
    "recon-parties",
    fetchReconciliationParties,
  );
  const [needed, setNeeded] = useState("");
  const [working, setWorking] = useState(null);
  const [setting, setSetting] = useState(false);
  const asked = {
    from: get("from"),
    to: get("to"),
    search: get("search"),
    status: get("status"),
    party: get("party"),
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
      setNeeded(
        "Choose a date range, a party, a status or enter some text first.",
      );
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

  /** A ready question for the opening page. */
  const ask = (party) => {
    setRunning(true);
    update({ party, from: yearStart(today) });
  };

  // A status in the summary narrows the report; pressed again it shows all,
  // unless the status is the only thing that was asked for.
  function pickStatus(status) {
    const others = asked.from || asked.to || asked.search || asked.party;
    update({ status: asked.status === status && others ? "" : status });
  }

  const rows = data?.rows ?? [];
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

  const download = () => {
    setProblem("");
    downloadReconciliation(data, rows, asked.party).catch(() =>
      setProblem("The Excel file could not be made. Reload and try again."),
    );
  };

  return (
    <div className="table-page">
      <form
        className="table-toolbar recon-filters"
        onSubmit={(e) => {
          e.preventDefault();
          generate();
        }}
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
            placeholder="Bill, PO, UTR…"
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
      {!generated && (
        <div className="recon-card">
          <EmptyState
            icon={<ChartIcon size={26} />}
            title="Which invoices do you want to reconcile?"
            hint="Choose a party, status or dates above and press Generate, or start with this financial year."
          >
            <div className="recon-starts">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => ask("Flipkart")}
              >
                Flipkart, this year
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => ask("")}
              >
                All parties, this year
              </button>
            </div>
          </EmptyState>
        </div>
      )}
      {busy && <ReportLoader party={asked.party} />}
      {generated && data && !busy && data.counts.length === 0 && (
        <div className="recon-card">
          <EmptyState
            icon={<ChartIcon size={26} />}
            title="No invoices found"
            hint="Nothing matches these dates, party, status or search. If this is a new start, add the invoice, IRN, payment, bank and sales return files first."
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
            <button
              type="button"
              className="btn btn-primary"
              disabled={!rows.length || refreshing}
              onClick={download}
            >
              Download Excel
            </button>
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
                      className={`recon-band-${i} ${i > 0 ? "recon-gstart" : ""}`}
                    >
                      <span>{band.title}</span>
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
