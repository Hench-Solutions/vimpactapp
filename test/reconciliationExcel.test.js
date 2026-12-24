import { expect, test } from "bun:test";
import * as XLSX from "xlsx";

import {
  SUMMARY_COLUMNS,
  summaryLines,
  summarySheet,
} from "../src/pages/reports/reconciliationExcel.js";

const line = (status, count, value) => ({
  status,
  ...Object.fromEntries(SUMMARY_COLUMNS.map(([name]) => [name, value])),
  count,
});
const counts = [
  line("Awaiting IRN", 2, 100.1),
  line("Fully paid (UTR Received)", 4, 200.2),
];

test("the summary has the client's lines, and a Grand Total of them all", () => {
  const { lines, total } = summaryLines(counts);
  expect(lines.map((l) => [l.status, l.count])).toEqual([
    ["Awaiting IRN", 2],
    ["IRN Pending", 0],
    ["Awaiting payment", 0],
    ["Partly paid (UTR Received)", 0],
    ["Partly paid (UTR Awaited)", 0],
    ["Fully paid (UTR Awaited)", 0],
    ["Fully paid (UTR Received)", 4],
  ]);
  expect([total.count, total.NetPayable]).toEqual([6, 300.3]);
});

test("other statuses are listed only when an invoice has them", () => {
  const { lines } = summaryLines([
    ...counts,
    line("Not a Flipkart invoice", 1, 10),
    line("IRN Rejected", 1, 10),
  ]);
  expect(lines.at(-2).status).toBe("Not a Flipkart invoice");
  expect(lines.at(-1).status).toBe("IRN Rejected");
});

test("the Excel summary is laid out like the client's sheet", () => {
  const grid = XLSX.utils.sheet_to_json(
    summarySheet(XLSX, counts, "Flipkart: Reconciliation Summary"),
    { header: 1 },
  );
  expect(grid[0][0]).toBe("Flipkart: Reconciliation Summary");
  expect(grid[1][4]).toBe("E = C − D");
  expect(grid[2]).toHaveLength(14);
  expect(grid.at(-1).slice(0, 3)).toEqual(["Grand Total", 6, 300.3]);
});
