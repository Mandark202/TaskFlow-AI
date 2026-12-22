import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getToken } from '../services/api';
import { authService } from '../services/authService';
import { useTheme } from './ThemeContext';
import type { ThemeMode, User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  updateProfile: (data: { name?: string; theme?: ThemeMode }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const { setTheme } = useTheme();

  useEffect(() => {
    const init = async () => {
      const token = getToken();
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const me = await authService.me();
        setUser(me);
        if (me.theme) setTheme(me.theme);
      } catch {
        authService.logout();
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    init();

    const handleUnauthorized = () => {
      setUser(null);
    };
    window.addEventListener('taskflow:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('taskflow:unauthorized', handleUnauthorized);
  }, [setTheme]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await authService.login(email, password);
    setUser(res.user);
    if (res.user.theme) setTheme(res.user.theme);
  }, [setTheme]);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const res = await authService.register(name, email, password);
    setUser(res.user);
    if (res.user.theme) setTheme(res.user.theme);
  }, [setTheme]);

  const logout = useCallback(() => {
    authService.logout();
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (data: { name?: string; theme?: ThemeMode }) => {
    const updated = await authService.updateProfile(data);
    setUser(updated);
    if (data.theme) setTheme(data.theme);
  }, [setTheme]);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
