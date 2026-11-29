import { clearCache } from "./useResource";

const SESSION_KEY = "vimpactapp:session";
const NOTICE_KEY = "vimpactapp:notice";

export function getSession() {
  const raw = localStorage.getItem(SESSION_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function startSession(user) {
  clearCache();
  // Login returns `name`; keep `username` alias for older UI paths.
  const session = {
    ...user,
    username: user.username || user.name,
    loggedInAt: new Date().toISOString(),
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

/** Role and pages saved at login, so a refresh can draw the app straight away. */
export function savedAccess() {
  const session = getSession();
  return Array.isArray(session?.pages) ? session : null;
}

/** Keep the saved copy in step with what the server says now. */
export function saveAccess(access) {
  const session = getSession();
  if (session)
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ ...session, ...access }),
    );
}

export function clearSession() {
  clearCache();
  localStorage.removeItem(SESSION_KEY);
}

/** Needs a token that has not expired. The API is what actually enforces access. */
export function isLoggedIn() {
  const token = getSession()?.token;
  if (!token) return false;
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload)).exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

/** The API rejected the token: drop the session and show why on the login page. */
export function expireSession(
  reason = "Session expired. Please log in again.",
) {
  clearSession();
  sessionStorage.setItem(NOTICE_KEY, reason);
  window.location.assign("/login");
}

export function readNotice() {
  return sessionStorage.getItem(NOTICE_KEY) || "";
}

export function clearNotice() {
  sessionStorage.removeItem(NOTICE_KEY);
}
