import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { tokenStorage } from '../api/axios';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  /** Refresh stored user (and optionally rotate token) after profile changes. */
  updateSession: (token: string | null, user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => tokenStorage.getUser() as User | null);

  const login = useCallback((token: string, nextUser: User) => {
    tokenStorage.set(token);
    tokenStorage.setUser(nextUser);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
  }, []);

  const updateSession = useCallback((token: string | null, nextUser: User) => {
    if (token) tokenStorage.set(token);
    tokenStorage.setUser(nextUser);
    setUser(nextUser);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, isAuthenticated: Boolean(user && tokenStorage.get()), login, logout, updateSession }),
    [user, login, logout, updateSession],
  );

  return <AuthContext.Provider value={value}> {children} </AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
