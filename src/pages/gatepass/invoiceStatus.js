/** Where a gate pass's invoice stands, as the list and the detail page show it. */
export const INVOICE_STATUS = {
  awaiting: { tone: "muted", label: "Awaiting invoice" },
  review: { tone: "warn", label: "Pending review" },
  verified: { tone: "good", label: "Verified" },
};

export const invoiceStatusOf = (status) =>
  INVOICE_STATUS[status] ?? INVOICE_STATUS.awaiting;
