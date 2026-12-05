import { useCallback } from "react";

import { useLocation, useNavigate, useParams } from "react-router-dom";

import { Bone } from "../../components/LoadingState";
import { fetchUpload } from "../../lib/api";
import { formatDateTime } from "../../lib/format";
import { useResource } from "../../lib/useResource";
import StatusBadge from "./StatusBadge";
import { amount, isPending, pendingKey, period } from "./uploadFormat";
import UploadRows from "./UploadRows";
import { usePolling } from "./usePolling";
import { useUploadActions } from "./useUploadActions";

import "./uploads.css";

function Fact({ label, children }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

const FACTS = [
  "Upload",
  "Type",
  "Rows",
  "Dates in file",
  "Uploaded by",
  "Uploaded",
];

function SummarySkeleton() {
  return (
    <section className="upl-summary" aria-busy="true" aria-label="Loading">
      <div className="upl-summary-head">
        <Bone width="min(60%, 200px)" height={20} />
        <Bone width={82} height={22} />
        <div className="upl-summary-actions">
          <Bone width={110} height="var(--control-height-sm)" />
        </div>
      </div>
      <dl className="upl-facts">
        {FACTS.map((label) => (
          <Fact key={label} label={label}>
            <Bone width="70%" line />
          </Fact>
        ))}
      </dl>
    </section>
  );
}

export default function UploadDetail() {
  const { dumpId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const back = location.state?.from || "/data-uploads";
  const fetcher = useCallback(() => fetchUpload(dumpId), [dumpId]);
  const { data, error, refreshing, reload } = useResource(
    `upload:${dumpId}`,
    fetcher,
  );
  usePolling(pendingKey(data ? [data] : []), refreshing, reload);
  const actions = useUploadActions({ onDeleted: () => navigate(back) });

  return (
    <div className="table-page">
      <button
        type="button"
        className="btn btn-link upl-back"
        onClick={() => navigate(back)}
      >
        ← Back to uploads
      </button>

      {[error, actions.error].filter(Boolean).map((message) => (
        <p key={message} className="page-banner page-banner-error" role="alert">
          {message}
        </p>
      ))}
      {!data && !error && <SummarySkeleton />}

      {data && (
        <>
          <section className="upl-summary" aria-label="Upload details">
            <div className="upl-summary-head">
              <h2 className="upl-name">{data.fileName}</h2>
              <StatusBadge status={data.status} />
              <div className="upl-summary-actions">
                {actions.itemsFor(data).map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    className={`btn btn-sm ${item.danger ? "btn-danger" : "btn-secondary"}`}
                    onClick={item.onSelect}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            <dl className="upl-facts">
              <Fact label="Upload">#{data.dumpId}</Fact>
              <Fact label="Type">{data.typeLabel}</Fact>
              {data.invoiceCount != null && (
                <Fact label="Invoices">{data.invoiceCount}</Fact>
              )}
              <Fact label={data.invoiceCount != null ? "Item lines" : "Rows"}>
                {data.rowCount ?? "—"}
              </Fact>
              {data.replacedOlder > 0 && (
                <Fact label="Replaced older rows">{data.replacedOlder}</Fact>
              )}
              {data.replacedRows > 0 && (
                <Fact label="Replaced by later uploads">
                  {data.replacedRows}
                </Fact>
              )}
              <Fact label="Dates in file">{period(data)}</Fact>
              <Fact label="Uploaded by">{data.uploadedBy}</Fact>
              <Fact label="Uploaded">{formatDateTime(data.uploadedAt)}</Fact>
              {data.accountLast4 && (
                <Fact label="Account ending">{data.accountLast4}</Fact>
              )}
              {data.openingBalance != null && (
                <Fact label="Opening balance">
                  {amount(data.openingBalance)}
                </Fact>
              )}
              {data.closingBalance != null && (
                <Fact label="Closing balance">
                  {amount(data.closingBalance)}
                </Fact>
              )}
            </dl>
          </section>

          {data.status === "failed" && (
            <div
              className="page-banner page-banner-error upl-reason"
              role="alert"
            >
              <b>No rows were saved.</b>
              <p>{data.error}</p>
              {!data.canRetry && (
                <p>Send the corrected file as a new upload.</p>
              )}
            </div>
          )}
          {isPending(data) && (
            <p className="page-banner upl-waiting" role="status">
              The file is still being worked on. This page updates by itself,
              and you can leave it.
            </p>
          )}
          {data.status === "unfinished" && (
            <p className="page-banner page-banner-error" role="alert">
              This upload was never confirmed. Press Retry. If the file did not
              arrive, upload it again.
            </p>
          )}
          {data.status === "completed" && (
            <UploadRows
              dumpId={data.dumpId}
              columns={data.columns}
              grouped={data.grouped}
            />
          )}
        </>
      )}
      {actions.modal}
    </div>
  );
}
