import { apiRequest, setToken } from './api';
import type { AuthResponse, ThemeMode, User } from '../types';

export const authService = {
  async register(name: string, email: string, password: string): Promise<AuthResponse> {
    const res = await apiRequest<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    setToken(res.access_token);
    return res;
  },

  async login(email: string, password: string): Promise<AuthResponse> {
    const res = await apiRequest<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setToken(res.access_token);
    return res;
  },

  async me(): Promise<User> {
    return apiRequest<User>('/api/auth/me');
  },

  async updateProfile(data: { name?: string; theme?: ThemeMode }): Promise<User> {
    return apiRequest<User>('/api/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async changePassword(current_password: string, new_password: string): Promise<{ message: string }> {
    return apiRequest<{ message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ current_password, new_password }),
    });
  },

  logout(): void {
    setToken(null);
  },
};
