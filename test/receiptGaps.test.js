import { describe, expect, test } from "bun:test";

import { findReceipts, SHOWS } from "../src/pages/reports/receiptGaps.js";

const booked = {
  invoiceDate: "2026-10-10",
  receipts: [{ no: "RECP/1/26-27" }, { no: "RECP/5/26-27" }],
  invoiceNo: "VIJ/7/2026-27",
  gap: null,
  diff: -0.4,
};
const missing = {
  invoiceDate: "2026-10-12",
  receipts: [],
  invoiceNo: "VIJ/8/2026-27",
  gap: "missing",
  diff: -500,
};
const exact = { ...booked, invoiceNo: "VIJ/9/2026-27", diff: 0 };
const all = [booked, missing, exact];
const find = (over) =>
  findReceipts(all, { search: "", from: "", to: "", ...over });

describe("receipt report filters", () => {
  test("text is looked for in the invoice and all its receipts' numbers", () => {
    expect(find()).toEqual(all);
    expect(find({ search: " recp/5 " })).toEqual([booked, exact]);
    expect(find({ search: "vij/8" })).toEqual([missing]);
  });

  test("both dates are included", () => {
    expect(find({ from: "2026-10-12" })).toEqual([missing]);
    expect(find({ to: "2026-10-10" })).toEqual([booked, exact]);
    expect(find({ from: "2026-10-10", to: "2026-10-12" })).toEqual(all);
  });

  test("a missing invoice is its own gap, not a difference", () => {
    const shown = (key) => all.filter(SHOWS.find((s) => s.key === key).fits);
    expect(shown("missing")).toEqual([missing]);
    expect(shown("diff")).toEqual([booked]);
  });
});
