import axios, { AxiosError } from "axios";

import type { ApiErrorDetail } from "./types";

export const API_BASE = import.meta.env.VITE_API_URL || "/api/v1";

/**
 * Resolve backend-relative asset URLs (e.g. "/uploads/products/x.jpg") to an
 * absolute URL on the API origin. In dev the path is left relative (Vite
 * proxies /uploads); on the deployed GitHub Pages build there is no proxy,
 * so the /uploads path must be prefixed with the API origin.
 */
export function assetUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  if (!url.startsWith("/uploads/") || !/^https?:\/\//.test(API_BASE)) return url;
  return `${new URL(API_BASE).origin}${url}`;
}

const client = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
    // ngrok free tier serves an HTML interstitial (no CORS headers) for browser-like
    // requests unless this header is present — required for the GitHub Pages storefront.
    "ngrok-skip-browser-warning": "true",
  },
});

export const TOKEN_KEY = "rare3_token";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function sessionId(): string {
  let id = localStorage.getItem("rare3_session");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("rare3_session", id);
  }
  return id;
}

client.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (!config.headers["X-Session-Id"]) config.headers["X-Session-Id"] = sessionId();
  return config;
});

let refreshing: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      const { data } = await axios.post(`${API_BASE}/auth/refresh`, {}, { withCredentials: true, headers: { "ngrok-skip-browser-warning": "true" } });
      setToken(data.access_token);
      return data.access_token as string;
    } catch {
      setToken(null);
      return null;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

client.interceptors.response.use(
  (res) => res,
  async (error: AxiosError<ApiErrorDetail>) => {
    const original = error.config as (typeof error.config & { _retried?: boolean }) | undefined;
    if (error.response?.status === 401 && original && !original._retried && !original.url?.includes("/auth/")) {
      original._retried = true;
      const token = await refreshAccessToken();
      if (token) {
        original.headers.Authorization = `Bearer ${token}`;
        return client(original);
      }
    }
    return Promise.reject(error);
  },
);

export function errorMessage(error: unknown, fallback = "Something went wrong"): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (Array.isArray(detail)) return detail.map((d) => d.msg).join("; ");
    if (typeof detail === "string") return detail;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

export default client;
