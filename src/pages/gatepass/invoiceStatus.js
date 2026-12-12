/** Where a gate pass's invoice stands, as the list and the detail page show it. */
export const INVOICE_STATUS = {
  awaiting: { tone: "muted", label: "Un-tagged" },
  review: { tone: "warn", label: "Un-tagged" },
  verified: { tone: "good", label: "Tagged with BUSY" },
};

export const invoiceStatusOf = (status) =>
  INVOICE_STATUS[status] ?? INVOICE_STATUS.awaiting;
