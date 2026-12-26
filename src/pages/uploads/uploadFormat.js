// How upload values are shown. Dates from a file arrive as text and are turned
// into local dates directly, so no time zone can shift them.
import { formatDate, fromIsoDay } from "../../lib/format";

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_XLS_BYTES = 10 * 1024 * 1024; // the old format needs more memory to read

/** "2026-11-25" or "2026-11-25 23:24:42" as "25 Nov 2026[, 23:24]". */
export function fileDate(value) {
  const day = fromIsoDay(value?.slice(0, 10));
  if (!day) return "—";
  const time = value.slice(11, 16);
  // Midnight means the file gave a day without a time.
  return time && time !== "00:00" ?
      `${formatDate(day)}, ${time}`
    : formatDate(day);
}

export const amount = (value) =>
  value == null ? "—" : (
    Number(value).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );

export function cellText(value, kind) {
  if (value == null || value === "") return "—";
  if (kind === "money") return amount(value);
  if (kind === "decimal")
    return Number(value).toLocaleString("en-IN", { maximumFractionDigits: 3 });
  if (kind === "date" || kind === "bankdate" || kind === "datetime")
    return fileDate(value);
  return String(value);
}

/** "9 vouchers", and "15 lines" where a record has several rows in the file. */
export function uploadSize({ recordCount, recordName, rowCount }) {
  if (recordCount == null) return { records: "—", lines: "" };
  return {
    records: `${recordCount.toLocaleString("en-IN")} ${recordName}`,
    lines:
      rowCount > recordCount ? `${rowCount.toLocaleString("en-IN")} lines` : "",
  };
}

export const period = ({ periodFrom, periodTo }) =>
  periodFrom || periodTo ?
    periodFrom === periodTo ?
      fileDate(periodFrom)
    : `${fileDate(periodFrom)} – ${fileDate(periodTo)}`
  : "—";

export const STATUS = {
  uploading: { label: "Uploading", tone: "warn" },
  processing: { label: "Processing", tone: "warn" },
  completed: { label: "Completed", tone: "good" },
  failed: { label: "Failed", tone: "bad" },
  unfinished: { label: "Upload not finished", tone: "bad" },
};

/** Which uploads the server may still change on its own, as one string. */
export const pendingKey = (uploads) =>
  uploads
    .filter(isPending)
    .map((u) => `${u.dumpId}:${u.status}`)
    .join(" ");

/** True while the server may still change this upload on its own. */
export const isPending = (upload) =>
  upload?.status === "uploading" || upload?.status === "processing";

/** A reason the file cannot be sent at all, or "". */
export function fileProblem(file) {
  if (!/\.(xlsx|xls)$/i.test(file.name)) return "Choose an .xlsx or .xls file.";
  if (!file.size) return "This file is empty.";
  if (/\.xls$/i.test(file.name) && file.size > MAX_XLS_BYTES)
    return "An .xls file can be at most 10 MB. Save it as .xlsx in Excel.";
  if (file.size > MAX_FILE_BYTES) return "The file is larger than 20 MB.";
  return "";
}
