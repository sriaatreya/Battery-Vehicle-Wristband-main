import axios from "axios";

/**
 * NOTE on token storage:
 * We use localStorage for JWT tokens here (demo/preview environment).
 * For production hardening, migrate to httpOnly cookies:
 *   - Backend: set-cookie httpOnly on /api/auth/login and read via _extract_token in auth_utils
 *   - Frontend: pass `withCredentials: true` on axios and drop the manual Authorization header
 *   - Add CSRF token (double-submit or SameSite=Strict + CORS_ORIGINS pinned)
 * This mitigates XSS token theft risk. The backend already reads either
 * Authorization: Bearer <token> OR the `access_token` cookie, so migration is drop-in.
 */

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const client = axios.create({ baseURL: API });

client.interceptors.request.use((cfg) => {
  const token = localStorage.getItem("bv_token");
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

client.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && !err.config?.url?.includes("/auth/login")) {
      localStorage.removeItem("bv_token");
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
