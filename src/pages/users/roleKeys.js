// How the Roles & Pages editor shows page keys and turns choices back into them.
import { menuFrom } from "../../lib/access";

/** Built-in roles: Super Admin always has every page; only Admin may hold Admin-only pages. */
export const SUPER_ADMIN_ROLE = "SuperAdmin";
export const ADMIN_ROLE = "Admin";

/** Checkbox wording where the page's own title would not read well. */
const TITLES = {
  dashboard: "View dashboard",
  "data.uploads": "Upload data files",
  "stock.view": "View published stock (Admin can also edit)",
  "stock.entry": "Add, edit and publish stock",
};

/** Whether this role can never hold the page. */
export const isBarred = (roleKey, page) =>
  !!page.adminOnly && roleKey !== ADMIN_ROLE && roleKey !== SUPER_ADMIN_ROLE;

/** Sections of checkboxes this role can be given. */
export function sectionsOf(pages, roleKey) {
  return menuFrom(
    pages
      .filter((page) => !isBarred(roleKey, page))
      .map((page) => ({ ...page, title: TITLES[page.key] ?? page.title })),
  );
}

export const isOn = (page, keys) => keys.includes(page.key);

/** Ticks or unticks one checkbox. */
export function withPage(keys, page, on) {
  if (isOn(page, keys) === on) return keys;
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
  pages.filter((page) => keys.includes(page.key));
