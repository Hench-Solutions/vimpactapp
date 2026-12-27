/** The buttons over the receipt report, and the lines each one shows. */
export const SHOWS = [
  { key: "", label: "All", fits: () => true },
  {
    key: "missing",
    label: "Missed in receipt",
    fits: (r) => r.gap === "missing",
  },
  {
    key: "unmatched",
    label: "Amount not matching",
    fits: (r) => r.gap === "unmatched",
  },
  {
    key: "diff",
    label: "With a difference",
    fits: (r) => r.gap !== "missing" && Boolean(r.diff),
  },
];

/** Invoices of these dates whose own or whose receipts' number has the text. */
export function findReceipts(items, { search, from, to }) {
  const text = search.trim().toLowerCase();
  return items.filter(
    (r) =>
      (!from || r.invoiceDate >= from) &&
      (!to || r.invoiceDate <= to) &&
      (!text ||
        [r.invoiceNo, ...r.receipts.map(({ no }) => no)].some((no) =>
          no.toLowerCase().includes(text),
        )),
  );
}
