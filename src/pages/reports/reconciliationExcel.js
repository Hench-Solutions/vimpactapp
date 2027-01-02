import { STATUSES } from "./reconciliationStatus.js";

// The reconciliation as the client lays it out: group titles, headings, rows.
const SHEET = "Invoice Reconciliation";
const WIDE = new Set(["Party", "Utrs", "BankRefs", "Checks"]);

/** "YYYY-MM-DD" as an Excel date number, so no time zone can move it. */
export const serial = (day) =>
  Date.parse(`${day}T00:00:00Z`) / 86_400_000 + 25569;

function reconciliationSheet(XLSX, { columns, groups, rows }) {
  const titles = columns.map(
    (c) => groups.find(([, first]) => first === c.name)?.[0] ?? "",
  );
  const sheet = XLSX.utils.aoa_to_sheet([
    titles,
    columns.map((c) => c.heading),
    ...rows.map((row) =>
      columns.map(({ name, kind }) => {
        const value = row[name];
        if (value === null || value === "") return null;
        if (kind === "date")
          return { t: "n", v: serial(value), z: "dd-mm-yyyy" };
        return kind === "money" ? { t: "n", v: value, z: "#,##0.00" } : value;
      }),
    ),
  ]);
  sheet["!cols"] = columns.map((c) => ({ wch: WIDE.has(c.name) ? 40 : 18 }));
  return sheet;
}

/** The client's summary columns after Status: [field, heading, letter or sum];
 * the letters belong to the Excel file only. */
export const SUMMARY_COLUMNS = [
  ["count", "No. of Invoices", "B"],
  ["AmountWithGst", "Invoice Amount (BUSY incl. GST)", "C"],
  ["ReturnWithGst", "Sales Return (incl. GST)", "D"],
  ["NetInvoice", "Net Invoice (after Sales Return)", "E = C − D"],
  ["HairCut", "Hair Cut", "F"],
  ["Charges", "Bank Charges", "G"],
  ["Tds", "TDS", "H"],
  ["SetOff", "Set-off (Debit Notes)", "I"],
  ["NetPayable", "Net Payable", "J = E − (F + G + H + I)"],
  ["Paid", "Paid (received in bank)", "K"],
  ["Outstanding", "Outstanding Balance", "L = J − K"],
  ["ToReceive", "Total to Receive", "M = F + L"],
  ["PaidNoUtr", "of which paid without UTR", "N"],
];

/** Statuses the client's own summary does not have: a line only when in use. */
const EXTRA = new Set([
  "Payment Due",
  "Paid, not in bank",
  "Settled by debit note",
  "Fully returned",
  "Party not tracked",
]);

/** The summary's columns; the operational report has only these two sums. */
export const summaryColumns = (limited) =>
  limited ?
    SUMMARY_COLUMNS.filter(([name]) =>
      ["count", "AmountWithGst", "Outstanding"].includes(name),
    )
  : SUMMARY_COLUMNS;

/**
 * A line for each status, and the Grand Total of them all (added in paise).
 * limited: the lines are the ones sent.
 */
export function summaryLines(counts, limited) {
  const columns = summaryColumns(limited);
  const empty = Object.fromEntries(columns.map(([name]) => [name, 0]));
  const lines =
    limited ? counts : (
      [
        ...STATUSES.map(
          (status) =>
            counts.find((c) => c.status === status) ??
            (EXTRA.has(status) ? null : { status, ...empty }),
        ).filter(Boolean),
        ...counts.filter((c) => !STATUSES.includes(c.status)),
      ]
    );
  const total = Object.fromEntries(
    columns.map(([name]) => [
      name,
      lines.reduce((sum, c) => sum + Math.round(c[name] * 100), 0) / 100,
    ]),
  );
  return { lines, total };
}

export function summarySheet(XLSX, counts, title, limited) {
  const { lines, total } = summaryLines(counts, limited);
  const columns = summaryColumns(limited);
  const line = (name, c) => [
    name,
    ...columns.map(([field]) =>
      field === "count" ? c.count : { t: "n", v: c[field], z: "#,##0.00" },
    ),
  ];
  const sheet = XLSX.utils.aoa_to_sheet([
    [title],
    // The letters explain the full sums only.
    ...(limited ? [] : [["A", ...columns.map(([, , letter]) => letter)]]),
    ["Status", ...columns.map(([, heading]) => heading)],
    ...lines.map((c) => line(c.status, c)),
    line("Grand Total", total),
  ]);
  sheet["!cols"] = [{ wch: 28 }, ...columns.map(() => ({ wch: 18 }))];
  return sheet;
}

export const fileName = (report) =>
  `${report.limited ? "Pending Invoices" : "Reconciliation"} ${report.asOf ?? ""}`.trim();

/** party: the one chosen for the report, or "" for all. */
export async function downloadReconciliation(report, rows, party) {
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  const name = party || "All Party";
  const upTo =
    report.bankUpTo ?
      ` (bank statement up to ${report.bankUpTo.split("-").reverse().join("-")})`
    : "";
  XLSX.utils.book_append_sheet(
    book,
    summarySheet(
      XLSX,
      report.counts,
      `${name} ${report.limited ? "Pending Invoices" : "Reconciliation"} – Outstanding Summary${upTo}`,
      report.limited,
    ),
    "Summary",
  );
  XLSX.utils.book_append_sheet(
    book,
    reconciliationSheet(XLSX, { ...report, rows }),
    SHEET,
  );
  XLSX.writeFile(book, `${fileName(report)}.xlsx`);
}
