import axios from 'axios';

const LOCALHOST_API_PATTERN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/api)?$/i;

function resolveApiBaseUrl() {
  const configured = (import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || '')
    .trim()
    .replace(/\/$/, '');

  if (!configured || configured === '/api') {
    return { baseURL: '/api', ignoredLocalhostUrl: null };
  }

  const isBrowser = typeof window !== 'undefined';
  const isRemoteHost =
    isBrowser &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1';

  // Localhost URLs cannot be reached from a hosted browser;
  // route to the co-hosted /api endpoint unless a publicly reachable backend URL is configured.
  if (isRemoteHost && LOCALHOST_API_PATTERN.test(configured)) {
    console.warn(
      `[Sahulat] Ignoring localhost VITE_API_URL (${configured}) on remote host ${window.location.origin}; using co-hosted /api endpoint.`
    );
    return { baseURL: '/api', ignoredLocalhostUrl: configured };
  }

  return {
    baseURL: configured.endsWith('/api') ? configured : `${configured}/api`,
    ignoredLocalhostUrl: null,
  };
}

const { baseURL, ignoredLocalhostUrl } = resolveApiBaseUrl();
export const API_BASE_URL = baseURL;

// Bearer token held strictly in memory (not localStorage/sessionStorage)
let inMemoryAuthToken = null;

export function setApiAuthToken(token) {
  inMemoryAuthToken = token;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
});

apiClient.interceptors.request.use((config) => {
  if (inMemoryAuthToken) {
    config.headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }
  return config;
});

export function extractApiError(error) {
  if (axios.isAxiosError(error)) {
    const responseData = error.response?.data;
    if (
      responseData &&
      typeof responseData === 'object' &&
      'error' in responseData &&
      typeof responseData.error === 'string' &&
      responseData.error.trim()
    ) {
      return responseData.error;
    }

    if (error.message === 'canceled') return '';

    if (error.code === 'ECONNABORTED') {
      return `Request to API server (${API_BASE_URL}) timed out. Check that the backend and database are responding.`;
    }

    if (error.response) {
      if (error.response.status === 403) {
        return 'Access denied (HTTP 403): you do not have permission to access this resource or booking.';
      }
      if (error.response.status === 404) {
        return `API endpoint not found at ${API_BASE_URL} (HTTP 404). If the frontend is deployed separately from the backend, set VITE_API_URL to your deployed backend URL (ending in /api).`;
      }
      return error.message || `API request failed (HTTP ${error.response.status}).`;
    }

    if (ignoredLocalhostUrl) {
      return `Unable to reach the co-hosted API server (${API_BASE_URL}), and ${ignoredLocalhostUrl} cannot be reached from this hosted browser. Ensure the backend is running on this host or set VITE_API_URL to your publicly deployed backend URL.`;
    }

    return `Unable to reach the API server (${API_BASE_URL}). Check that the backend server is running, your session is active, and CORS allows this origin.`;
  }
  if (error instanceof Error) return error.message;
  return 'An unexpected error occurred.';
}
