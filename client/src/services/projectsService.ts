import api from './api';
import type { IndustryProject, ProjectSubmission, ApiResponse, PaginatedResponse } from '../types';

export const projectsService = {
  async getProjects(params?: { difficulty?: string; category?: string; page?: number }): Promise<PaginatedResponse<IndustryProject>> {
    const q = new URLSearchParams();
    if (params?.difficulty) q.append('difficulty', params.difficulty);
    if (params?.category) q.append('category', params.category);
    if (params?.page) q.append('page', params.page.toString());

    const res = await api.get<ApiResponse<any>>(`/projects?${q.toString()}`);
    const data = res.data.data;
    return {
      items: data?.projects || data?.items || [],
      pagination: data?.pagination || { page: 1, limit: 12, total: 0, pages: 1 },
    };
  },

  async getProject(id: string): Promise<IndustryProject & { taskStatuses?: Record<string, string>; taskSubmissions?: Record<string, ProjectSubmission> }> {
    const res = await api.get<ApiResponse<any>>(`/projects/${id}`);
    const payload = res.data.data;
    if (payload?.project) {
      return {
        ...payload.project,
        taskStatuses: payload.taskStatuses || {},
        taskSubmissions: payload.taskSubmissions || {},
      };
    }
    return payload;
  },

  async getMyProjects(): Promise<{ project: IndustryProject; submissions: ProjectSubmission[] }[]> {
    const res = await api.get<ApiResponse<any>>('/projects/my-projects');
    return res.data.data?.projects || res.data.data || [];
  },

  async submitTask(projectId: string, taskId: string, data: { repositoryUrl: string; notes?: string; codeSnippet?: string }): Promise<{ submission: ProjectSubmission; message?: string }> {
    const res = await api.post<ApiResponse<any>>(`/projects/${projectId}/tasks/${taskId}/submit`, data);
    return {
      submission: res.data.data?.submission || res.data.data,
      message: res.data.message,
    };
  },
};
