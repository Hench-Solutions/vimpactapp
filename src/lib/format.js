const DATE = { day: "2-digit", month: "short", year: "numeric" };

export const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString("en-GB", DATE) : "—";

export const formatDateTime = (value) =>
  value ?
    new Date(value).toLocaleString("en-GB", {
      ...DATE,
      hour: "2-digit",
      minute: "2-digit",
    })
  : "—";

/** "YYYY-MM-DD" for a Date, in this device's own calendar. */
export const toIsoDay = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** A Date at local midnight for "YYYY-MM-DD", or null. */
export function fromIsoDay(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
  if (!match) return null;
  const date = new Date(+match[1], +match[2] - 1, +match[3]);
  return toIsoDay(date) === value ? date : null;
}
