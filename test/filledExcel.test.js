import { expect, test } from "bun:test";
import * as XLSX from "xlsx";

import { filledSheet } from "../src/pages/uploads/filledExcel.js";

test("the filled sheet reads like BUSY's: date and number once, then Total", () => {
  const columns = [
    { name: "VoucherDate", heading: "Date", kind: "date" },
    { name: "BillNo", heading: "Vch/Bill No", kind: "text" },
    { name: "Account", heading: "Account", kind: "text" },
    { name: "Debit", heading: "Debit(Rs.)", kind: "money" },
  ];
  const line = (Account, Debit) => ({
    VoucherDate: "2026-04-09",
    BillNo: "RECP/1",
    Account,
    Debit,
  });
  const sheet = filledSheet(XLSX, {
    columns,
    rows: [line("ONE", 0.1), line("TWO", 0.2)],
  });
  expect(XLSX.utils.sheet_to_json(sheet, { header: 1 })).toEqual([
    ["Date", "Vch/Bill No", "Account", "Debit(Rs.)"],
    [expect.any(Date), "RECP/1", "ONE", 0.1],
    [undefined, undefined, "TWO", 0.2],
    [undefined, undefined, "Total", 0.3],
  ]);
});
