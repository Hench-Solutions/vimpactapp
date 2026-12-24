import { expect, test } from "bun:test";
import * as XLSX from "xlsx";

import { filledBook } from "../src/pages/uploads/filledExcel.js";

const columns = [
  { name: "VoucherDate", heading: "Date" },
  { name: "BillNo", heading: "Vch/Bill No" },
  { name: "Account", heading: "Account" },
  { name: "Debit", heading: "Debit(Rs.)" },
  { name: "Narration", heading: "LONG NARRATION" },
  { name: "PaidInBank", heading: "Paid Amoiunt in Bank" },
  { name: "UtrNo", heading: "UTR NO." },
  { name: "Diff", heading: "Diff" },
];
const sheet = [
  ["VIMPACT CARE"],
  [],
  ["Date", "Vch/Bill No", "Account", "Debit(Rs.)", "LONG NARRATION"],
  ["09-04-2026", "RECP/1", "A & B <ONE>", "0.10", "as typed"],
  [null, null, "TWO", 0.2],
  [null, null, "Total", 0.3],
];
const data = {
  columns,
  rows: [
    { ExcelRow: 4, PaidInBank: 0.1, UtrNo: "U<&>1", Diff: 0 },
    { ExcelRow: 5, PaidInBank: null, UtrNo: null, Diff: null },
  ],
};
const fileOf = (lines, bookType = "xlsx") => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(lines), "Sheet1");
  return XLSX.write(book, { type: "array", bookType });
};
const read = (bytes) => {
  const book = XLSX.read(bytes);
  return XLSX.utils.sheet_to_json(book.Sheets.Sheet1, {
    header: 1,
    blankrows: true,
  });
};

test.each(["xlsx", "xls"])(
  "the %s file is kept as it was, with three columns at the end",
  (bookType) => {
    const out = read(filledBook(XLSX, fileOf(sheet, bookType), data));
    sheet.forEach((line, i) =>
      expect(Array.from({ length: 5 }, (_, c) => out[i]?.[c] ?? null)).toEqual(
        Array.from({ length: 5 }, (_, c) => line[c] ?? null),
      ),
    );
    expect(out[2].slice(5)).toEqual([
      "Paid Amoiunt in Bank",
      "UTR NO.",
      "Diff",
    ]);
    expect(out[3].slice(5)).toEqual([0.1, "U<&>1", 0]);
    expect(out[4].slice(5)).toEqual([]);
    expect(out[5].slice(5)).toEqual([]);
  },
);

test("added cells are styled like the file's own", () => {
  const book = XLSX.utils.book_new();
  const lines = XLSX.utils.aoa_to_sheet(sheet);
  lines.D4 = { t: "n", v: 0.1, z: "#,##0.00" };
  XLSX.utils.book_append_sheet(book, lines, "Sheet1");
  const bytes = XLSX.write(book, { type: "array", cellStyles: true });
  const out = XLSX.read(filledBook(XLSX, bytes, data), { cellNF: true });
  expect(out.Sheets.Sheet1.F4.z).toBe("#,##0.00");
  expect(out.Sheets.Sheet1.H4.z).toBe("#,##0.00");
});

test("a file that has the three columns already gets them filled, not doubled", () => {
  const own = sheet.map((line, i) =>
    i === 2 ? [...line, "Paid Amount in Bank", "UTR NO.", "Diff"] : line,
  );
  const out = read(filledBook(XLSX, fileOf(own), data));
  expect(out[2]).toHaveLength(8);
  expect(out[3].slice(5)).toEqual([0.1, "U<&>1", 0]);
});
