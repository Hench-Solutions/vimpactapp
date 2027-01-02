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
    // Not for /Me, which is the check this event asks for.
    if (!anonymous && path !== "/Me") {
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
  // Access may have changed since the app loaded. Not for /Me, which does the reloading.
  if (res.status === 403 && path !== "/Me") {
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

/** Filters as a query string, without the empty ones. */
const withTimeZone = (filters) =>
  new URLSearchParams(
    Object.entries({ ...filters, tz: timeZoneOffset() }).filter(
      ([, value]) => value !== "" && value != null,
    ),
  );

async function getList(path) {
  const res = await send(path);
  if (res.status === 204) return [];
  return unwrap(res);
}

export async function fetchMe() {
  const res = await send("/Me");
  return unwrap(res);
}

export async function fetchRoles() {
  return getList("/Role/list");
}

export async function fetchPages() {
  return getList("/Role/pages");
}

export async function saveRole(fields) {
  return postJson("/Role", fields);
}

export async function fetchUserList() {
  return getList("/User/list");
}

export async function addUser(fields) {
  return postJson("/User", { Mode: "Add", ...fields });
}

export async function updateUser(userId, fields) {
  return postJson("/User", { Mode: "Update", UserId: userId, ...fields });
}

export async function setGuardPin(userId, pin) {
  return postJson("/User", { Mode: "ResetPin", UserId: userId, Pin: pin });
}

export async function setUserActive(userId, isActive) {
  return postJson("/User", {
    Mode: "SetActive",
    UserId: userId,
    IsActive: isActive,
  });
}

export async function loginUser(username, password) {
  // Anonymous: a wrong password is a normal 401, not an expired session.
  return postJson(
    "/User",
    { Mode: "Login", Username: username, Password: password },
    { anonymous: true },
  );
}

/** Server paths are "/gatepass/{no}/{file}"; absolute URLs pass through. */
function resolvePhotoUrl(relativePath) {
  if (!relativePath) return null;
  if (/^https?:\/\//i.test(relativePath)) return relativePath;
  const base = API_BASE.replace(/\/+$/, "");
  const pathPart =
    relativePath.startsWith("/") ? relativePath : `/${relativePath}`;
  return `${base}${pathPart}`;
}

/** One page of saved gate passes: { items, total, page, pageSize }. */
export async function fetchGatePassPage(filters) {
  return unwrap(await send(`/GatePass/all?${withTimeZone(filters)}`));
}

export async function fetchGatePass(gatePassId) {
  return unwrap(await send(`/GatePass/${gatePassId}`));
}

/** The gate passes and users figures; range: the { from, to } days, "" open. */
export async function fetchDashboard(range) {
  return unwrap(await send(`/Dashboard?${withTimeZone(range)}`));
}

export async function fetchGatePassPhotos(gatePassId) {
  const photos = await getList(`/GatePass/${gatePassId}/photos`);
  return photos.map((p) => ({
    photoId: p.photoId,
    url: resolvePhotoUrl(p.url),
  }));
}

export async function runGatePassOcr(gatePassId) {
  return postJson("/GatePass/ocr", { GatePassId: gatePassId });
}

export async function saveGatePassInvoice(gatePassId, fields) {
  return postJson("/GatePass/invoice", {
    GatePassId: gatePassId,
    ...fields,
  });
}

/** Hides a gate pass; the record, its photos and the reason are kept. */
export async function deleteGatePass(gatePassId, reason) {
  return postJson("/GatePass/delete", {
    GatePassId: gatePassId,
    Reason: reason,
  });
}

/** Purchase vouchers that could be a gate pass's invoice. */
export async function searchPurchases(invoiceNo, vendorName) {
  return postJson("/GatePass/purchases", {
    InvoiceNo: invoiceNo,
    VendorName: vendorName,
  });
}

export async function fetchUploadTypes() {
  return unwrap(await send("/Dump/types"));
}

/** One page of upload history: { items, total, page, pageSize }. */
export async function fetchUploads(filters) {
  return unwrap(await send(`/Dump/list?${withTimeZone(filters)}`));
}

export async function fetchUpload(dumpId) {
  return unwrap(await send(`/Dump/${encodeURIComponent(dumpId)}`));
}

export async function fetchUploadRows(dumpId, filters) {
  const query = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value !== ""),
  );
  return unwrap(
    await send(`/Dump/${encodeURIComponent(dumpId)}/rows?${query}`),
  );
}

/** One document's current records across all uploads: { columns, grouped, items, total, page, pageSize }. */
export async function fetchRecords(filters) {
  const query = new URLSearchParams(
    Object.entries(filters).filter(
      ([, value]) => value !== "" && value != null,
    ),
  );
  return unwrap(await send(`/Dump/records?${query}`));
}

/** Every row of a receipt voucher upload, its bank columns filled: { columns, rows }. */
export async function fetchFilledRows(dumpId) {
  return unwrap(await send(`/Dump/${encodeURIComponent(dumpId)}/filled`));
}

export async function fetchUploadFileLink(dumpId) {
  return unwrap(await send(`/Dump/${encodeURIComponent(dumpId)}/file`));
}

/** Item lines of the saved invoices dated between two days. */
export async function fetchLabelInvoices({ from, to }) {
  const query = new URLSearchParams(
    Object.entries({ from, to }).filter(([, value]) => value !== ""),
  );
  return unwrap(await send(`/Label/invoices?${query}`));
}

/** How a file saved from the label screen is getting on: { status, error }. */
export async function fetchLabelUploadStatus(dumpId) {
  return unwrap(await send(`/Label/upload/${encodeURIComponent(dumpId)}`));
}

/** The reconciliation: { today, asOf, bankUpTo, columns, groups, counts, rows }. */
export async function fetchReconciliation(filters) {
  return postJson("/Report/reconciliation", filters);
}

/** Purchase invoices with no gate pass, fitting { search, from, to }: { items }. */
export async function fetchMissedGatePasses(filters) {
  const query = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value !== ""),
  );
  return unwrap(await send(`/Report/missed-gate-passes?${query}`));
}

/** Every purchase voucher that fits { search, from, to }: { items }. */
export async function fetchPurchases(filters) {
  const query = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value !== ""),
  );
  return unwrap(await send(`/Report/purchases?${query}`));
}

/** One voucher's item lines: { items }. */
export async function fetchPurchaseItems(bill, supplier) {
  const query = new URLSearchParams({ bill, supplier });
  return unwrap(await send(`/Report/purchases/items?${query}`));
}

/** The overdue invoices, in the reconciliation's shape without payment figures. */
export async function fetchOperational(filters) {
  return postJson("/Report/operational", filters);
}

/** Paid invoices with their receipts and payments: { items, receiptsUpTo }. */
export async function fetchReceipts() {
  return unwrap(await send("/Report/receipts"));
}

/** Unpaid and partly paid totals, and how far each upload reaches. */
export async function fetchOutstanding(range) {
  return unwrap(
    await send(`/Report/outstanding?${new URLSearchParams(range)}`),
  );
}

/** The main parties to choose from, without their locations. */
export async function fetchReconciliationParties() {
  return unwrap(await send("/Report/parties"));
}

/** { irnDays, paymentDays }: how long a wait is before it is pending or due. */
export async function fetchReportSettings() {
  return unwrap(await send("/Report/settings"));
}

export async function saveReportSettings(settings) {
  return postJson("/Report/settings", settings);
}

/** The sums and bank lines behind one invoice's status. */
export async function fetchReconciliationWorking(bill) {
  return postJson("/Report/reconciliation/working", { bill });
}

export async function retryUpload(dumpId) {
  return postJson("/Dump", { Mode: "Retry", DumpId: dumpId });
}

export async function deleteUpload(dumpId) {
  return postJson("/Dump", { Mode: "Delete", DumpId: dumpId });
}

/** Removes your own entry for a file that never reached storage. */
async function cancelUpload(dumpId, path) {
  return postJson(path, { Mode: "Cancel", DumpId: dumpId });
}

/**
 * Sends a data file straight to storage, then asks the server to check and save
 * it. Resolves once that work has started. onCreated runs when it is listed.
 */
export async function uploadDataFile(typeKey, file, onCreated, path = "/Dump") {
  const { dumpId, uploadUrl, contentType } = await postJson(path, {
    Mode: "Initiate",
    TypeKey: typeKey,
    FileName: file.name,
    Size: file.size,
  });
  onCreated?.();
  try {
    // Plain fetch: storage must not receive our login, and the type must match.
    const stored = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body: file,
    });
    if (!stored.ok) throw new Error("storage refused");
  } catch {
    // Nothing arrived, so do not leave an empty entry in the history.
    await cancelUpload(dumpId, path).catch(() => {});
    throw new Error(
      "The file could not be sent to storage. Check your connection and try again.",
    );
  }
  await postJson(path, { Mode: "Complete", DumpId: dumpId });
  return dumpId;
}

const withQuery = (path, filters) => {
  const query = new URLSearchParams(
    Object.entries(filters ?? {}).filter(
      ([, value]) => value !== "" && value != null,
    ),
  );
  const text = query.toString();
  return text ? `${path}?${text}` : path;
};

export async function fetchStockMasters() {
  return unwrap(await send("/Stock/masters"));
}

export async function saveStockMasters(fields) {
  return postJson("/Stock/masters", fields);
}

export async function fetchStockEntryOptions() {
  return unwrap(await send("/Stock/entry/options"));
}

export async function addStock(fields) {
  return postJson("/Stock/entry", { ...fields, tz: timeZoneOffset() });
}

export async function fetchStockDrafts() {
  return unwrap(await send("/Stock/entry/drafts"));
}

export async function publishStock(countIds) {
  return postJson("/Stock/entry/publish", { CountIds: countIds });
}

export async function removeStockDraft(countId) {
  return postJson("/Stock/entry/remove", { CountId: countId });
}

export async function editStockDraft(fields) {
  return postJson("/Stock/entry/edit", { ...fields, tz: timeZoneOffset() });
}

export async function fetchStockViewOptions() {
  return unwrap(await send("/Stock/view/options"));
}

export async function editStockEntry(fields) {
  return postJson("/Stock/view/edit", { ...fields, tz: timeZoneOffset() });
}

export async function fetchStockDates() {
  return unwrap(await send("/Stock/view/dates"));
}

export async function fetchStockView(filters) {
  return unwrap(await send(withQuery("/Stock/view", filters)));
}

export async function deleteStockEntry(countId, reason) {
  return postJson("/Stock/view/void", { CountId: countId, Reason: reason });
}
