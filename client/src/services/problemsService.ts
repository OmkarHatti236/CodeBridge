import api from './api';
import type { CodingProblem, Submission, RunCodeResult, ApiResponse, PaginatedResponse, Language } from '../types';

export interface ProblemFilters {
  page?: number;
  limit?: number;
  difficulty?: string;
  category?: string;
  search?: string;
  tags?: string;
}

export const problemsService = {
  async getProblems(filters: ProblemFilters = {}): Promise<PaginatedResponse<CodingProblem>> {
    const params = new URLSearchParams();
    if (filters.page) params.append('page', filters.page.toString());
    if (filters.limit) params.append('limit', filters.limit.toString());
    if (filters.difficulty) params.append('difficulty', filters.difficulty);
    if (filters.category) params.append('category', filters.category);
    if (filters.search) params.append('search', filters.search);
    if (filters.tags) params.append('tags', filters.tags);

    const res = await api.get<ApiResponse<any>>(`/problems?${params.toString()}`);
    const data = res.data.data;
    return {
      items: data?.problems || data?.items || [],
      pagination: data?.pagination || { page: 1, limit: 20, total: 0, pages: 1 },
    };
  },

  async getProblem(id: string): Promise<CodingProblem> {
    const res = await api.get<ApiResponse<any>>(`/problems/${id}`);
    return res.data.data?.problem || res.data.data;
  },

  async runCode(data: { code: string; language: Language; input?: string; problemId?: string }): Promise<RunCodeResult> {
    const res = await api.post<ApiResponse<RunCodeResult>>('/code/run', {
      code: data.code,
      language: data.language,
      stdin: data.input || '',
      problemId: data.problemId,
    });
    return res.data.data!;
  },

  async submitProblem(problemId: string, data: { code: string; language: Language }): Promise<Submission> {
    const res = await api.post<ApiResponse<Submission>>('/code/submit', {
      problemId,
      code: data.code,
      language: data.language,
    });
    return res.data.data!;
  },

  async getProblemSubmissions(problemId: string): Promise<Submission[]> {
    const res = await api.get<ApiResponse<Submission[]>>(`/code/submissions/${problemId}`);
    return res.data.data || [];
  },

  async getMySubmissions(): Promise<Submission[]> {
    const res = await api.get<ApiResponse<Submission[]>>('/code/submissions');
    return res.data.data || [];
  },
};
