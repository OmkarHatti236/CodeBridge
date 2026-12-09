import api from './api';
import type { DebuggingExercise, ApiResponse, PaginatedResponse, Language } from '../types';

export const debuggingService = {
  async getExercises(params?: { difficulty?: string; category?: string; page?: number }): Promise<PaginatedResponse<DebuggingExercise>> {
    const q = new URLSearchParams();
    if (params?.difficulty) q.append('difficulty', params.difficulty);
    if (params?.category) q.append('category', params.category);
    if (params?.page) q.append('page', params.page.toString());

    const res = await api.get<ApiResponse<any>>(`/debugging?${q.toString()}`);
    const data = res.data.data;
    return {
      items: data?.exercises || data?.items || [],
      pagination: data?.pagination || { page: 1, limit: 20, total: 0, pages: 1 },
    };
  },

  async getExercise(id: string): Promise<DebuggingExercise> {
    const res = await api.get<ApiResponse<any>>(`/debugging/${id}`);
    return res.data.data?.exercise || res.data.data;
  },

  async testFix(id: string, data: { code: string; language: Language }) {
    const res = await api.post<ApiResponse<any>>(`/debugging/${id}/test`, {
      submittedCode: data.code,
    });
    const result = res.data.data;
    return {
      passed: Boolean(result?.passed ?? result?.status === 'PASSED'),
      message: result?.message || (result?.status === 'PASSED' ? 'Verification tests passed' : 'Fix failed test assertions'),
      testResults: result?.testResults || [],
      details: result,
    };
  },

  async submitFix(id: string, data: { code: string; language: Language; hintsUsed?: number }) {
    const res = await api.post<ApiResponse<any>>(`/debugging/${id}/attempt`, {
      submittedCode: data.code,
      hintsUsed: data.hintsUsed || 0,
    });
    const result = res.data.data;
    return {
      isSolved: result?.status === 'PASSED',
      xpAwarded: result?.xpAwarded || 0,
      testResults: result?.testResults || [],
      message: result?.message || (result?.status === 'PASSED' ? 'Bug fixed!' : 'Fix did not pass'),
    };
  },

  async getHint(id: string, level: number) {
    const res = await api.post<ApiResponse<any>>(`/debugging/${id}/hint`, { level });
    return res.data.data?.hint;
  },
};
