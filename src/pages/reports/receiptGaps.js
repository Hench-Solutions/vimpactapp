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
    label: "Payment not found",
    fits: (r) => r.gap === "unmatched",
  },
  {
    key: "diff",
    label: "With a difference",
    fits: (r) => r.gap !== "missing" && Boolean(r.diff),
  },
];

/**
 * Lines of these dates whose receipt or invoice number has the text. The date is
 * the invoice's, or the receipt's where no invoice date is known.
 */
export function findReceipts(items, { search, from, to }) {
  const text = search.trim().toLowerCase();
  return items.filter((r) => {
    const date = r.invoiceDate ?? r.receiptDate;
    return (
      (!from || date >= from) &&
      (!to || date <= to) &&
      (!text ||
        [r.receiptNo, r.invoiceNo].some((no) =>
          no?.toLowerCase().includes(text),
        ))
    );
  });
}
