/** The statuses to choose from, and the colour each one is shown in. */
export const STATUSES = [
  "Fully paid",
  "Partly paid",
  "Awaiting payment",
  "Payment Due",
  "Awaiting IRN",
  "IRN Pending",
  "IRN missing (> 12 days)",
  "IRN Pending Reconciliation",
  "IRN Receiving In Progress",
];

const TONES = {
  "Fully paid": "good",
  "Partly paid": "warn",
  "Awaiting payment": "info",
  "Payment Due": "warn",
  "Awaiting IRN": "neutral",
  "IRN Pending": "warn",
  "IRN missing (> 12 days)": "bad",
};

/** Any other IRN status Flipkart reports is a wait, shown like a payment wait. */
export const statusTone = (status) => TONES[status] ?? "info";
