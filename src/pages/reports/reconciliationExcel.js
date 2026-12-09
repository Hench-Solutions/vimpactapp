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

export async function downloadReconciliation(report, rows) {
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    book,
    reconciliationSheet(XLSX, { ...report, rows }),
    SHEET,
  );
  XLSX.writeFile(book, `Reconciliation ${report.asOf ?? ""}.xlsx`.trim());
}
