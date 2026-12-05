import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api } from '../lib/api';
import type { User } from '../lib/types';
import { useToast } from './ToastContext';

type AuthStatus = 'loading' | 'authenticated' | 'guest';

interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  isAuthenticated: boolean;
  refresh: () => Promise<User | null>;
  login: (input: { email: string; password: string }) => Promise<User>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    role: 'CLIENT' | 'FREELANCER';
  }) => Promise<User>;
  logout: () => Promise<void>;
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const { toast } = useToast();

  const refresh = useCallback(async (): Promise<User | null> => {
    try {
      const response = await api.get<{ user: User }>('/auth/me', { silentAuth: true });
      setUser(response.user);
      setStatus('authenticated');
      return response.user;
    } catch {
      setUser(null);
      setStatus('guest');
      return null;
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const handleExpired = () => {
      setUser(null);
      setStatus('guest');
      toast({
        title: 'Your session ended',
        description: 'Sign in again to pick up where you left off.',
        tone: 'warning',
      });
    };
    window.addEventListener('handshake:session-expired', handleExpired);
    return () => window.removeEventListener('handshake:session-expired', handleExpired);
  }, [toast]);

  const login = useCallback(async (input: { email: string; password: string }) => {
    const response = await api.post<{ user: User }>('/auth/login', input, { silentAuth: true });
    setUser(response.user);
    setStatus('authenticated');
    return response.user;
  }, []);

  const register = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      role: 'CLIENT' | 'FREELANCER';
    }) => {
      const response = await api.post<{ user: User }>('/auth/register', input, {
        silentAuth: true,
      });
      setUser(response.user);
      setStatus('authenticated');
      return response.user;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await api.post<void>('/auth/logout');
    } finally {
      setUser(null);
      setStatus('guest');
    }
  }, []);

  const updateUser = useCallback((next: User) => {
    setUser(next);
    setStatus('authenticated');
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      isAuthenticated: status === 'authenticated' && user !== null,
      refresh,
      login,
      register,
      logout,
      updateUser,
    }),
    [user, status, refresh, login, register, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}
