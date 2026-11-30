import { useState } from "react";

import { NavLink, useLocation, useNavigate } from "react-router-dom";

import { isDirectLink, menuFrom, useAccess } from "../../lib/access";
import { clearSession } from "../../lib/session";
import { LogoutIcon } from "../Icons";

function pathMatches(pathname, target) {
  if (!target) return false;
  if (pathname === target) return true;
  // Prefix match only on path segment boundary (/users ≠ /usersX).
  return pathname.startsWith(`${target}/`);
}

export default function Sidebar({ collapsed, mobileOpen, onNavigate }) {
  const [openSection, setOpenSection] = useState(null);
  const location = useLocation();
  const navigate = useNavigate();
  const menu = menuFrom(useAccess().pages);

  // Open the section that holds the current page, including its sub-screens.
  const activeSection = menu.find((group) =>
    group.pages.some((p) => pathMatches(location.pathname, p.path)),
  )?.section;

  const [shownFor, setShownFor] = useState(null);
  const place = `${activeSection}|${location.pathname}`;
  if (shownFor !== place) {
    setShownFor(place);
    if (activeSection) setOpenSection(activeSection);
  }

  function handleLogout() {
    clearSession();
    navigate("/login", { replace: true });
  }

  function handleSectionClick(group) {
    if (isDirectLink(group)) {
      navigate(group.pages[0].path);
      onNavigate?.();
    } else {
      setOpenSection((prev) => (prev === group.section ? null : group.section));
    }
  }

  return (
    <aside
      className={`sidebar ${collapsed ? "collapsed" : ""} ${mobileOpen ? "mobile-open" : ""}`}
      aria-label="Main navigation"
    >
      <div className="sidebar-brand">
        <img
          src="/vimpact-logo.png"
          alt="Vimpact Care"
          className="sidebar-logo"
        />
        {!collapsed && <span className="sidebar-brand-text">Vimpact App</span>}
      </div>

      <nav className="sidebar-nav">
        {menu.map((group) => {
          const isDirect = isDirectLink(group);
          const isOpen = openSection === group.section;
          const hasActive = group.pages.some((p) =>
            pathMatches(location.pathname, p.path),
          );
          const isDirectActive = isDirect && hasActive;
          const hasActiveChild = !isDirect && hasActive;

          return (
            <div className="sidebar-section" key={group.section}>
              <div
                className={`sidebar-title ${isOpen || hasActive ? "open" : ""} ${isDirectActive ? "active" : ""} ${hasActiveChild ? "child-active" : ""}`}
                onClick={() => handleSectionClick(group)}
                role="button"
                tabIndex={0}
                title={collapsed ? group.section : undefined}
                aria-current={isDirectActive ? "page" : undefined}
                aria-expanded={!isDirect ? isOpen : undefined}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleSectionClick(group);
                  }
                }}
              >
                <span className="sidebar-title-label">{group.section}</span>
                {!isDirect && (
                  <i className={`chev ${isOpen ? "rot" : ""}`}>›</i>
                )}
              </div>

              {!isDirect && (
                <div
                  className={`sidebar-body ${isOpen ? "open" : ""}`}
                  hidden={!isOpen}
                  inert={!isOpen ? true : undefined}
                >
                  {group.pages.map((page) => (
                    <NavLink
                      key={page.key}
                      to={page.path}
                      end
                      title={collapsed ? page.title : undefined}
                      className={({ isActive }) =>
                        `sidebar-link ${isActive ? "active" : ""}`
                      }
                      onClick={() => onNavigate?.()}
                      tabIndex={isOpen ? undefined : -1}
                    >
                      <span className="dot" aria-hidden="true" />
                      <span className="sidebar-link-text">{page.title}</span>
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <button type="button" className="sidebar-logout" onClick={handleLogout}>
        <LogoutIcon size={16} />
        {!collapsed && <span className="sidebar-link-text">Log out</span>}
      </button>
    </aside>
  );
}
