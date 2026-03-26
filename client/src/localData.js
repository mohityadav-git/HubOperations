const API_BASE =
  (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api").replace(
    /\/$/,
    ""
  );

async function request(path, { method = "GET", body } = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(
      `API ${method} ${path} failed (${res.status}): ${text || "Unknown error"}`
    );
  }

  if (res.status === 204) return null;

  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return res.json();
  }
  return res.text();
}

export async function fetchDrivers() {
  return request("/drivers");
}

export async function createDriver(driver) {
  return request("/drivers", { method: "POST", body: driver });
}

export async function updateDriver(id, updates) {
  return request(`/drivers/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: updates,
  });
}

export async function fetchAttendance(params = {}) {
  const search = new URLSearchParams();
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  const qs = search.toString();
  const suffix = qs ? `?${qs}` : "";
  return request(`/attendance${suffix}`);
}

export async function upsertAttendance(entry) {
  return request("/attendance", { method: "POST", body: entry });
}

export async function fetchVehicles() {
  return request("/vehicles");
}

export async function createVehicle(vehicle) {
  return request("/vehicles", { method: "POST", body: vehicle });
}

export async function updateVehicle(id, updates) {
  return request(`/vehicles/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: updates,
  });
}

export async function deleteVehicle(id) {
  return request(`/vehicles/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function fetchCrms() {
  return request("/crms");
}

export async function createCrm(payload) {
  return request("/crms", { method: "POST", body: payload });
}

export async function updateCrm(id, payload) {
  return request(`/crms/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: payload,
  });
}

export async function deleteCrm(id) {
  return request(`/crms/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function fetchKmLogs(params = {}) {
  const search = new URLSearchParams();
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  const qs = search.toString();
  const suffix = qs ? `?${qs}` : "";
  return request(`/km-logs${suffix}`);
}

export async function upsertKmLog(entry) {
  return request("/km-logs", { method: "POST", body: entry });
}

export async function fetchIssuedItems(params = {}) {
  const search = new URLSearchParams();
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.driverId) search.set("driverId", params.driverId);
  const qs = search.toString();
  const suffix = qs ? `?${qs}` : "";
  return request(`/items${suffix}`);
}

export async function createIssuedItem(payload) {
  return request("/items", { method: "POST", body: payload });
}

export async function updateIssuedItem(id, payload) {
  return request(`/items/${id}`, { method: "PATCH", body: payload });
}

export async function deleteIssuedItem(id) {
  return request(`/items/${id}`, { method: "DELETE" });
}

export async function fetchDriverPayouts(params = {}) {
  const search = new URLSearchParams();
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.driverId) search.set("driverId", params.driverId);
  const qs = search.toString();
  const suffix = qs ? `?${qs}` : "";
  return request(`/driver-payouts${suffix}`);
}

export async function upsertDriverPayout(payload) {
  return request("/driver-payouts", { method: "POST", body: payload });
}

export async function fetchCashCollections(params = {}) {
  const search = new URLSearchParams();
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.driverId) search.set("driverId", params.driverId);
  const qs = search.toString();
  const suffix = qs ? `?${qs}` : "";
  return request(`/cash-collection${suffix}`);
}

export async function upsertCashCollection(payload) {
  return request("/cash-collection", { method: "POST", body: payload });
}

export async function fetchQualityChecks(params = {}) {
  const search = new URLSearchParams();
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.vehicleId) search.set("vehicleId", params.vehicleId);
  const qs = search.toString();
  const suffix = qs ? `?${qs}` : "";
  return request(`/quality-checks${suffix}`);
}

export async function createQualityCheck(payload) {
  return request("/quality-checks", { method: "POST", body: payload });
}
