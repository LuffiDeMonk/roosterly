import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { getDefaultStore } from 'jotai';
import {
  AUTH_HINT_COOKIE_KEY,
  MEMBERSHIPS_STORAGE_KEY,
  USER_STORAGE_KEY,
} from '@/store/auth-atoms';
import {
  activeTeamIdAtom,
  ACTIVE_TEAM_COOKIE_KEY,
  clearFullSessionAtom,
} from '@/store/team-atoms';
import { getBrowserCookie, removeBrowserCookie } from '@/store/storage-utils';
import { queryClient } from '@/lib/query-client';

const isLoopbackHost = (hostname: string): boolean =>
  hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';

function normalizeApiOrigin(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  return trimmed === '/api' ? '' : trimmed.replace(/\/api$/, '');
}

function resolveApiBaseUrl(): string {
  const configured = normalizeApiOrigin(import.meta.env.VITE_API_URL || '');
  if (!configured || typeof window === 'undefined') {
    return configured;
  }

  try {
    const configuredUrl = new URL(configured, window.location.origin);
    // Guard against localhost VITE_API_URL in production or mismatched loopback host in dev
    if (
      (isLoopbackHost(configuredUrl.hostname) && !isLoopbackHost(window.location.hostname)) ||
      (import.meta.env.DEV && configuredUrl.hostname !== window.location.hostname)
    ) {
      return '';
    }
  } catch {
    return configured;
  }

  return configured;
}

const api: AxiosInstance = axios.create({
  baseURL: resolveApiBaseUrl(),
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach active team context from Jotai store (or browser cookie fallback); auth uses httpOnly cookie
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (typeof window !== 'undefined') {
      const store = getDefaultStore();
      const activeTeamId =
        store.get(activeTeamIdAtom) || getBrowserCookie(ACTIVE_TEAM_COOKIE_KEY);
      if (activeTeamId && config.headers && !config.headers['x-team-id']) {
        config.headers['x-team-id'] = activeTeamId;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for session expiration
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/register')) {
        const store = getDefaultStore();
        store.set(clearFullSessionAtom);
        localStorage.removeItem(USER_STORAGE_KEY);
        localStorage.removeItem(MEMBERSHIPS_STORAGE_KEY);
        removeBrowserCookie(AUTH_HINT_COOKIE_KEY);
        removeBrowserCookie(ACTIVE_TEAM_COOKIE_KEY);
        queryClient.clear();
      }
    }
    return Promise.reject(error);
  }
);

export default api;
