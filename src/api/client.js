import axios from 'axios';

/** Backend base URL. Set VITE_API_URL in frontend/.env to change it. */
export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

const TOKEN_KEY = 'turf.token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/**
 * Every failed request rejects with this.
 * `code` is the backend's machine-readable code (e.g. SLOT_TAKEN), `details` its extra data.
 */
export class ApiError extends Error {
  constructor(message, status, { code, details, data } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.data = data ?? {};
  }
}

/**
 * Shared axios instance for all API modules in this folder.
 * - Adds the login token to every request.
 * - Turns failures into ApiError so callers handle errors the same way everywhere.
 */
export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

http.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isCancel(error)) return Promise.reject(error);

    const { response } = error;
    if (!response) {
      const message =
        error.code === 'ECONNABORTED'
          ? 'The server is taking too long to respond.'
          : "Can't reach the server. Is the backend running?";
      return Promise.reject(new ApiError(message, 0));
    }

    // Backend errors look like { success: false, message, code?, details? }.
    const data = response.data && typeof response.data === 'object' ? response.data : {};
    const message = data.message || data.error || `Request failed (${response.status})`;
    return Promise.reject(
      new ApiError(message, response.status, { code: data.code, details: data.details, data }),
    );
  },
);

/** Returns `data` from a `{ success, data }` response. */
export const unwrap = (res) => res.data?.data;
