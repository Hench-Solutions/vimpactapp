import { useEffect, useRef, useState } from "react";

import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import {
  AccessContext,
  FORBIDDEN_EVENT,
  mergeStockPages,
  UNREACHABLE_EVENT,
} from "../../lib/access";
import { fetchMe } from "../../lib/api";
import { SCREENS, SUB_SCREENS } from "../../lib/screens";
import {
  clearSession,
  isLoggedIn,
  saveAccess,
  savedAccess,
} from "../../lib/session";
import { invalidate } from "../../lib/useResource";
import ComingSoon from "../../pages/ComingSoon";
import { PageSkeleton } from "../LoadingState";
import ResetPage from "./ResetPage";
import Sidebar from "./Sidebar";
import TopNav from "./TopNav";

const MOBILE_BP = 860;
const MOBILE_MQ = `(max-width: ${MOBILE_BP}px)`;

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ?
      window.matchMedia(MOBILE_MQ).matches
    : false,
  );

  useEffect(() => {
    const mql = window.matchMedia(MOBILE_MQ);
    const sync = () => setIsMobile(mql.matches);
    sync();
    mql.addEventListener("change", sync);
    window.addEventListener("resize", sync);
    return () => {
      mql.removeEventListener("change", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);

  return isMobile;
}

const RETRY_MS = 10_000;

/**
 * What the user may use. The copy saved at login is shown at once; the server is
 * asked in the background on start and whenever it refuses a call. This only
 * decides what to draw — the API checks every request itself.
 */
function useLoadedAccess(enabled) {
  const [access, setAccess] = useState(savedAccess);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const failed = useRef(false);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    fetchMe()
      .then((next) => {
        if (cancelled) return;
        saveAccess(next);
        setAccess(next);
        setError("");
        // Back after an outage: load again whatever failed meanwhile.
        if (failed.current) invalidate("");
        failed.current = false;
      })
      .catch((err) => {
        if (cancelled) return;
        failed.current = true;
        setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, attempt]);

  useEffect(() => {
    const reload = () => setAttempt((n) => n + 1);
    // Ask again when the API refuses a call, a request cannot get through, or
    // the network returns.
    const events = [FORBIDDEN_EVENT, UNREACHABLE_EVENT, "online"];
    events.forEach((name) => window.addEventListener(name, reload));
    return () =>
      events.forEach((name) => window.removeEventListener(name, reload));
  }, []);

  // While the check is failing, keep trying so the app recovers by itself.
  useEffect(() => {
    if (!error) return undefined;
    const timer = setTimeout(() => setAttempt((n) => n + 1), RETRY_MS);
    return () => clearTimeout(timer);
  }, [error, attempt]);

  return { access, error, retry: () => setAttempt((n) => n + 1) };
}

function signOut() {
  clearSession();
  window.location.assign("/login");
}

/** The frame of the app while it learns which pages this person has. */
function ShellSkeleton() {
  return (
    <div className="app-wrapper">
      <aside className="sidebar" aria-hidden="true">
        <div className="sidebar-brand">
          <img src="/vimpact-logo.png" alt="" className="sidebar-logo" />
          <span className="sidebar-brand-text">Vimpact App</span>
        </div>
      </aside>
      <div className="main-content">
        <header className="topnav" />
        <main className="page-content">
          <PageSkeleton />
        </main>
      </div>
    </div>
  );
}

export default function Layout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const isMobile = useIsMobile();
  const location = useLocation();

  // The phone menu closes when the page changes or the screen stops being narrow.
  const view = `${isMobile}|${location.pathname}`;
  const [menuView, setMenuView] = useState(view);
  if (menuView !== view) {
    setMenuView(view);
    setMobileOpen(false);
  }

  const loggedIn = isLoggedIn();
  const { access: loaded, error, retry } = useLoadedAccess(loggedIn);
  const access = loaded && { ...loaded, pages: mergeStockPages(loaded.pages) };

  if (!loggedIn) return <Navigate to="/login" replace />;

  if (!access) {
    // Only reached when nothing is saved yet.
    return error ?
        <div className="access-state">
          <p role="alert">{error}</p>
          <button type="button" className="btn btn-primary" onClick={retry}>
            Try again
          </button>
          <button type="button" className="btn btn-secondary" onClick={signOut}>
            Log out
          </button>
        </div>
      : <ShellSkeleton />;
  }

  if (access.pages.length === 0) {
    return (
      <div className="access-state">
        <p>No pages have been assigned to your role. Ask an Admin.</p>
        <button type="button" className="btn btn-primary" onClick={signOut}>
          Log out
        </button>
      </div>
    );
  }

  function handleToggle() {
    if (isMobile) setMobileOpen((o) => !o);
    else setCollapsed((c) => !c);
  }

  return (
    <AccessContext.Provider value={access}>
      <div className={`app-wrapper ${mobileOpen ? "nav-open" : ""}`}>
        {mobileOpen && (
          <button
            type="button"
            className="sidebar-backdrop"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
          />
        )}
        <Sidebar
          collapsed={!isMobile && collapsed}
          mobileOpen={mobileOpen}
          onNavigate={() => setMobileOpen(false)}
        />
        <div
          className={`main-content ${!isMobile && collapsed ? "collapsed" : ""}`}
        >
          <TopNav
            collapsed={!isMobile && collapsed}
            onToggle={handleToggle}
            isMobile={isMobile}
            mobileOpen={mobileOpen}
          />
          <main className="page-content">
            {/* Still signed in: only the server rejecting the login signs out. */}
            {error && (
              <div className="connection-banner" role="alert">
                <p>
                  <strong>Not connected.</strong> {error} You are still signed
                  in, but what you see may be out of date. Retrying
                  automatically.
                </p>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={retry}
                >
                  Retry now
                </button>
              </div>
            )}
            <Routes>
              {access.pages.flatMap((page) => [
                <Route
                  key={page.key}
                  path={page.path}
                  element={
                    <ResetPage>
                      {SCREENS[page.key] ?? <ComingSoon page={page} />}
                    </ResetPage>
                  }
                />,
                ...(SUB_SCREENS[page.key] ?? []).map((sub) => (
                  <Route
                    key={sub.path}
                    path={sub.path}
                    element={<ResetPage>{sub.element}</ResetPage>}
                  />
                )),
              ])}
              {/* Anything else, including pages this role lost, goes home. */}
              <Route
                path="*"
                element={<Navigate to={access.homePath} replace />}
              />
            </Routes>
          </main>
        </div>
      </div>
    </AccessContext.Provider>
  );
}
