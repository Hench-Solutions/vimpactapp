// How the Roles & Pages editor shows page keys and turns choices back into them.
import { menuFrom, mergeStockPages } from "../../lib/access";

/** Built-in roles: Super Admin always has every page; only Admin may hold Admin-only pages. */
export const SUPER_ADMIN_ROLE = "SuperAdmin";
export const ADMIN_ROLE = "Admin";

const ENTRY = "stock.entry";
const VIEW = "stock.view";
const STOCK_KEYS = [ENTRY, VIEW];
/** Checkbox wording where the page's own title would not read well. */
const TITLES = {
  dashboard: "View dashboard",
  "data.uploads": "Upload data files",
  [VIEW]: "View stock entries",
  [ENTRY]: "Add stock entries",
};

/** What these keys allow on Stock Entries; stock.entry alone allows both. */
export function stockLevel(keys) {
  if (keys.includes(ENTRY)) return "add";
  return keys.includes(VIEW) ? "view" : "none";
}

/**
 * The keys for a stock level. The level the role was saved with gives back its
 * own keys, so a role holding only stock.entry keeps exactly that.
 */
export function withStockLevel(keys, level, saved = []) {
  const others = keys.filter((key) => !STOCK_KEYS.includes(key));
  if (level === stockLevel(saved))
    return [...others, ...saved.filter((key) => STOCK_KEYS.includes(key))];
  const chosen = { none: [], view: [VIEW], add: STOCK_KEYS }[level];
  return [...others, ...chosen];
}

/** Whether this role can never hold the page. */
export const isBarred = (roleKey, page) =>
  !!page.adminOnly && roleKey !== ADMIN_ROLE && roleKey !== SUPER_ADMIN_ROLE;

/**
 * Sections of checkboxes this role can be given. When both stock keys are
 * offered they are linked, with viewing listed first.
 */
export function sectionsOf(pages, roleKey) {
  const offered = pages.filter((page) => !isBarred(roleKey, page));
  const stock = [VIEW, ENTRY].map((key) =>
    offered.find((page) => page.key === key),
  );
  const linked = stock.every(Boolean);
  const named = (page) => ({
    ...page,
    title: TITLES[page.key] ?? page.title,
    linked: linked && STOCK_KEYS.includes(page.key),
  });
  const first = offered.find((page) => STOCK_KEYS.includes(page.key));
  return menuFrom(
    offered.flatMap((page) => {
      if (!linked || !STOCK_KEYS.includes(page.key)) return named(page);
      return page === first ? stock.map(named) : [];
    }),
  );
}

export function isOn(page, keys) {
  if (page.linked && page.key === VIEW) return stockLevel(keys) !== "none";
  return keys.includes(page.key);
}

/** Ticks or unticks one checkbox. Adding stock includes viewing it. */
export function withPage(keys, page, on, saved = []) {
  if (isOn(page, keys) === on) return keys;
  if (page.linked) {
    const level =
      page.key === VIEW ?
        on ? "view"
        : "none"
      : on ? "add"
      : "view";
    return withStockLevel(keys, level, saved);
  }
  return on ? [...keys, page.key] : keys.filter((key) => key !== page.key);
}

/** Whether two lists hold the same keys, in any order. */
export const sameKeys = (a, b) =>
  a.length === b.length && a.every((key) => b.includes(key));

/**
 * The keys that give this role access, by the rules the API enforces. Keys of
 * pages not listed here stay, as the API keeps them.
 */
export function effectiveKeys(role, pages) {
  if (role.key === SUPER_ADMIN_ROLE) return pages.map((page) => page.key);
  if (role.appType !== "office") return [];
  return role.pageKeys.filter(
    (key) =>
      !pages.some((page) => page.key === key && isBarred(role.key, page)),
  );
}

/** The keys to send: only pages listed here; the API keeps the role's others. */
export const keysToSave = (role, pages) =>
  effectiveKeys(role, pages).filter((key) =>
    pages.some((page) => page.key === key),
  );

/** The pages this role opens, in sidebar order. */
export const pagesOf = (keys, pages) =>
  mergeStockPages(pages.filter((page) => keys.includes(page.key)));
