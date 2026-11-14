// Normalise the configured API base: drop a trailing slash and a trailing
// "/api" (paths in this file already start with "/api/…"), so setting
// NEXT_PUBLIC_API_URL to ".../api" by mistake still works.
const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000")
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");
const TOKEN_KEY = "nsct_token";
const USER_KEY = "nsct_user";

export function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser() {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function setSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

/**
 * Wrapper around fetch() that targets the nsct-backend API and automatically
 * attaches the JWT (if present) as an Authorization header.
 */
export async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw Object.assign(new Error(data.error || "Request failed"), { status: res.status, data });
  }
  return data;
}

/**
 * Resolve an image/asset path returned by the API. Absolute URLs (e.g.
 * Cloudinary) pass through unchanged; root-relative paths like
 * "/uploads/gallery/x.jpg" are resolved against the API host.
 */
export function assetUrl(u) {
  if (!u) return u;
  if (/^https?:\/\//i.test(u) || u.startsWith("data:")) return u;
  return `${API_URL}${u.startsWith("/") ? "" : "/"}${u}`;
}

/**
 * A resized copy of an uploaded photo for display. Photos live in Supabase
 * Storage at full camera size (officials' PNGs are ~2.4 MB each); Supabase's
 * image renderer serves the same file scaled to `width` and as WebP where the
 * browser accepts it (~20–40 KB). The stored file is untouched. Anything that
 * isn't a Supabase public object (local paths, data: previews, GIFs) is
 * returned as assetUrl() would.
 */
export function thumbUrl(u, width = 800) {
  const full = assetUrl(u);
  if (!full || !/^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\//i.test(full)) return full;
  if (!/\.(jpe?g|png|webp)$/i.test(full.split("?")[0])) return full;
  // resize=contain: scale proportionally to `width` (height follows aspect).
  // Without it Supabase defaults to resize=cover, which — given only a width —
  // keeps the original height and crops to a tall sliver, so object-top cards
  // ended up showing only the top of the head. See api.js history.
  return `${full.replace("/storage/v1/object/public/", "/storage/v1/render/image/public/")}?width=${width}&quality=70&resize=contain`;
}

export { API_URL };
