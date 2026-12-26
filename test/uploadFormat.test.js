import { describe, expect, test } from "bun:test";

import {
  cellText,
  fileDate,
  fileProblem,
  isPending,
  pendingKey,
  period,
  uploadSize,
} from "../src/pages/uploads/uploadFormat.js";

describe("values from an uploaded file", () => {
  test("a date is shown as the file has it, in any time zone", () => {
    expect(fileDate("2026-11-25")).toBe("25 Nov 2026");
    expect(fileDate("2026-11-25 23:24:42")).toBe("25 Nov 2026, 23:24");
    expect(fileDate("2026-11-14 00:00:00")).toBe("14 Nov 2026");
    expect(fileDate(null)).toBe("—");
  });

  test("money has two places; blanks are a dash; zero is zero", () => {
    expect(cellText(1234567.5, "money")).toBe("12,34,567.50");
    expect(cellText(0, "qty")).toBe("0");
    expect(cellText(null, "money")).toBe("—");
    expect(cellText("0000123", "text")).toBe("0000123");
  });

  test("a one-day period is shown once", () => {
    expect(period({ periodFrom: "2026-11-25", periodTo: "2026-11-25" })).toBe(
      "25 Nov 2026",
    );
    expect(period({})).toBe("—");
  });

  test("files that cannot be sent are caught first", () => {
    expect(fileProblem({ name: "a.csv", size: 5 })).toMatch(/xlsx/);
    expect(fileProblem({ name: "a.XLS", size: 0 })).toMatch(/empty/);
    expect(fileProblem({ name: "a.xlsx", size: 20 * 1024 * 1024 + 1 })).toMatch(
      /20 MB/,
    );
    expect(fileProblem({ name: "a.xlsx", size: 5 })).toBe("");
    const elevenMb = 11 * 1024 * 1024;
    expect(fileProblem({ name: "a.xls", size: elevenMb })).toMatch(
      /10 MB.*\.xlsx/,
    );
    expect(fileProblem({ name: "a.xlsx", size: elevenMb })).toBe("");
  });

  test("a file's size is its records; lines are added only when there are more", () => {
    const size = (recordCount, recordName, rowCount) =>
      uploadSize({ recordCount, recordName, rowCount });
    expect(size(9, "vouchers", 15)).toEqual({
      records: "9 vouchers",
      lines: "15 lines",
    });
    expect(size(1200, "entries", 1200)).toEqual({
      records: "1,200 entries",
      lines: "",
    });
    expect(size(null, "vouchers", null).records).toBe("—");
  });

  test("only unfinished work keeps the page refreshing", () => {
    expect(
      ["uploading", "processing", "completed", "failed", "unfinished"].filter(
        (status) => isPending({ status }),
      ),
    ).toEqual(["uploading", "processing"]);
  });

  test("the watch key changes only when an unfinished upload does", () => {
    const list = [
      { dumpId: 3, status: "completed" },
      { dumpId: 2, status: "processing" },
    ];
    expect(pendingKey(list)).toBe("2:processing");
    expect(pendingKey([list[0]])).toBe("");
  });
});
