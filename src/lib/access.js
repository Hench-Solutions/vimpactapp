import { createContext, useContext } from "react";

/** The signed-in user's role and pages, as sent by GET /Me. */
export const AccessContext = createContext(null);
export const useAccess = () => useContext(AccessContext);

/** Fired when the API refuses a call, so the app can reload what the user may use. */
export const FORBIDDEN_EVENT = "vimpactapp:forbidden";

/** Fired when a request cannot reach the server at all. */
export const UNREACHABLE_EVENT = "vimpactapp:unreachable";

/** Group pages into sidebar sections, keeping the order the API sent. */
export function menuFrom(pages) {
  const sections = [];
  for (const page of pages) {
    let section = sections.find((s) => s.section === page.section);
    if (!section)
      sections.push((section = { section: page.section, pages: [] }));
    section.pages.push(page);
  }
  return sections;
}

/** A section holding only the page it is named after is a single link. */
export const isDirectLink = ({ section, pages }) =>
  pages.length === 1 && pages[0].title === section;

/** "Gate Pass · All Entries", or just the title when it repeats the section. */
export const pageLabel = (page) =>
  page.title === page.section ? page.title : `${page.section} · ${page.title}`;

const isStockPage = (page) =>
  page.key === "stock.entry" || page.key === "stock.view";

/**
 * stock.entry and stock.view open one page. It keeps the stock.entry key when
 * the user has it, which is what allows adding stock.
 */
export function mergeStockPages(pages) {
  const kept =
    pages.find((page) => page.key === "stock.entry") ?? pages.find(isStockPage);
  if (!kept) return pages;
  const first = pages.find(isStockPage);
  return pages.flatMap((page) =>
    page === first ?
      {
        ...kept,
        title: "Stock Entries",
        path: "/stock",
        description:
          kept.key === "stock.entry" ?
            "Add and look up stock entries"
          : "Look up stock entries",
      }
    : isStockPage(page) ? []
    : page,
  );
}
