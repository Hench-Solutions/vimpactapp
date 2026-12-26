import { describe, expect, test } from "bun:test";

import { findReceipts, SHOWS } from "../src/pages/reports/receiptGaps.js";

const booked = {
  invoiceDate: "2026-10-10",
  receiptNo: "RECP/1/26-27",
  invoiceNo: "VIJ/7/2026-27",
  gap: null,
  diff: -0.4,
};
const missing = {
  invoiceDate: "2026-10-12",
  receiptNo: null,
  invoiceNo: "VIJ/8/2026-27",
  gap: "missing",
  diff: -500,
};
const unnamed = {
  ...booked,
  invoiceDate: null,
  receiptDate: "2026-10-12",
  invoiceNo: null,
  diff: 0,
};
const all = [booked, missing, unnamed];
const find = (over) =>
  findReceipts(all, { search: "", from: "", to: "", ...over });

describe("receipt report filters", () => {
  test("text is looked for in the receipt and the invoice number", () => {
    expect(find()).toEqual(all);
    expect(find({ search: " recp/1 " })).toEqual([booked, unnamed]);
    expect(find({ search: "vij/8" })).toEqual([missing]);
  });

  test("both dates are included; with no invoice date the receipt date counts", () => {
    expect(find({ from: "2026-10-12" })).toEqual([missing, unnamed]);
    expect(find({ to: "2026-10-10" })).toEqual([booked]);
    expect(find({ from: "2026-10-10", to: "2026-10-12" })).toEqual([
      booked,
      missing,
      unnamed,
    ]);
  });

  test("a missing invoice is its own gap, not a difference", () => {
    const shown = (key) => all.filter(SHOWS.find((s) => s.key === key).fits);
    expect(shown("missing")).toEqual([missing]);
    expect(shown("diff")).toEqual([booked]);
  });
});
