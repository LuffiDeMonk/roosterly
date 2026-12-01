import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { getDefaultStore } from 'jotai';
import { USER_STORAGE_KEY, MEMBERSHIPS_STORAGE_KEY } from '@/store/auth-atoms';
import {
  activeTeamIdAtom,
  ACTIVE_TEAM_COOKIE_KEY,
  clearFullSessionAtom,
} from '@/store/team-atoms';
import { getBrowserCookie, removeBrowserCookie } from '@/store/storage-utils';
import { queryClient } from '@/lib/query-client';

function resolveApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_URL || '';
  if (!configured || typeof window === 'undefined') {
    return configured;
  }

  // In local dev, keep API requests same-origin when browser host differs (e.g. 127.0.0.1 vs localhost)
  // so OAuth httpOnly cookies set via Vite's /api proxy are always sent and cleared consistently.
  if (import.meta.env.DEV) {
    try {
      const configuredUrl = new URL(configured, window.location.origin);
      if (configuredUrl.hostname !== window.location.hostname) {
        return '';
      }
    } catch {
      return configured;
    }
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
        removeBrowserCookie(ACTIVE_TEAM_COOKIE_KEY);
        queryClient.clear();
      }
    }
    return Promise.reject(error);
  }
);

export default api;
