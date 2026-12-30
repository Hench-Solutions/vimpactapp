import { expect, test } from "bun:test";

import {
  effectiveKeys,
  isBarred,
  isOn,
  keysToSave,
  pagesOf,
  sameKeys,
  sectionsOf,
  stockLevel,
  withPage,
  withStockLevel,
} from "../src/pages/users/roleKeys.js";

const page = (key, section = "Stock", title = key, adminOnly = false) => ({
  key,
  section,
  title,
  adminOnly,
});
const pages = [
  page("dashboard", "Dashboard", "Dashboard"),
  page("users.list", "User Management", "Users", true),
  page("stock.entry", "Stock", "Stock Entries: Add"),
  page("stock.view", "Stock", "Stock Entries: View"),
  page("stock.masters", "Stock", "Stock Masters", true),
];
const sections = sectionsOf(pages, "Admin");
const [, , stock] = sections;
const [view, add] = stock.pages;
const choices = sections.flatMap((group) => group.pages);
const role = (pageKeys, key = "Finance", appType = "office") => ({
  key,
  appType,
  pageKeys,
});

const titles = (groups) =>
  groups.flatMap((group) => group.pages.map((p) => p.title));

test("stock has a view and an add checkbox, viewing first", () => {
  expect(titles([stock])).toEqual([
    "View stock entries",
    "Add stock entries",
    "Stock Masters",
  ]);
});

test("a page named like its section gets its own wording", () => {
  expect(choices[0].title).toBe("View dashboard");
});

test("Admin-only pages are offered to Admin alone", () => {
  expect(titles(sections)).toContain("Users");
  expect(titles(sectionsOf(pages, "SuperAdmin"))).toContain("Users");
  for (const key of ["Finance", null]) {
    const groups = sectionsOf(pages, key);
    expect(groups.map((g) => g.section)).toEqual(["Dashboard", "Stock"]);
    expect(titles(groups)).not.toContain("Stock Masters");
  }
});

test("adding stock includes viewing it", () => {
  const both = withPage([], add, true);
  expect(both).toEqual(["stock.entry", "stock.view"]);
  expect(isOn(view, both) && isOn(add, both)).toBe(true);
  expect(withPage(both, add, false)).toEqual(["stock.view"]);
  expect(withPage(both, view, false)).toEqual([]);
  expect(withPage([], view, true)).toEqual(["stock.view"]);
  expect(isOn(add, ["stock.view"])).toBe(false);
});

test("with one stock key on offer it is a plain checkbox", () => {
  const [only] = sectionsOf([page("stock.view")], "Finance")[0].pages;
  expect(only.title).toBe("View stock entries");
  expect(isOn(only, ["stock.entry"])).toBe(false);
  expect(withPage(["stock.entry"], only, true)).toEqual([
    "stock.entry",
    "stock.view",
  ]);
});

test("each level maps onto the stock keys", () => {
  expect(stockLevel(["stock.entry"])).toBe("add");
  expect(stockLevel(["stock.view", "stock.entry"])).toBe("add");
  expect(stockLevel(["stock.view"])).toBe("view");
  expect(stockLevel(["dashboard"])).toBe("none");
  expect(withStockLevel(["dashboard"], "view")).toEqual([
    "dashboard",
    "stock.view",
  ]);
  expect(withStockLevel(["stock.view"], "add")).toEqual([
    "stock.entry",
    "stock.view",
  ]);
  expect(withStockLevel(["dashboard", "stock.entry"], "none")).toEqual([
    "dashboard",
  ]);
});

test("saved stock keys survive until another level is chosen", () => {
  const saved = ["stock.entry"];
  expect(isOn(view, saved) && isOn(add, saved)).toBe(true);
  expect(withPage(saved, add, true, saved)).toEqual(saved);
  const off = withPage(saved, view, false, saved);
  expect(off).toEqual([]);
  expect(withPage(off, add, true, saved)).toEqual(saved);
  const less = withPage(saved, add, false, saved);
  expect(less).toEqual(["stock.view"]);
  expect(withPage(less, add, true, saved)).toEqual(saved);
});

test("other checkboxes add and remove their own key", () => {
  const [first] = choices;
  const on = withPage(["other"], first, true);
  expect(on).toEqual(["other", "dashboard"]);
  expect(withPage(on, first, false)).toEqual(["other"]);
  expect(sameKeys(["a", "b"], ["b", "a"])).toBe(true);
  expect(sameKeys(["a"], ["a", "b"])).toBe(false);
});

test("saving without edits sends back exactly the stored keys", () => {
  for (const stockKeys of [
    [],
    ["stock.view"],
    ["stock.entry"],
    ["stock.view", "stock.entry"],
  ]) {
    const stored = ["dashboard", ...stockKeys];
    const start = effectiveKeys(role(stored), pages);
    expect(keysToSave(role(start), pages)).toEqual(stored);
    // Touching any checkbox and putting it back changes nothing.
    for (const choice of sectionsOf(pages, "Finance").flatMap((g) => g.pages)) {
      const on = isOn(choice, start);
      expect(withPage(start, choice, on, stored)).toEqual(stored);
      let keys = withPage(start, choice, !on, stored);
      keys = withPage(keys, choice, on, stored);
      // Ticking view again does not bring adding back by itself.
      if (choice.key === "stock.view" && stockLevel(stored) === "add") {
        expect(keys).toEqual(["dashboard", "stock.view"]);
        keys = withPage(keys, add, true, stored);
      }
      // Unticking add leaves viewing on.
      if (choice.key === "stock.entry" && stockLevel(stored) === "none") {
        expect(keys).toEqual(["dashboard", "stock.view"]);
        keys = withPage(keys, view, false, stored);
      }
      expect(sameKeys(keysToSave(role(keys), pages), stored)).toBe(true);
    }
  }
});

test("the screen shows what the API enforces", () => {
  const all = pages.map((p) => p.key);
  expect(effectiveKeys(role([], "SuperAdmin"), pages)).toEqual(all);
  expect(effectiveKeys(role(all, "Admin"), pages)).toEqual(all);
  expect(effectiveKeys(role(all, "Guard", "guard"), pages)).toEqual([]);
  expect(isBarred("Finance", pages[1])).toBe(true);
  expect(isBarred(null, pages[1])).toBe(true);
  expect(isBarred("Admin", pages[1])).toBe(false);
  // An Admin-only key stored for another role gives no access.
  expect(effectiveKeys(role(["users.list", "dashboard"]), pages)).toEqual([
    "dashboard",
  ]);
});

test("keys of pages not listed are left for the API to keep", () => {
  const r = role(["gatepass.review", "dashboard"]);
  expect(effectiveKeys(r, pages)).toEqual(r.pageKeys);
  expect(keysToSave(r, pages)).toEqual(["dashboard"]);
});

test("the preview follows sidebar order with one Stock Entries page", () => {
  expect(
    pagesOf(["stock.view", "stock.entry", "dashboard"], pages).map(
      (p) => p.title,
    ),
  ).toEqual(["Dashboard", "Stock Entries"]);
});
