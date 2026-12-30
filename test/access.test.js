import { expect, test } from "bun:test";

import { mergeStockPages } from "../src/lib/access.js";

const page = (key) => ({ key, section: "Stock", title: key, path: `/${key}` });
const keys = (pages) => mergeStockPages(pages.map(page)).map((p) => p.key);

test("stock entry and view become one page; entry wins", () => {
  expect(keys(["stock.view", "stock.entry", "stock.masters"])).toEqual([
    "stock.entry",
    "stock.masters",
  ]);
  expect(keys(["stock.view"])).toEqual(["stock.view"]);
  expect(keys(["dashboard"])).toEqual(["dashboard"]);
  expect(mergeStockPages([page("stock.view")])[0].path).toBe("/stock");
  expect(mergeStockPages([page("stock.entry")])[0].title).toBe("Stock Entries");
});
