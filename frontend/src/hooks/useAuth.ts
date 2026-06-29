'use client';
import { useState, useEffect, useCallback } from 'react';
import { authAPI } from '@/lib/api';
import type { AuthUser } from '@/types';

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('omnicare_token') : null;
    if (!token) { setLoading(false); return; }

    authAPI.me()
      .then(res => setUser(res.data))
      .catch(() => {
        localStorage.removeItem('omnicare_token');
        localStorage.removeItem('omnicare_user');
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await authAPI.login(email, password);
    localStorage.setItem('omnicare_token', data.access_token);
    // Re-fetch user info
    const me = await authAPI.me();
    setUser(me.data);
    return data;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('omnicare_token');
    localStorage.removeItem('omnicare_user');
    setUser(null);
  }, []);

  const isDoctor = user?.role === 'doctor' || user?.role === 'admin';

  return { user, loading, login, logout, isDoctor };
}
