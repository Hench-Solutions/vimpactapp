import { expect, test } from "bun:test";

import { periodRange } from "../src/pages/dashboard/period.js";

test("each period is a pair of days, and all time has none", () => {
  const of = (key, today, chosen) => periodRange(key, today, chosen);
  expect(of("all", "2026-12-27")).toEqual({ from: "", to: "" });
  expect(of("month", "2026-12-27")).toEqual({
    from: "2026-12-01",
    to: "2026-12-27",
  });
  expect(of("last", "2027-01-15")).toEqual({
    from: "2026-12-01",
    to: "2026-12-31",
  });
  expect(of("last", "2028-03-31")).toEqual({
    from: "2028-02-01",
    to: "2028-02-29",
  });
  expect(of("year", "2027-03-31")).toEqual({
    from: "2026-04-01",
    to: "2027-03-31",
  });
  expect(of("custom", "2026-12-27", { from: "2026-05-02", to: "" })).toEqual({
    from: "2026-05-02",
    to: "",
  });
});

test("a link from the dashboard stays inside the chosen days", async () => {
  const { within } = await import("../src/pages/dashboard/period.js");
  const range = { from: "2026-09-15", to: "2026-10-10" };
  expect(within(range, { from: "2026-09-01", to: "2026-09-30" })).toEqual({
    from: "2026-09-15",
    to: "2026-09-30",
  });
  expect(within(range, {})).toEqual(range);
  // All time adds nothing and takes nothing away.
  expect(within({ from: "", to: "" }, { status: "x" })).toEqual({
    status: "x",
  });
});
