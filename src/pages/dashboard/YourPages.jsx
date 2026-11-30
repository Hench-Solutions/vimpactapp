import { Link } from "react-router-dom";

import { ArrowRightIcon } from "../../components/Icons";

/** A tile that opens a page. Everything shown comes from the page's own record. */
function PageTile({ page }) {
  return (
    <li>
      <Link to={page.path} className="page-tile">
        <span className="page-tile-mark" aria-hidden="true">
          {page.title.charAt(0)}
        </span>
        <span className="page-tile-text">
          {page.section !== page.title && (
            <span className="page-tile-section">{page.section}</span>
          )}
          <span className="page-tile-title">{page.title}</span>
          <span className="page-tile-hint">{page.description}</span>
        </span>
        <ArrowRightIcon size={16} />
      </Link>
    </li>
  );
}

/**
 * The pages this role can open. Unfinished ones are listed apart and quietly,
 * so they do not compete with pages that work.
 */
export default function YourPages({ pages }) {
  const ready = pages.filter((page) => !page.comingSoon);
  const soon = pages.filter((page) => page.comingSoon);

  return (
    <section className="dash-pages" aria-labelledby="dash-pages">
      <h3 id="dash-pages" className="dash-section-title">
        Your pages
      </h3>
      {ready.length > 0 && (
        <ul className="page-tiles">
          {ready.map((page) => (
            <PageTile key={page.key} page={page} />
          ))}
        </ul>
      )}
      {soon.length > 0 && (
        <div className="pages-soon">
          <span>Coming soon</span>
          <ul>
            {soon.map((page) => (
              <li key={page.key}>
                <Link to={page.path} title={page.description}>
                  {page.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
