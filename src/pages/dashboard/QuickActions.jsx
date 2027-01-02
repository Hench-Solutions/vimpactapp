import { Link } from "react-router-dom";

import {
  BoxIcon,
  ChartIcon,
  TagIcon,
  TicketIcon,
  UploadIcon,
} from "../../components/Icons";

/** The pages used every day, in the order shown. */
const ACTIONS = [
  { keys: ["data.uploads"], Icon: UploadIcon },
  { keys: ["stock.entry"], Icon: BoxIcon },
  { keys: ["stock.view"], Icon: BoxIcon },
  { keys: ["dispatch.labels"], Icon: TagIcon },
  { keys: ["gatepass.missed"], Icon: TicketIcon },
  { keys: ["reports.mis"], Icon: ChartIcon },
];

/** Shortcuts to the everyday pages this role can open. */
export default function QuickActions({ pages }) {
  const actions = ACTIONS.map(({ keys, Icon }) => ({
    Icon,
    page: pages.find((page) => keys.includes(page.key)),
  })).filter(({ page }) => page);
  if (actions.length === 0) return null;

  return (
    <section aria-labelledby="quick-actions">
      <h3 id="quick-actions" className="dash-section-title">
        Quick actions
      </h3>
      <ul className="page-tiles">
        {actions.map(({ Icon, page }) => (
          <li key={page.key}>
            <Link to={page.path} className="page-tile">
              <span className="page-tile-mark" aria-hidden="true">
                <Icon size={18} />
              </span>
              {page.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
