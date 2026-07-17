import axios from "axios";

/**
 * API client — uses httpOnly cookie for auth + CSRF token echoed via X-CSRF-Token header.
 * Backend still accepts Authorization: Bearer for server-to-server / test use, but the UI now
 * relies on cookies so the JWT is not accessible to JavaScript (mitigates XSS token theft).
 */

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const client = axios.create({
  baseURL: API,
  withCredentials: true, // send/receive httpOnly cookies
});

function readCookie(name) {
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}

client.interceptors.request.use((cfg) => {
  const unsafe = ["post", "put", "patch", "delete"].includes((cfg.method || "").toLowerCase());
  if (unsafe) {
    const csrf = readCookie("csrf_token");
    if (csrf) cfg.headers["X-CSRF-Token"] = csrf;
  }
  return cfg;
});

// Public routes that should NEVER be force-redirected to /login on a 401.
const PUBLIC_PATH_PREFIXES = ["/login", "/devotee"];
const PUBLIC_EXACT_PATHS = ["/", "/terms", "/privacy", "/contact"];

function isPublicPath(pathname) {
  if (PUBLIC_EXACT_PATHS.includes(pathname)) return true;
  return PUBLIC_PATH_PREFIXES.some((p) => pathname.startsWith(p));
}

client.interceptors.response.use(
  (r) => r,
  (err) => {
    const url = err.config?.url || "";
    // /auth/me is a benign session probe: a 401 just means "not logged in".
    // /auth/login errors bubble to the caller and shouldn't redirect either.
    const isSessionProbe = url.includes("/auth/me") || url.includes("/auth/login");
    if (err.response?.status === 401 && !isSessionProbe) {
      localStorage.removeItem("bv_user");
      if (!isPublicPath(window.location.pathname)) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(err);
  }
);

export default client;

export function formatApiError(detail) {
  if (detail == null) return "Something went wrong. Please try again.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((e) => (e?.msg ? e.msg : JSON.stringify(e))).join(" ");
  if (detail?.msg) return detail.msg;
  return String(detail);
}
