import { isDirectLink, menuFrom, pageLabel } from "../../lib/access";

/** A section's name with its checkboxes below. */
export function Section({ group, has, locked, onToggle }) {
  return (
    <fieldset className="roles-section">
      <legend>{group.section}</legend>
      {group.pages.map((page) => (
        <label key={page.key} className="roles-page-row">
          <input
            type="checkbox"
            checked={has(page)}
            disabled={locked}
            onChange={(e) => onToggle(page, e.target.checked)}
          />
          <span>{page.title}</span>
          {page.comingSoon && <small>Coming soon</small>}
        </label>
      ))}
    </fieldset>
  );
}

/** The sidebar this role gets; its first page opens after sign-in. */
export function SidebarPreview({ pages, empty }) {
  return (
    <aside className="roles-preview" aria-label="Sidebar preview">
      <h2 className="roles-heading">Sidebar preview</h2>
      {pages.length === 0 && <p className="roles-preview-empty">{empty}</p>}
      {menuFrom(pages).map((group, i) => {
        const direct = isDirectLink(group);
        return (
          <div key={group.section} className="roles-preview-group">
            <strong className={direct && i === 0 ? "home" : ""}>
              {group.section}
            </strong>
            {!direct &&
              group.pages.map((page, j) => (
                <span key={page.key} className={i + j === 0 ? "home" : ""}>
                  {page.title}
                </span>
              ))}
          </div>
        );
      })}
      {pages.length > 0 && (
        <p className="roles-preview-foot">
          Opens on <b>{pageLabel(pages[0])}</b> after sign-in
        </p>
      )}
    </aside>
  );
}
