import { yearStart } from "../reports/reportRows.js";

/** Filter changes that put an entry just added on `day` in view, newest first. */
export function showAdded({ from, to }, day, today) {
  // With no filter left, the page goes back to this financial year.
  const [start, end] = from || to ? [from, to] : [yearStart(today), today];
  const outside = (start && day < start) || (end && day > end);
  return {
    search: "",
    group: "",
    sort: "",
    dir: "",
    ...(outside && { from: day, to: day }),
  };
}
