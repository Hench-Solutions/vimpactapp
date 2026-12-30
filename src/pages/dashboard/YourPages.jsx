import { Link } from "react-router-dom";

import {
  ArrowRightIcon,
  ChartIcon,
  ShieldIcon,
  TagIcon,
  TicketIcon,
  UploadIcon,
  UsersIcon,
} from "../../components/Icons";

/** A picture for each page; a page without one shows its first letter. */
const PAGE_ICONS = {
  "gatepass.entries": TicketIcon,
  "gatepass.missed": ChartIcon,
  "users.list": UsersIcon,
  "users.roles": ShieldIcon,
  "dispatch.labels": TagIcon,
  "stock.entry": ChartIcon,
  "stock.view": ChartIcon,
  "stock.masters": TagIcon,
  "data.uploads": UploadIcon,
  "reports.mis": ChartIcon,
  "reports.purchases": ChartIcon,
  "reports.receipts": ChartIcon,
  "reports.operational": ChartIcon,
};

/** A tile that opens a page. Everything shown comes from the page's own record. */
function PageTile({ page }) {
  const PageIcon = PAGE_ICONS[page.key];
  return (
    <li>
      <Link
        to={page.path}
        className={`page-tile ${page.comingSoon ? "soon" : ""}`}
      >
        <span className="page-tile-mark" aria-hidden="true">
          {PageIcon ?
            <PageIcon size={20} />
          : page.title.charAt(0)}
        </span>
        <span className="page-tile-text">
          <span className="page-tile-title">{page.title}</span>
          <span className="page-tile-hint">{page.description}</span>
        </span>
        {page.comingSoon ?
          <span className="page-tile-soon">Soon</span>
        : <ArrowRightIcon size={16} />}
      </Link>
    </li>
  );
}

/** The pages this role can open; unfinished ones come last, dimmed. */
export default function YourPages({ pages }) {
  const ordered = [
    ...pages.filter((page) => !page.comingSoon),
    ...pages.filter((page) => page.comingSoon),
  ];

  return (
    <section className="dash-pages" aria-labelledby="dash-pages">
      <h3 id="dash-pages" className="dash-section-title">
        Your pages
      </h3>
      <ul className="page-tiles">
        {ordered.map((page) => (
          <PageTile key={page.key} page={page} />
        ))}
      </ul>
    </section>
  );
}
