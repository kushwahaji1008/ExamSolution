import { apiClient } from '@/lib/apiClient';

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  studentName: string;
  profilePicture?: string | null;
  points: number;
  currentStreak: number;
  achievementsCount: number;
  isCurrentUser: boolean;
}

export interface LeaderboardPageResponse {
  period: string;
  periodKey: string;
  scope: string;
  scopeId: string;
  page: number;
  pageSize: number;
  totalEntries: number;
  myStanding?: LeaderboardEntry | null;
  entries: LeaderboardEntry[];
}

export interface PointRule {
  ruleKey: string;
  displayName: string;
  description: string;
  points: number;
  dailyCap: number;
  cooldownSeconds: number;
  isActive: boolean;
  updatedAtUtc: string;
}

export const leaderboardApi = {
  getLeaderboard: async (params?: {
    period?: 'Weekly' | 'Monthly' | 'Overall';
    scope?: 'Global' | 'Course' | 'ExamSeries';
    scopeId?: string;
    page?: number;
    pageSize?: number;
    periodKey?: string;
  }): Promise<LeaderboardPageResponse> => {
    const { data } = await apiClient.get<{ data: LeaderboardPageResponse }>('/api/v1/leaderboard', { params });
    return data.data;
  },

  getMyPoints: async (): Promise<{
    weekKey: string;
    monthKey: string;
    weeklyPoints: number;
    monthlyPoints: number;
    overallPoints: number;
    weeklyRank?: number | null;
    overallRank?: number | null;
    recentTransactions: Array<{
      id: string;
      ruleKey: string;
      points: number;
      courseId?: string | null;
      examSeriesId?: string | null;
      referenceType: string;
      referenceId: string;
      awardedAtUtc: string;
    }>;
  }> => {
    const { data } = await apiClient.get('/api/v1/leaderboard/my-points');
    return data.data;
  },

  getPointRules: async (): Promise<PointRule[]> => {
    const { data } = await apiClient.get<{ rules: PointRule[] }>('/api/v1/leaderboard/rules');
    return data.rules;
  },
};
