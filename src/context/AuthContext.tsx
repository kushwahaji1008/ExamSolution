import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authApi } from '@/api/auth.api';
import { onSessionExpired } from '@/lib/apiClient';
import { queryClient } from '@/lib/queryClient';
import { tokenStorage } from '@/lib/tokenStorage';
import type { LoginRequest, LoginResponse, UserDto } from '@/types/auth.types';
import { useToast } from './ToastContext';

interface AuthContextValue {
  user: UserDto | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  login: (credentials: LoginRequest, rememberMe?: boolean) => Promise<LoginResponse>;
  completeAuthSession: (response: LoginResponse, rememberMe?: boolean) => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<UserDto | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const toast = useToast();

  const clearSession = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
    queryClient.clear();
  }, []);

  const refreshUser = useCallback(async (): Promise<UserDto | null> => {
    const token = tokenStorage.getAccessToken();
    if (!token) {
      setUser(null);
      return null;
    }
    try {
      const me = await authApi.getMe();
      setUser(me);
      return me;
    } catch {
      clearSession();
      return null;
    }
  }, [clearSession]);

  useEffect(() => {
    let mounted = true;
    const bootstrap = async () => {
      const token = tokenStorage.getAccessToken();
      if (!token) {
        if (mounted) setIsInitializing(false);
        return;
      }
      try {
        const me = await authApi.getMe();
        if (mounted) setUser(me);
      } catch {
        if (mounted) clearSession();
      } finally {
        if (mounted) setIsInitializing(false);
      }
    };
    void bootstrap();
    return () => {
      mounted = false;
    };
  }, [clearSession]);

  useEffect(() => {
    return onSessionExpired(() => {
      clearSession();
      toast.warning('Session expired', 'Please sign in again to continue.');
    });
  }, [clearSession, toast]);

  const completeAuthSession = useCallback((response: LoginResponse, rememberMe = true) => {
    tokenStorage.setTokens(response.token, response.refreshToken, rememberMe);
    setUser(response.user);
    queryClient.invalidateQueries();
  }, []);

  const login = useCallback(
    async (credentials: LoginRequest, rememberMe = true): Promise<LoginResponse> => {
      const response = await authApi.login(credentials);
      if (!response.requiresMfa && response.token) {
        completeAuthSession(response, rememberMe);
      }
      return response;
    },
    [completeAuthSession],
  );

  const logout = useCallback(async () => {
    try {
      if (tokenStorage.getAccessToken()) {
        await authApi.logout();
      }
    } catch {
      // Proceed with local logout even if token already expired
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      login,
      completeAuthSession,
      logout,
      refreshUser,
    }),
    [user, isInitializing, login, completeAuthSession, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
