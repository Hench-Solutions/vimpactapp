import { STATUSES } from "./reconciliationStatus.js";

// The reconciliation as the client lays it out: group titles, headings, rows.
const SHEET = "Invoice Reconciliation";
const WIDE = new Set(["Party", "Utrs", "Checks"]);

/** "YYYY-MM-DD" as an Excel date number, so no time zone can move it. */
const serial = (day) => Date.parse(`${day}T00:00:00Z`) / 86_400_000 + 25569;

export function reconciliationSheet(XLSX, { columns, groups, rows }) {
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

/**
 * As the client lays the summary out: the statuses still open with their Grand
 * Total (added in paise, so no rounding creeps in), and Fully paid apart.
 */
export function splitSummary(counts) {
  // Every usual status gets a line, with 0 when no invoice has it.
  const usual = STATUSES.map(
    (status) =>
      counts.find((c) => c.status === status) ?? {
        status,
        count: 0,
        amount: 0,
      },
  );
  const others = counts.filter((c) => !STATUSES.includes(c.status));
  const open = [...usual, ...others].filter((c) => c.status !== "Fully paid");
  return {
    open,
    paid: counts.find((c) => c.status === "Fully paid"),
    total: {
      count: open.reduce((sum, c) => sum + c.count, 0),
      amount:
        open.reduce((sum, c) => sum + Math.round(c.amount * 100), 0) / 100,
    },
  };
}

export function summarySheet(XLSX, counts) {
  const money = (value) => ({ t: "n", v: value, z: "#,##0.00" });
  const { open, paid, total } = splitSummary(counts);
  const line = (name, c) => [name, c.count, money(c.amount)];
  const sheet = XLSX.utils.aoa_to_sheet([
    ["Status", "No. of Invoice(s)", "Invoice Amount"],
    ...open.map((c) => line(c.status, c)),
    line("Grand Total", total),
    ...(paid ? [[], line("Fully paid (not in the total)", paid)] : []),
  ]);
  sheet["!cols"] = [{ wch: 32 }, { wch: 18 }, { wch: 18 }];
  return sheet;
}

export async function downloadReconciliation(report, rows) {
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    book,
    reconciliationSheet(XLSX, { ...report, rows }),
    SHEET,
  );
  XLSX.utils.book_append_sheet(
    book,
    summarySheet(XLSX, report.counts),
    "Summary",
  );
  XLSX.writeFile(book, `Reconciliation ${report.asOf ?? ""}.xlsx`.trim());
}
