/** The statuses to choose from, and the colour each one is shown in. */
export const STATUSES = [
  "Fully paid",
  "Partly paid",
  "Paid, not in bank",
  "Awaiting payment",
  "Payment Due",
  "Awaiting IRN",
  "IRN Pending",
];

const TONES = {
  "Fully paid": "good",
  "Partly paid": "warn",
  "Paid, not in bank": "warn",
  "Awaiting payment": "info",
  "Payment Due": "warn",
  "Awaiting IRN": "neutral",
  "IRN Pending": "warn",
};

/** Any other IRN status Flipkart reports is a wait, shown like a payment wait. */
export const statusTone = (status) => TONES[status] ?? "info";
