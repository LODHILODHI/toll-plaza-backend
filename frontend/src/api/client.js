/**
 * All TollPay REST calls go through the Express API.
 * Dev: Vite proxies `/api` → backend (vite.config.js). Optional: VITE_API_URL=http://localhost:5000
 */
export function apiUrl(path) {
  const base = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
  if (base) return `${base}${path}`;
  return path;
}

export async function api(path, options = {}) {
  const { headers: optHeaders = {}, ...rest } = options;
  const headers = {
    "Content-Type": "application/json",
    ...optHeaders,
  };
  const token = localStorage.getItem("accessToken");
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(apiUrl(path), {
    ...rest,
    headers,
    credentials: "include",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.error || res.statusText || "Request failed";
    throw new Error(msg);
  }
  return data;
}

/** CSV / binary admin exports (Bearer + refresh cookie). */
export async function downloadWithAuth(path, fallbackFilename) {
  const token = localStorage.getItem("accessToken");
  const res = await fetch(apiUrl(path), {
    method: "GET",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    credentials: "include",
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || res.statusText || "Download failed");
  }
  const cd = res.headers.get("Content-Disposition") || "";
  let name = fallbackFilename;
  const m = cd.match(/filename="?([^";]+)"?/i);
  if (m) name = m[1].trim();
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
