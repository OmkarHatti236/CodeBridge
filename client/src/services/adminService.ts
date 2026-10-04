import api from './api';
import type { ApiResponse } from '../types';

export const adminService = {
  async getUsers(params?: { search?: string; role?: string; page?: number; limit?: number }) {
    const q = new URLSearchParams();
    if (params?.search) q.append('search', params.search);
    if (params?.role) q.append('role', params.role);
    if (params?.page) q.append('page', params.page.toString());
    if (params?.limit) q.append('limit', params.limit.toString());

    const res = await api.get<ApiResponse<any>>(`/admin/users?${q.toString()}`);
    return res.data.data!;
  },

  async updateUserStatus(userId: string, data: { isActive?: boolean; role?: 'STUDENT' | 'ADMIN' }) {
    const res = await api.put<ApiResponse<any>>(`/admin/users/${userId}/status`, data);
    return res.data.data!;
  },

  async getPlatformAnalytics() {
    const res = await api.get<ApiResponse<any>>('/admin/analytics');
    return res.data.data!;
  },

  async createProblem(data: any) {
    const res = await api.post<ApiResponse<any>>('/admin/problems', data);
    return res.data.data!;
  },

  async updateProblem(id: string, data: any) {
    const res = await api.put<ApiResponse<any>>(`/admin/problems/${id}`, data);
    return res.data.data!;
  },

  async deleteProblem(id: string) {
    const res = await api.delete<ApiResponse<any>>(`/admin/problems/${id}`);
    return res.data.data!;
  },

  async createDebuggingExercise(data: any) {
    const res = await api.post<ApiResponse<any>>('/admin/debugging', data);
    return res.data.data!;
  },

  async createProject(data: any) {
    const res = await api.post<ApiResponse<any>>('/admin/projects', data);
    return res.data.data!;
  },

  async getProjectSubmissions(status?: string) {
    const q = status ? `?status=${status}` : '';
    const res = await api.get<ApiResponse<any>>(`/admin/submissions/projects${q}`);
    return res.data.data || [];
  },

  async reviewProjectSubmission(submissionId: string, data: { status: 'COMPLETED' | 'REVISION_REQUESTED'; reviewFeedback: string; xpAwarded?: number }) {
    const res = await api.put<ApiResponse<any>>(`/admin/submissions/projects/${submissionId}/review`, data);
    return res.data.data!;
  },
};
