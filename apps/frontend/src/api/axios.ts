import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { getDefaultStore } from 'jotai';
import { tokenAtom, clearAuthSessionAtom, TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '@/store/auth-atoms';
import { activeTeamIdAtom, ACTIVE_TEAM_STORAGE_KEY } from '@/store/team-atoms';

const api: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach JWT token and active team context from Jotai store (or localStorage fallback)
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (typeof window !== 'undefined') {
      const store = getDefaultStore();
      const token = store.get(tokenAtom) || localStorage.getItem(TOKEN_STORAGE_KEY);
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      const activeTeamId = store.get(activeTeamIdAtom) || localStorage.getItem(ACTIVE_TEAM_STORAGE_KEY);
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
      // Clear token and client state if expired or unauthorized
      if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/register')) {
        const store = getDefaultStore();
        store.set(clearAuthSessionAtom);
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        localStorage.removeItem(USER_STORAGE_KEY);
      }
    }
    return Promise.reject(error);
  }
);

export default api;
