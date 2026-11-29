import { onClearCache } from "../../lib/useResource";

export const SETTINGS_KEY = "vimpactapp:labelSettings";
export const DEFAULT_SETTINGS = {
  company: "VIMPACT CARE PVT LTD",
  numbering: "sku",
  offsetX: 0,
  offsetY: 0,
};

// The uploaded sheet and choices, kept while you visit other pages (never saved to disk).
let upload = null;
// Another user signing in on this computer must not see it.
onClearCache(() => (upload = null));
export const keptUpload = () => upload;
export const keepUpload = (next) => (upload = next);

export function loadSettings() {
  try {
    return {
      ...DEFAULT_SETTINGS,
      ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Printed box-number range for a row, honouring the user's From/To (reprint) inputs. */
export function rangeFor(row, numbering, input) {
  const n = numbering[row.id];
  if (!n) return null;
  const min = n.offset + 1;
  const max = n.offset + row.boxes;
  const from =
    input?.from === undefined || input.from === "" ? min : Number(input.from);
  const to =
    input?.to === undefined || input.to === "" ? max : Number(input.to);
  const valid =
    Number.isInteger(from) &&
    Number.isInteger(to) &&
    from >= min &&
    to <= max &&
    from <= to;
  return {
    min,
    max,
    from,
    to,
    total: n.total,
    valid,
    count: valid ? to - from + 1 : 0,
  };
}

export function buildLabels(row, range, company) {
  const labels = [];
  for (let b = range.from; b <= range.to; b++) {
    labels.push({
      key: `${row.id}-${b}`,
      company,
      item: row.item,
      fsn: row.fsn,
      docket: row.docket,
      po: row.po,
      transporter: row.transporter,
      party: row.party,
      bill: row.bill,
      boxNo: b,
      boxTotal: range.total,
    });
  }
  return labels;
}
