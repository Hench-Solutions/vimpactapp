/** The statuses in the client's order, and the colour each one is shown in. */
const TONES = {
  "Awaiting IRN": "neutral",
  "IRN Pending": "warn",
  "Awaiting payment": "info",
  "Payment Due": "warn",
  "Partly paid (UTR Received)": "warn",
  "Partly paid (Refer CREDABLE)": "warn",
  "Paid, not in bank": "warn",
  "Fully paid (UTR Received)": "good",
  "Fully paid (Refer CREDABLE)": "good",
  "Settled by debit note": "good",
  "Fully returned": "neutral",
  "Party not tracked": "neutral",
};

export const STATUSES = Object.keys(TONES);

/** Any other IRN status a party reports is a wait, shown like a payment wait. */
export const statusTone = (status) => TONES[status] ?? "info";
