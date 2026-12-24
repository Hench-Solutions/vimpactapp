/** The statuses in the client's order, and the colour each one is shown in. */
const TONES = {
  "Awaiting IRN": "neutral",
  "IRN Pending": "warn",
  "Awaiting payment": "info",
  "Payment Due": "warn",
  "Partly paid (UTR Received)": "warn",
  "Partly paid (UTR Awaited)": "warn",
  "Paid, not in bank": "warn",
  "Fully paid (UTR Awaited)": "good",
  "Fully paid (UTR Received)": "good",
  "Not a Flipkart invoice": "neutral",
};

export const STATUSES = Object.keys(TONES);

/** Any other IRN status Flipkart reports is a wait, shown like a payment wait. */
export const statusTone = (status) => TONES[status] ?? "info";
