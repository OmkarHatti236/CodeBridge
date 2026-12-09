import api from './api';
import type { ApiResponse } from '../types';

export interface CodeReviewResult {
  overallScore: number;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  complexity: {
    time: string;
    space: string;
  };
  security: string[];
  cleanCode: string[];
}

export interface ExplainResult {
  level?: 'beginner' | 'intermediate' | 'advanced';
  summary?: string;
  explanation: string;
  codeExample?: {
    language?: string;
    title?: string;
    code: string;
  };
  breakdown: { lineOrBlock: string; explanation: string }[];
  commonPitfalls?: string[];
  keyConcepts: string[];
}

export const aiService = {
  async reviewCode(data: { code: string; language: string; problemTitle?: string }): Promise<CodeReviewResult> {
    const res = await api.post<ApiResponse<CodeReviewResult>>('/ai/review', data);
    return res.data.data!;
  },

  async explainCode(data: { code: string; language: string; level?: 'beginner' | 'intermediate' | 'advanced' }): Promise<ExplainResult> {
    const res = await api.post<ApiResponse<ExplainResult>>('/ai/explain', data);
    return res.data.data!;
  },

  async getHint(data: { problemTitle: string; problemDescription: string; currentCode: string; language: string; hintLevel: number }): Promise<{ hint: string; thoughtProcess: string }> {
    const res = await api.post<ApiResponse<any>>('/ai/hint', data);
    return res.data.data!;
  },

  async getRecommendations(): Promise<{ recommendedCategory: string; suggestedProblems: any[]; focusAreas: string[]; motivation: string }> {
    const res = await api.get<ApiResponse<any>>('/ai/recommendations');
    return res.data.data!;
  },
};
