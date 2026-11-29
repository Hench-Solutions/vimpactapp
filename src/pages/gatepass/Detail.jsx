import { useCallback, useState } from "react";

import { useLocation, useNavigate, useParams } from "react-router-dom";

import {
  AlertIcon,
  CheckIcon,
  CloseIcon,
  SearchIcon,
} from "../../components/Icons";
import { CardSkeleton } from "../../components/LoadingState";
import DatePicker from "../../components/ui/DatePicker";
import {
  fetchGatePass,
  fetchGatePassPhotos,
  runGatePassOcr,
  saveGatePassInvoice,
} from "../../lib/api";
import { formatDateTime } from "../../lib/format";
import { invalidate, primeCache, useResource } from "../../lib/useResource";

const OCR_BANNER = {
  ok: {
    cls: "ok",
    Icon: CheckIcon,
    text: "Filled automatically from OCR — check before saving.",
  },
  failed: {
    cls: "failed",
    Icon: AlertIcon,
    text: "OCR could not read this document — please enter the details manually.",
  },
  manual: { cls: "ok", Icon: CheckIcon, text: "Saved manually." },
  // The next two describe the last OCR run only; they are never stored.
  unchanged: {
    cls: "ok",
    Icon: CheckIcon,
    text: "OCR found nothing new to fill in. Your details are unchanged.",
  },
  unread: {
    cls: "failed",
    Icon: AlertIcon,
    text: "OCR could not read this document. Your details are unchanged.",
  },
  pending: null,
};

function DocEmptyState({ title, detail, onRetry }) {
  return (
    <div className="gpd-doc-state" role="status">
      <div className="gpd-doc-state-icon" aria-hidden="true">
        <svg viewBox="0 0 48 48" width="40" height="40" fill="none">
          <rect
            x="10"
            y="6"
            width="28"
            height="36"
            rx="3"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M16 16h16M16 22h12M16 28h14"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <p className="gpd-doc-state-title">{title}</p>
      {detail && <p className="gpd-doc-state-detail">{detail}</p>}
      {onRetry && (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onRetry}
        >
          Try again
        </button>
      )}
    </div>
  );
}

const PHOTO_FRESH_MS = 10 * 60_000;

const toForm = (record) => ({
  invoiceNo: record.invoiceNo || "",
  invoiceDate: record.invoiceDate ? record.invoiceDate.slice(0, 10) : "",
  vendorName: record.vendorName || "",
  amount: record.amount ?? "",
});

export default function GatePassDetail() {
  const { gatePassId } = useParams();
  const fetcher = useCallback(() => fetchGatePass(gatePassId), [gatePassId]);
  const { data, error, reload } = useResource(`gp:${gatePassId}`, fetcher);

  // The form is built only from the saved record, so it can never start blank
  // and overwrite what is stored.
  if (!data) {
    return error ?
        <DocEmptyState
          title="Couldn’t load this gate pass"
          detail={error}
          onRetry={reload}
        />
      : <div className="gpd-layout">
          <CardSkeleton lines={4} tall />
          <CardSkeleton lines={8} />
        </div>;
  }
  return (
    <GatePassView key={gatePassId} gatePassId={gatePassId} record={data} />
  );
}

function GatePassView({ gatePassId, record }) {
  const navigate = useNavigate();
  const location = useLocation();

  const photoFetcher = useCallback(
    () => fetchGatePassPhotos(gatePassId),
    [gatePassId],
  );
  const photoData = useResource(`photos:${gatePassId}`, photoFetcher, {
    freshMs: PHOTO_FRESH_MS,
  });
  const photos = photoData.data ?? [];
  const { loading, error } = photoData;
  const loadPhotos = photoData.reload;

  const [activeIdx, setActiveIdx] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [failedImage, setFailedImage] = useState(null);
  const [imgRetry, setImgRetry] = useState(0);
  const [failedLightbox, setFailedLightbox] = useState(null);

  const [invoice, setInvoice] = useState(() => toForm(record));
  const [ocrStatus, setOcrStatus] = useState(record.ocrStatus || "pending");
  const [ocrRunning, setOcrRunning] = useState(false);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  /** Keep the cached pass in step, and have lists and counts load again. */
  function remember(changes) {
    primeCache(`gp:${gatePassId}`, { ...record, ...changes });
    invalidate("gp-list");
    invalidate("dashboard");
  }

  const activePhoto = photos[activeIdx];
  // Changes with another picture, a new link or a retry.
  const imageKey = `${activeIdx}|${activePhoto?.url}|${imgRetry}`;
  const imgFailed = failedImage === imageKey;
  const lightboxFailed = failedLightbox === imageKey;
  const retryImage = () => setImgRetry((n) => n + 1);

  function photoSrc(url) {
    if (!url) return "";
    if (imgRetry === 0) return url;
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}_r=${imgRetry}`;
  }

  async function handleRunOcr() {
    const hasDetails = Object.values(invoice).some((value) => value !== "");
    setOcrRunning(true);
    setFormError("");
    try {
      const result = await runGatePassOcr(gatePassId);
      // OCR only fills blanks: anything already on the form stays.
      const read = toForm(result);
      const blanks = Object.keys(read).filter((key) => invoice[key] === "");
      const filled = blanks.some((key) => read[key] !== "");
      setInvoice((prev) => ({
        invoiceNo: prev.invoiceNo || read.invoiceNo,
        invoiceDate: prev.invoiceDate || read.invoiceDate,
        vendorName: prev.vendorName || read.vendorName,
        amount: prev.amount === "" ? read.amount : prev.amount,
      }));
      // Say what this run did to the form, not only what is stored.
      if (result.ocrStatus === "failed") {
        setOcrStatus(hasDetails ? "unread" : "failed");
      } else {
        setOcrStatus(filled ? "ok" : "unchanged");
      }
      // A run that read nothing leaves a pass with saved details as it was.
      const kept =
        result.ocrStatus === "failed" &&
        Object.values(read).some((value) => value !== "");
      remember(kept ? { ...result, ocrStatus: record.ocrStatus } : result);
    } catch (err) {
      setFormError(err.message);
      setOcrStatus(hasDetails ? "unread" : "failed");
    } finally {
      setOcrRunning(false);
    }
  }

  function set(field, value) {
    setInvoice((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSave(e) {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      await saveGatePassInvoice(gatePassId, {
        InvoiceNo: invoice.invoiceNo.trim() || null,
        InvoiceDate: invoice.invoiceDate || null,
        VendorName: invoice.vendorName.trim() || null,
        Amount: invoice.amount === "" ? null : Number(invoice.amount),
      });
      setOcrStatus("manual");
      remember({
        invoiceNo: invoice.invoiceNo.trim() || null,
        invoiceDate: invoice.invoiceDate || null,
        vendorName: invoice.vendorName.trim() || null,
        amount: invoice.amount === "" ? null : Number(invoice.amount),
        ocrStatus: "manual",
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const banner = OCR_BANNER[ocrStatus];

  return (
    <div className="gpd-page">
      <button
        type="button"
        className="btn btn-link gpd-back"
        onClick={() => navigate(location.state?.from || "/gatepass/all")}
      >
        ← Back to list
      </button>

      <div className="gpd-layout">
        <div className="gpd-left">
          {loading && <CardSkeleton lines={4} tall />}

          {!loading && error && (
            <DocEmptyState
              title="Couldn’t load documents"
              detail={error}
              onRetry={loadPhotos}
            />
          )}

          {!loading && !error && photos.length === 0 && (
            <DocEmptyState
              title="No documents"
              detail="Nothing was uploaded for this gate pass."
            />
          )}

          {!loading && !error && photos.length > 0 && (
            <>
              <div className="gpd-tabs">
                {photos.map((p, i) => (
                  <button
                    key={p.photoId}
                    type="button"
                    className={`gpd-tab ${activeIdx === i ? "active" : ""}`}
                    onClick={() => setActiveIdx(i)}
                  >
                    Pic {i + 1}
                  </button>
                ))}
              </div>

              {imgFailed || !activePhoto?.url ?
                <DocEmptyState
                  title="Image unavailable"
                  detail="This document couldn’t be loaded. Check the link or try again."
                  onRetry={activePhoto?.url ? retryImage : undefined}
                />
              : <button
                  type="button"
                  className="gpd-preview"
                  onClick={() => setLightbox(true)}
                >
                  <img
                    key={`${activePhoto.photoId}-${imgRetry}`}
                    src={photoSrc(activePhoto.url)}
                    alt={`Document ${activeIdx + 1}`}
                    className="gpd-preview-img"
                    onError={() => setFailedImage(imageKey)}
                  />
                  <span className="gpd-preview-hint">
                    Click to view full size
                  </span>
                </button>
              }
            </>
          )}
        </div>

        <form className="gpd-right" onSubmit={handleSave}>
          <div className="gpd-field">
            <span>Gate Pass No.</span>
            <input
              type="text"
              value={record.gatePassNo}
              readOnly
              className="gpd-readonly"
            />
          </div>
          <div className="gpd-field">
            <span>Guard</span>
            <input
              type="text"
              value={record.guardName || "—"}
              readOnly
              className="gpd-readonly"
            />
          </div>
          <div className="gpd-field">
            <span>Entry Date</span>
            <input
              type="text"
              value={formatDateTime(record.createdAt)}
              readOnly
              className="gpd-readonly"
            />
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={handleRunOcr}
            disabled={ocrRunning || photos.length === 0}
            style={{ marginBottom: 8 }}
          >
            {ocrRunning ?
              "Reading document…"
            : <>
                <SearchIcon size={16} />
                Run OCR
              </>
            }
          </button>

          {banner && (
            <div className={`gpd-ocr-banner ${banner.cls}`}>
              <banner.Icon size={15} className="gpd-ocr-banner-icon" />
              <span>{banner.text}</span>
            </div>
          )}

          <div className="gpd-field">
            <span>Invoice No.</span>
            <input
              type="text"
              value={invoice.invoiceNo}
              maxLength={50}
              onChange={(e) => set("invoiceNo", e.target.value)}
            />
          </div>
          <div className="gpd-field">
            <span>Invoice Date</span>
            <DatePicker
              label="Invoice date"
              value={invoice.invoiceDate}
              onChange={(v) => set("invoiceDate", v)}
            />
          </div>
          <div className="gpd-field">
            <span>Vendor Name</span>
            <input
              type="text"
              value={invoice.vendorName}
              maxLength={150}
              onChange={(e) => set("vendorName", e.target.value)}
              placeholder="OCR can't read this reliably. Enter it manually."
            />
          </div>
          <div className="gpd-field">
            <span>Amount</span>
            <input
              type="number"
              value={invoice.amount}
              onChange={(e) => set("amount", e.target.value)}
            />
          </div>

          {formError && (
            <p className="login-field" style={{ color: "var(--crit)" }}>
              {formError}
            </p>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-block gpd-save"
            disabled={saving}
          >
            {saving ?
              "Saving…"
            : saved ?
              <>
                <CheckIcon size={16} />
                Saved
              </>
            : "SAVE"}
          </button>
        </form>
      </div>

      {lightbox && activePhoto && (
        <div className="gpd-lightbox" onClick={() => setLightbox(false)}>
          <div
            className="gpd-lightbox-inner"
            onClick={(e) => e.stopPropagation()}
          >
            {lightboxFailed || imgFailed || !activePhoto.url ?
              <DocEmptyState
                title="Image unavailable"
                detail="Full-size preview couldn’t be loaded."
                onRetry={retryImage}
              />
            : <img
                key={`lb-${activePhoto.photoId}-${imgRetry}`}
                src={photoSrc(activePhoto.url)}
                alt={`Document ${activeIdx + 1} full size`}
                className="gpd-lightbox-img"
                onError={() => setFailedLightbox(imageKey)}
              />
            }
          </div>
          <button
            className="gpd-lightbox-close"
            onClick={() => setLightbox(false)}
            aria-label="Close"
          >
            <CloseIcon size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
