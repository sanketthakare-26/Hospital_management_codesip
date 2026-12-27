import axios from 'axios';
import { API_BASE_URL, STORAGE_KEYS } from '../utils/constants';

/**
 * Centralized JWT storage helper.
 *
 * Security note: The FastAPI backend currently issues Bearer JWT tokens (not HttpOnly
 * cookies). Storing tokens in `localStorage` ("Remember me") or `sessionStorage`
 * (session-only) does NOT prevent XSS if untrusted scripts execute in the page.
 * All token reads/writes are isolated here so migrating to HttpOnly cookies later
 * requires changing only this module.
 */
export const tokenStorage = {
  getToken() {
    try {
      return (
        localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN) ||
        sessionStorage.getItem(STORAGE_KEYS.AUTH_TOKEN) ||
        null
      );
    } catch {
      return null;
    }
  },
  setToken(token, rememberMe = true) {
    tokenStorage.clear();
    const store = rememberMe ? localStorage : sessionStorage;
    store.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
  },
  setUser(user, rememberMe = true) {
    const store = rememberMe ? localStorage : sessionStorage;
    store.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(user));
  },
  getUser() {
    try {
      const raw =
        localStorage.getItem(STORAGE_KEYS.AUTH_USER) ||
        sessionStorage.getItem(STORAGE_KEYS.AUTH_USER);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  clear() {
    try {
      localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
      sessionStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
      sessionStorage.removeItem(STORAGE_KEYS.AUTH_USER);
    } catch {
      // Ignore storage errors
    }
  },
};

let unauthorizedHandler = null;
export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

/**
 * Normalizes FastAPI / Pydantic error payloads into a clean user-readable Error.
 */
function extractErrorMessage(error) {
  if (!error.response) {
    if (error.code === 'ECONNABORTED') {
      return 'Request timed out. Please check your connection and try again.';
    }
    return 'Unable to reach SmartCare server. Verify the backend is running.';
  }

  const data = error.response.data;
  if (typeof data?.detail === 'string' && data.detail.trim()) {
    if (Array.isArray(data?.errors) && data.errors.length > 0) {
      const first = data.errors[0];
      const loc = Array.isArray(first?.loc)
        ? first.loc.filter((p) => p !== 'body').join('.')
        : '';
      const msg = first?.msg || data.detail;
      return loc ? `${loc}: ${msg}` : msg;
    }
    return data.detail;
  }

  if (Array.isArray(data?.detail) && data.detail.length > 0) {
    const first = data.detail[0];
    const loc = Array.isArray(first?.loc)
      ? first.loc.filter((p) => p !== 'body').join('.')
      : '';
    const msg = first?.msg || 'Validation failed.';
    return loc ? `${loc}: ${msg}` : msg;
  }

  if (typeof data?.message === 'string' && data.message.trim()) {
    return data.message;
  }

  const status = error.response.status;
  if (status === 401) return 'Authentication required. Please sign in again.';
  if (status === 403) return 'You do not have permission to perform this action.';
  if (status === 404) return 'The requested record was not found.';
  if (status === 409) return 'This action conflicts with an existing record.';
  if (status >= 500) return 'A server error occurred. Please try again shortly.';
  return 'Request failed. Please verify your input and try again.';
}

export class ApiError extends Error {
  constructor(message, { status = 0, errors = null, data = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
    this.data = data;
  }
}

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = tokenStorage.getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status || 0;
    const message = extractErrorMessage(error);
    const reqUrl = String(error.config?.url || '');
    const isLoginAttempt = reqUrl.includes('/api/auth/login');

    if (status === 401 && !isLoginAttempt) {
      tokenStorage.clear();
      if (typeof unauthorizedHandler === 'function') {
        unauthorizedHandler(message);
      }
    }

    return Promise.reject(
      new ApiError(message, {
        status,
        errors: error.response?.data?.errors || null,
        data: error.response?.data || null,
      })
    );
  }
);

/**
 * Strips empty/null/undefined keys from query params before sending.
 */
export function cleanParams(params = {}) {
  const out = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      out[k] = v;
    }
  });
  return out;
}

export default api;
