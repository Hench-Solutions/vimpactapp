// The days the dashboard's figures are for. "" is an open end.
import { toIsoDay } from "../../lib/format.js";
import { yearStart } from "../reports/reportRows.js";

export const PERIODS = [
  { value: "all", label: "All time" },
  { value: "year", label: "This financial year" },
  { value: "month", label: "This month" },
  { value: "last", label: "Last month" },
  { value: "custom", label: "Custom dates" },
];

/** today: "YYYY-MM-DD". chosen: the { from, to } of custom dates. */
export function periodRange(key, today, chosen) {
  const [year, month] = today.split("-").map(Number);
  if (key === "year") return { from: yearStart(today), to: today };
  if (key === "month") return { from: `${today.slice(0, 8)}01`, to: today };
  if (key === "last")
    return {
      from: toIsoDay(new Date(year, month - 2, 1)),
      to: toIsoDay(new Date(year, month - 1, 0)),
    };
  if (key === "custom") return { from: chosen.from, to: chosen.to };
  return { from: "", to: "" };
}

/** A link's filters, its dates narrowed to the chosen ones. */
export function within(range, filters) {
  const next = { ...filters };
  if (range.from && !(next.from > range.from)) next.from = range.from;
  if (range.to && !(next.to < range.to)) next.to = range.to;
  return next;
}
