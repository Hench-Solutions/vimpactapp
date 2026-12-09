import { expect, test } from "bun:test";
import * as XLSX from "xlsx";

import {
  LABEL_HEADERS,
  labelRowsFromUpload,
  readLabelExcel,
} from "../src/lib/labelExcel";

const grid = [
  LABEL_HEADERS,
  [
    "01-10-2026",
    "PO1",
    "D1",
    "T",
    "INV/1",
    "PARTY",
    "S1",
    "Soap  bar",
    2,
    10,
    "Pcs",
  ],
  ["", "", "", "", "", "", "", "No sku", "", 4, "Pcs"],
  ["02-10-2026", "", "", "", "SR-1", "PARTY", "S1", "Back", 1, -1, "Pcs"],
  ["", "", "", "", "", "", "", "Total", 3, 13],
];
const line = (ExcelRow, over) => ({
  ExcelRow,
  InvoiceDate: "2026-10-01",
  BillNo: "INV/1",
  Particulars: "PARTY",
  PoNumber: "PO1",
  DocketNo: "D1",
  Transporter: "T",
  Unit: "Pcs",
  ...over,
});

test("a saved upload gives the same label rows as its file", async () => {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(grid), "S");
  const file = new File(
    [XLSX.write(book, { type: "array", bookType: "xlsx" })],
    "a.xlsx",
  );
  const fromFile = await readLabelExcel(file);
  const fromUpload = labelRowsFromUpload([
    line(2, {
      SkuCode: "S1",
      ItemDetails: "Soap  bar",
      Boxes: 2,
      Quantity: 10,
    }),
    line(3, { SkuCode: null, ItemDetails: "No sku", Boxes: null, Quantity: 4 }),
    line(4, { BillNo: "SR-1", ItemDetails: "Back", Boxes: 1, Quantity: -1 }),
  ]);
  expect(fromUpload).toEqual(fromFile);
});
