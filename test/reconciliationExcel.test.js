import { expect, test } from "bun:test";
import * as XLSX from "xlsx";

import {
  splitSummary,
  summarySheet,
} from "../src/pages/reports/reconciliationExcel.js";

const counts = [
  { status: "Awaiting IRN", count: 2, amount: 100.1 },
  { status: "Partly paid", count: 1, amount: 200.2 },
  { status: "Fully paid", count: 4, amount: 50 },
];

test("the summary totals what is still open and lists Fully paid apart", () => {
  expect(splitSummary(counts).total).toEqual({ count: 3, amount: 300.3 });
  expect(
    XLSX.utils.sheet_to_json(summarySheet(XLSX, counts), {
      header: 1,
      blankrows: false,
    }),
  ).toEqual([
    ["Status", "No. of Invoice(s)", "Invoice Amount"],
    ["Awaiting IRN", 2, 100.1],
    ["Partly paid", 1, 200.2],
    ["Grand Total", 3, 300.3],
    ["Fully paid (not in the total)", 4, 50],
  ]);
});
