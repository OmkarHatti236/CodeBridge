import api from './api';
import type { DashboardStats, SkillDataPoint, WeeklyDataPoint, StudentAchievement, ApiResponse } from '../types';

export const analyticsService = {
  async getDashboard(): Promise<{
    stats: DashboardStats;
    recentSubmissions: any[];
    weeklyActivity: WeeklyDataPoint[];
    skills: SkillDataPoint[];
    recentAchievements: StudentAchievement[];
  }> {
    const res = await api.get<ApiResponse<any>>('/analytics/dashboard');
    return res.data.data!;
  },

  async getSkills(): Promise<SkillDataPoint[]> {
    const res = await api.get<ApiResponse<SkillDataPoint[]>>('/analytics/skills');
    return res.data.data || [];
  },

  async getActivity(): Promise<{ weeklyActivity: WeeklyDataPoint[]; totalDaysActive: number }> {
    const res = await api.get<ApiResponse<any>>('/analytics/activity');
    return res.data.data!;
  },
};
