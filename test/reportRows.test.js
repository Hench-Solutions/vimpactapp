import { expect, test } from "bun:test";
import * as XLSX from "xlsx";

import {
  excelSheet,
  numbered,
  pdfText,
  period,
} from "../src/pages/reports/reportFile.js";
import { sortRows, yearStart } from "../src/pages/reports/reportRows.js";

test("the financial year starts on 1 April", () => {
  expect(yearStart("2026-12-27")).toBe("2026-04-01");
  expect(yearStart("2027-03-31")).toBe("2026-04-01");
  expect(yearStart("2027-04-01")).toBe("2027-04-01");
});

test("bills sort by number, amounts by size, and blanks stay last", () => {
  const rows = [
    { bill: "VIJ/10", paid: 9 },
    { bill: "VIJ/2", paid: null },
    { bill: "VIJ/1", paid: -100 },
  ];
  const by = (name, down) =>
    sortRows(rows, (r) => r[name], down).map((r) => r.bill);
  expect(by("bill", false)).toEqual(["VIJ/1", "VIJ/2", "VIJ/10"]);
  expect(by("bill", true)).toEqual(["VIJ/10", "VIJ/2", "VIJ/1"]);
  expect(by("paid", false)).toEqual(["VIJ/1", "VIJ/10", "VIJ/2"]);
  expect(by("paid", true)).toEqual(["VIJ/10", "VIJ/1", "VIJ/2"]);
  expect(rows[0].bill).toBe("VIJ/10");
});

test("Excel gets real dates and numbers; several dates stay readable", () => {
  const sheet = excelSheet(XLSX, {
    columns: [
      { heading: "Date", kind: "date", value: (r) => r.dates },
      { heading: "Paid", kind: "money", value: (r) => r.paid },
    ],
    rows: [
      { dates: "2026-04-01", paid: 1.5 },
      { dates: ["2026-04-01", "2026-05-02"], paid: "Not found" },
      { dates: null, paid: 0 },
    ],
  });
  expect(sheet.A1.v).toBe("Date");
  expect([sheet.A2.t, sheet.A2.v, sheet.A2.z]).toEqual([
    "n",
    46113,
    "dd-mm-yyyy",
  ]);
  expect([sheet.B2.t, sheet.B2.v]).toEqual(["n", 1.5]);
  expect(sheet.A3.v).toBe("01-04-2026, 02-05-2026");
  expect(sheet.B3.v).toBe("Not found");
  expect(sheet.A4).toBeUndefined();
  expect(sheet.B4.v).toBe(0);
});

test("a PDF's font has no rupee sign or arrows, so they are spelt out", () => {
  expect(pdfText("₹5 − 3 → “ok” – é")).toBe('Rs 5 - 3 -> "ok" - é');
});

test("a file says which dates it covers, also when one or both are empty", () => {
  expect(period({ from: "2026-04-01", to: "2026-12-27" })).toBe(
    "01-04-2026 to 27-12-2026",
  );
  expect(period({ from: "2026-04-01", to: "" })).toBe("from 01-04-2026");
  expect(period({ from: "", to: "2026-12-27" })).toBe("up to 27-12-2026");
  expect(period({ from: "", to: "" })).toBe("all dates");
});

test('"#" counts the rows in the order given', () => {
  const { columns, rows } = numbered(
    [{ heading: "Bill", value: (row) => row.bill }],
    [{ bill: "B" }, { bill: "A" }],
  );
  expect(columns[0].heading).toBe("#");
  expect(rows.map((row) => [columns[0].value(row), row.bill])).toEqual([
    [1, "B"],
    [2, "A"],
  ]);
});
