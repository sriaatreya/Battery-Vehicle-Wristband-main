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

client.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && !err.config?.url?.includes("/auth/login")) {
      localStorage.removeItem("bv_user");
      if (!window.location.pathname.startsWith("/login") && !window.location.pathname.startsWith("/devotee")) {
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
