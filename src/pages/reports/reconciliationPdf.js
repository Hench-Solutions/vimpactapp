import { SUMMARY_COLUMNS, summaryLines } from "./reconciliationExcel";
import { downloadPdf } from "./reportFile";

/** The same two tables as the Excel file: the summary, then the invoices. */
export function reconciliationPdf(report, rows, party, note) {
  const { lines, total } = summaryLines(report.counts);
  return downloadPdf(`Reconciliation ${report.asOf ?? ""}`.trim(), [
    {
      title: `${party || "All Party"} Reconciliation - Outstanding Summary`,
      note,
      columns: [
        { heading: "Status", value: (line) => line.status },
        ...SUMMARY_COLUMNS.map(([name, heading]) => ({
          heading,
          kind: name === "count" ? undefined : "money",
          value: (line) => line[name],
        })),
      ],
      rows: [...lines, { status: "Grand Total", ...total }],
    },
    {
      title: "Invoice Reconciliation",
      note,
      columns: report.columns.map(({ name, heading, kind }) => ({
        heading,
        kind: kind === "date" || kind === "money" ? kind : undefined,
        width: name === "Checks" ? 200 : undefined,
        value: (row) => row[name],
      })),
      rows,
      repeat: 3,
    },
  ]);
}
