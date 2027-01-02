import { ChartIcon } from "../../components/Icons";
import DatePicker from "../../components/ui/DatePicker";
import EmptyState from "../../components/ui/EmptyState";
import { useResetPage } from "../../lib/resetPage";

import "./reconciliation.css";

/**
 * The bar over a table: its own fields (children), search, dates if it has
 * any (dateName), the button and Reset. The button says Search; reports say
 * Generate.
 * filters: what useReportFilters returned. question: shown until a report is
 * asked for; not needed by one that shows at once.
 */
export default function ReportForm({
  filters,
  className = "",
  placeholder,
  dateName,
  question,
  busy,
  onGenerate,
  searchLabel = "Search",
  generate = false,
  actions,
  children,
}) {
  const { draft, setDraft, today, needed, generated } = filters;
  const reset = useResetPage();
  return (
    <>
      <form
        className={`table-toolbar ${className}`}
        onSubmit={(e) => {
          e.preventDefault();
          onGenerate();
        }}
      >
        {children}
        <label className="toolbar-field toolbar-grow">
          <span>{searchLabel}</span>
          <input
            className="control"
            type="search"
            value={draft.search}
            placeholder={placeholder}
            onChange={(e) => setDraft({ ...draft, search: e.target.value })}
          />
        </label>
        {dateName && (
          <>
            <div className="toolbar-field">
              <span>{dateName} from</span>
              <DatePicker
                label={`${dateName} from`}
                value={draft.from}
                max={draft.to || today}
                onChange={(from) => setDraft({ ...draft, from })}
              />
            </div>
            <div className="toolbar-field">
              <span>{dateName} to</span>
              <DatePicker
                label={`${dateName} to`}
                value={draft.to}
                min={draft.from || undefined}
                max={today}
                onChange={(to) => setDraft({ ...draft, to })}
              />
            </div>
          </>
        )}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {generate ?
            busy ?
              "Generating…"
            : "Generate"
          : busy ?
            "Searching…"
          : "Search"}
        </button>
        <button type="button" className="btn btn-secondary" onClick={reset}>
          Reset
        </button>
        {actions}
      </form>
      {needed && (
        <p className="page-banner page-banner-error" role="alert">
          {needed}
        </p>
      )}
      {!generated && (
        <div className="recon-card">
          <EmptyState
            icon={<ChartIcon size={26} />}
            title={question}
            hint={`This financial year up to today is already chosen. Change it if you need to, then press ${generate ? "Generate" : "Search"}.`}
          />
        </div>
      )}
    </>
  );
}
