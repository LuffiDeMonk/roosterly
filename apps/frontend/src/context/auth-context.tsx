import React, { useContext, useEffect, useCallback, useRef, type ReactNode } from 'react';
import { createSingletonContext } from './create-singleton-context';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { isCancel } from 'axios';
import { useNavigate } from '@tanstack/react-router';
import api from '@/api/axios';
import { queryClient } from '@/lib/query-client';
import { getApiErrorMessage, toSafeErrorMessage } from '@/lib/utils';
import type { User, Membership } from '@/types';
import {
  userAtom,
  membershipsAtom,
  authLoadingAtom,
  hasClientSessionHint,
  markAuthInitializedAtom,
  setAuthSessionAtom,
  updateUserAtom,
  AUTH_HINT_COOKIE_KEY,
  AUTH_HINT_MAX_AGE_SECONDS,
} from '@/store/auth-atoms';
import {
  ACTIVE_TEAM_COOKIE_KEY,
  clearFullSessionAtom,
} from '@/store/team-atoms';
import { removeBrowserCookie, setBrowserCookie } from '@/store/storage-utils';

const PROTECTED_ROUTE_PREFIXES = ['/roster', '/swaps', '/leaves', '/incharge', '/team'];

const LEGACY_LOCAL_STORAGE_KEYS = [
  'roosterly_token',
  'roosterly_active_team_id',
  'roosterly_current_team',
  'roosterly_teams',
  'google_auth_event',
];

interface RegisterPayload {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  teamCode?: string;
  orgName?: string;
  organizationName?: string;
  facilityName?: string;
  role?: string;
}

interface AuthContextType {
  user: User | null;
  memberships: Membership[];
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
  register: (payload: RegisterPayload) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
  applyAuthSession: (user: User, memberships?: Membership[]) => void;
  updateUser: (updates: Partial<User>) => void;
}

const AuthContext = createSingletonContext<AuthContextType>('roosterly.AuthContext');

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const user = useAtomValue(userAtom);
  const memberships = useAtomValue(membershipsAtom);
  const [isLoading, setIsLoading] = useAtom(authLoadingAtom);
  const setAuthSession = useSetAtom(setAuthSessionAtom);
  const clearFullSession = useSetAtom(clearFullSessionAtom);
  const updateUser = useSetAtom(updateUserAtom);
  const markAuthInitialized = useSetAtom(markAuthInitializedAtom);
  const navigate = useNavigate();
  const initializedRef = useRef(false);
  const authEpochRef = useRef(0);

  const purgeLegacyLocalStorageKeys = useCallback(() => {
    if (typeof window === 'undefined') return;
    for (const key of LEGACY_LOCAL_STORAGE_KEYS) {
      try {
        localStorage.removeItem(key);
      } catch {
        // ignore localStorage access failures
      }
    }
  }, []);

  const clearLocalAuth = useCallback(() => {
    authEpochRef.current += 1;
    clearFullSession();
    queryClient.clear();
    if (typeof window !== 'undefined') {
      purgeLegacyLocalStorageKeys();
      removeBrowserCookie(AUTH_HINT_COOKIE_KEY);
      removeBrowserCookie(ACTIVE_TEAM_COOKIE_KEY);
    }
  }, [clearFullSession, purgeLegacyLocalStorageKeys]);

  const applyAuthSession = useCallback(
    (nextUser: User, nextMemberships: Membership[] = []) => {
      authEpochRef.current += 1;
      purgeLegacyLocalStorageKeys();
      if (typeof window !== 'undefined') {
        setBrowserCookie(AUTH_HINT_COOKIE_KEY, '1', AUTH_HINT_MAX_AGE_SECONDS);
      }
      setAuthSession({
        user: nextUser,
        memberships: nextMemberships,
      });
    },
    [purgeLegacyLocalStorageKeys, setAuthSession]
  );

  const logout = useCallback(async () => {
    authEpochRef.current += 1;
    try {
      await api.post('/api/auth/logout', undefined, { timeout: 5000 });
    } catch (err) {
      console.error('Logout API call failed:', err);
    } finally {
      clearLocalAuth();
      if (typeof window !== 'undefined') {
        void navigate({ to: '/login', replace: true });
      }
    }
  }, [clearLocalAuth, navigate]);

  const refreshUser = useCallback(async (): Promise<User | null> => {
    const requestEpoch = authEpochRef.current;
    try {
      const res = await api.get('/api/auth/me');
      if (authEpochRef.current !== requestEpoch) {
        return null;
      }
      if (res.data?.success && res.data.user) {
        applyAuthSession(res.data.user, res.data.memberships || []);
        return res.data.user as User;
      }
      clearLocalAuth();
      return null;
    } catch (err) {
      if (!isCancel(err) && authEpochRef.current === requestEpoch) {
        clearLocalAuth();
      }
      return null;
    }
  }, [applyAuthSession, clearLocalAuth]);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    const initializeAuth = async () => {
      if (typeof window === 'undefined') {
        markAuthInitialized();
        return;
      }

      purgeLegacyLocalStorageKeys();

      const pathname = window.location.pathname;
      const isGoogleOAuthReturn =
        (pathname.startsWith('/login') || pathname.startsWith('/register')) &&
        new URLSearchParams(window.location.search).get('oauth') === 'google';
      const isProtectedRoute = PROTECTED_ROUTE_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
      );

      // Avoid unauthenticated /api/auth/me 401 round trips on public routes unless a session hint exists.
      if (!isGoogleOAuthReturn && (hasClientSessionHint() || isProtectedRoute)) {
        await refreshUser();
      } else {
        markAuthInitialized();
      }

      setIsLoading(false);
    };

    void initializeAuth();
  }, [markAuthInitialized, purgeLegacyLocalStorageKeys, refreshUser, setIsLoading]);

  const login = async (email: string, password: string): Promise<{ success: boolean; message?: string }> => {
    setIsLoading(true);
    try {
      const res = await api.post('/api/auth/login', { email, password });
      if (res.data?.success && res.data.user) {
        applyAuthSession(res.data.user, res.data.memberships || []);
        return { success: true };
      }
      return { success: false, message: toSafeErrorMessage(res.data, 'Login failed') };
    } catch (err: unknown) {
      return { success: false, message: getApiErrorMessage(err, 'Login failed') };
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (payload: RegisterPayload): Promise<{ success: boolean; message?: string }> => {
    setIsLoading(true);
    try {
      const res = await api.post('/api/auth/register', payload);
      if (res.data?.success && res.data.user) {
        applyAuthSession(res.data.user, res.data.memberships || []);
        return { success: true };
      }
      return { success: false, message: toSafeErrorMessage(res.data, 'Registration failed') };
    } catch (err: unknown) {
      return { success: false, message: getApiErrorMessage(err, 'Registration failed') };
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        memberships,
        isLoading,
        isAuthenticated: !!user,
        login,
        register,
        logout,
        refreshUser,
        applyAuthSession,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
