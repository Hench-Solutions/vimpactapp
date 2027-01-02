import { expect, test } from "bun:test";

import {
  effectiveKeys,
  isBarred,
  isOn,
  keysToSave,
  pagesOf,
  sameKeys,
  sectionsOf,
  withPage,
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
  page("stock.entry", "Stock", "Stock Entry"),
  page("stock.view", "Stock", "Stock View"),
  page("stock.masters", "Stock", "Stock Masters", true),
];
const sections = sectionsOf(pages, "Admin");
const [, , stock] = sections;
const [add, view] = stock.pages;
const choices = sections.flatMap((group) => group.pages);
const role = (pageKeys, key = "Finance", appType = "office") => ({
  key,
  appType,
  pageKeys,
});

const titles = (groups) =>
  groups.flatMap((group) => group.pages.map((p) => p.title));

test("stock entry and view are separate checkboxes", () => {
  expect(titles([stock])).toEqual([
    "Add, edit and publish stock",
    "View published stock (Admin can also edit)",
    "Stock Masters",
  ]);
  expect(withPage([], add, true)).toEqual(["stock.entry"]);
  expect(withPage(["stock.entry", "stock.view"], view, false)).toEqual([
    "stock.entry",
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
      expect(withPage(start, choice, on)).toEqual(start);
      let keys = withPage(start, choice, !on);
      keys = withPage(keys, choice, on);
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

test("the preview follows sidebar order", () => {
  expect(
    pagesOf(["stock.view", "stock.entry", "dashboard"], pages).map(
      (p) => p.title,
    ),
  ).toEqual(["Dashboard", "Stock Entry", "Stock View"]);
});
