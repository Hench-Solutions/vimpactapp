import { useEffect, useRef, useState } from "react";

import { matchPath, useLocation, useNavigate } from "react-router-dom";

import { pageLabel, useAccess } from "../../lib/access";
import { SUB_SCREENS } from "../../lib/screens";
import { clearSession, getSession } from "../../lib/session";
import DesignToggle from "../DesignToggle";
import { ChevronDownIcon, MenuIcon } from "../Icons";

/** The current page's title, plus the sub-screen's when on one. */
function breadcrumbFor(pathname, pages) {
  for (const page of pages) {
    if (page.path === pathname) return pageLabel(page);
    const sub = (SUB_SCREENS[page.key] ?? []).find((s) =>
      matchPath(s.path, pathname),
    );
    if (sub) return `${pageLabel(page)} · ${sub.title}`;
  }
  return "Vimpact App";
}

function displayName(session) {
  return session?.name || session?.username || "";
}

export default function TopNav({ collapsed, onToggle, isMobile, mobileOpen }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const access = useAccess();
  const crumb = breadcrumbFor(location.pathname, access.pages);
  const name = access.name || displayName(getSession());
  const initial = (name || "U").charAt(0).toUpperCase();

  useEffect(() => {
    function onClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  function handleLogout() {
    clearSession();
    navigate("/login", { replace: true });
  }

  return (
    <header className={`topnav ${collapsed ? "collapsed" : ""}`}>
      <button
        type="button"
        className="topnav-toggle"
        onClick={onToggle}
        aria-label={
          isMobile ?
            mobileOpen ?
              "Close menu"
            : "Open menu"
          : "Toggle sidebar"
        }
        aria-expanded={isMobile ? mobileOpen : !collapsed}
      >
        <MenuIcon size={20} />
      </button>

      <div className="topnav-crumb">
        {!isMobile && <span>Home / </span>}
        <strong>{isMobile ? crumb.split(" · ").pop() : crumb}</strong>
      </div>

      <div className="topnav-right">
        <DesignToggle compact />
        <span className="topnav-sep" aria-hidden="true" />
        <div
          className={`topnav-user ${open ? "open" : ""}`}
          ref={ref}
          onClick={() => setOpen((o) => !o)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setOpen((o) => !o);
            }
          }}
          role="button"
          tabIndex={0}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={name ? `Account menu for ${name}` : "Account menu"}
        >
          <div className="topnav-avatar" aria-hidden="true">
            {initial}
          </div>
          <span className="topnav-name">{name || "User"}</span>
          <span className="topnav-role-chip">{access.roleName}</span>
          <span className="topnav-caret" aria-hidden="true">
            <ChevronDownIcon size={14} />
          </span>

          {open && (
            <div className="topnav-dropdown" role="menu">
              <button type="button" role="menuitem" onClick={handleLogout}>
                Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
