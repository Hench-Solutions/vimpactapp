/** The statuses to choose from, and the colour each one is shown in. */
export const STATUSES = [
  "Fully paid",
  "Partly paid",
  "Awaiting payment",
  "Awaiting IRN",
  "IRN missing (> 12 days)",
  "IRN Pending Reconciliation",
  "IRN Receiving In Progress",
];

const TONES = {
  "Fully paid": "good",
  "Partly paid": "warn",
  "Awaiting payment": "info",
  "Awaiting IRN": "neutral",
  "IRN missing (> 12 days)": "bad",
};

/** Any other IRN status Flipkart reports is a wait, shown like a payment wait. */
export const statusTone = (status) => TONES[status] ?? "info";
