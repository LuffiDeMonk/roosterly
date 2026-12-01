import React, { createContext, useContext, useEffect, useCallback, type ReactNode } from 'react';
import { useAtom, useSetAtom } from 'jotai';
import api from '@/api/axios';
import { queryClient } from '@/lib/query-client';
import { getApiErrorMessage, toSafeErrorMessage } from '@/lib/utils';
import type { User, Membership } from '@/types';
import {
  tokenAtom,
  userAtom,
  membershipsAtom,
  authLoadingAtom,
  setAuthSessionAtom,
  clearAuthSessionAtom,
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
} from '@/store/auth-atoms';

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
  token: string | null;
  memberships: Membership[];
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
  register: (payload: RegisterPayload) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useAtom(userAtom);
  const [token, setToken] = useAtom(tokenAtom);
  const [memberships, setMemberships] = useAtom(membershipsAtom);
  const [isLoading, setIsLoading] = useAtom(authLoadingAtom);
  const setAuthSession = useSetAtom(setAuthSessionAtom);
  const clearAuthSession = useSetAtom(clearAuthSessionAtom);

  const clearLocalAuth = useCallback(() => {
    clearAuthSession();
    queryClient.clear();
    if (typeof window !== 'undefined') {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem('roosterly_active_team_id');
      localStorage.removeItem('roosterly_current_team');
      localStorage.removeItem('roosterly_teams');
    }
  }, [clearAuthSession]);

  const logout = useCallback(async () => {
    try {
      await api.post('/api/auth/logout');
    } catch (err) {
      console.error('Logout API call failed:', err);
    } finally {
      clearLocalAuth();
    }
  }, [clearLocalAuth]);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get('/api/auth/me');
      if (res.data?.success && res.data.user) {
        setUser(res.data.user);
        setMemberships(res.data.memberships || []);
      }
    } catch (err: unknown) {
      console.error('Failed to refresh user profile:', err);
      clearLocalAuth();
    }
  }, [clearLocalAuth, setUser, setMemberships]);

  useEffect(() => {
    const initializeAuth = async () => {
      if (typeof window !== 'undefined') {
        const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
        const storedUser = localStorage.getItem(USER_STORAGE_KEY);

        if (storedToken && !token) {
          setToken(storedToken);
        }
        if (storedUser && !user) {
          try {
            setUser(JSON.parse(storedUser));
          } catch {
            localStorage.removeItem(USER_STORAGE_KEY);
          }
        }
        // Validate session via httpOnly cookie or stored token
        await refreshUser();
      }
      setIsLoading(false);
    };

    initializeAuth();
  }, [refreshUser, token, user, setToken, setUser, setIsLoading]);

  const login = async (email: string, password: string): Promise<{ success: boolean; message?: string }> => {
    setIsLoading(true);
    try {
      const res = await api.post('/api/auth/login', { email, password });
      if (res.data?.success && res.data.token) {
        setAuthSession({
          token: res.data.token,
          user: res.data.user,
          memberships: res.data.memberships || [],
        });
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
      if (res.data?.success && res.data.token) {
        setAuthSession({
          token: res.data.token,
          user: res.data.user,
          memberships: res.data.memberships || [],
        });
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
        token,
        memberships,
        isLoading,
        isAuthenticated: !!user,
        login,
        register,
        logout,
        refreshUser,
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
