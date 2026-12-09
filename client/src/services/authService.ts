import api from './api';
import type { User, AuthResponse, ApiResponse } from '../types';

export const authService = {
  async register(data: { name: string; email: string; password: string; institution?: string }): Promise<AuthResponse> {
    const res = await api.post<ApiResponse<AuthResponse>>('/auth/register', data);
    return res.data.data!;
  },

  async login(data: { email: string; password: string }): Promise<AuthResponse> {
    const res = await api.post<ApiResponse<AuthResponse>>('/auth/login', data);
    return res.data.data!;
  },

  async logout(): Promise<void> {
    await api.post('/auth/logout');
  },

  async getMe(): Promise<User> {
    const res = await api.get<ApiResponse<{ user: User }>>('/auth/me');
    return res.data.data!.user;
  },

  async updateProfile(data: Partial<Pick<User, 'name' | 'bio' | 'institution' | 'avatar'>>): Promise<User> {
    const res = await api.patch<ApiResponse<{ user: User }>>('/users/profile', data);
    return res.data.data!.user;
  },
};
