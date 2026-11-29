import { FORBIDDEN_EVENT, UNREACHABLE_EVENT } from "./access";
import { expireSession, getSession } from "./session";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function unwrap(res) {
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    const message =
      data?.errorObj?.[0]?.errorMessage ||
      "Something went wrong. Please try again.";
    throw new Error(message);
  }
  return data.responseObj;
}

/** fetch with the session token; a rejected token ends the session. */
async function send(path, { headers, anonymous, ...init } = {}) {
  const token = anonymous ? null : getSession()?.token;
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        ...headers,
        ...(token && { Authorization: `Bearer ${token}` }),
      },
    });
  } catch {
    // Not for /v1/Me, which is the check this event asks for.
    if (!anonymous && path !== "/v1/Me") {
      window.dispatchEvent(new Event(UNREACHABLE_EVENT));
    }
    throw new Error(
      "Cannot reach the server. Check your connection and try again.",
    );
  }
  if (res.status === 401 && !anonymous) {
    const data = await res
      .clone()
      .json()
      .catch(() => null);
    expireSession(data?.errorObj?.[0]?.errorMessage);
  }
  // Access may have changed since the app loaded. Not for /v1/Me, which does the reloading.
  if (res.status === 403 && path !== "/v1/Me") {
    window.dispatchEvent(new Event(FORBIDDEN_EVENT));
  }
  return res;
}

async function postJson(path, body, options) {
  const res = await send(path, {
    ...options,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return unwrap(res);
}

/** Minutes this computer is ahead of UTC, so "today" means today here. */
const timeZoneOffset = () => -new Date().getTimezoneOffset();

async function getList(path) {
  const res = await send(path);
  if (res.status === 204) return [];
  return unwrap(res);
}

export async function fetchMe() {
  const res = await send("/v1/Me");
  return unwrap(res);
}

export async function fetchRoles() {
  return getList("/v1/Role/list");
}

export async function fetchPages() {
  return getList("/v1/Role/pages");
}

export async function saveRole(fields) {
  return postJson("/v1/Role", fields);
}

export async function fetchUserList() {
  return getList("/v1/User/list");
}

export async function addUser(fields) {
  return postJson("/v1/User", { Mode: "Add", ...fields });
}

export async function updateUser(userId, fields) {
  return postJson("/v1/User", { Mode: "Update", UserId: userId, ...fields });
}

export async function resetGuardPin(userId) {
  return postJson("/v1/User", { Mode: "ResetPin", UserId: userId });
}

export async function setUserActive(userId, isActive) {
  return postJson("/v1/User", {
    Mode: "SetActive",
    UserId: userId,
    IsActive: isActive,
  });
}

export async function loginUser(username, password) {
  // Anonymous: a wrong password is a normal 401, not an expired session.
  return postJson(
    "/v1/User",
    { Mode: "Login", Username: username, Password: password },
    { anonymous: true },
  );
}

/** Server paths are "/gatepass/{no}/{file}"; absolute URLs pass through. */
export function resolvePhotoUrl(relativePath) {
  if (!relativePath) return null;
  if (/^https?:\/\//i.test(relativePath)) return relativePath;
  const base = API_BASE.replace(/\/+$/, "");
  const pathPart =
    relativePath.startsWith("/") ? relativePath : `/${relativePath}`;
  return `${base}${pathPart}`;
}

/** One page of saved gate passes: { items, total, page, pageSize }. */
export async function fetchGatePassPage(filters) {
  const query = new URLSearchParams(
    Object.entries({ ...filters, tz: timeZoneOffset() }).filter(
      ([, value]) => value !== "" && value != null,
    ),
  );
  return unwrap(await send(`/v1/GatePass/all?${query}`));
}

export async function fetchGatePass(gatePassId) {
  return unwrap(await send(`/v1/GatePass/${gatePassId}`));
}

export async function fetchDashboard() {
  return unwrap(await send(`/v1/Dashboard?tz=${timeZoneOffset()}`));
}

export async function fetchGatePassPhotos(gatePassId) {
  const photos = await getList(`/v1/GatePass/${gatePassId}/photos`);
  return photos.map((p) => ({
    photoId: p.photoId,
    url: resolvePhotoUrl(p.url),
  }));
}

export async function runGatePassOcr(gatePassId) {
  return postJson("/v1/GatePass/ocr", { GatePassId: gatePassId });
}

export async function saveGatePassInvoice(gatePassId, fields) {
  return postJson("/v1/GatePass/invoice", {
    GatePassId: gatePassId,
    ...fields,
  });
}
