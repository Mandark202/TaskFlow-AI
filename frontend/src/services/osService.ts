import { apiRequest } from './api';
import type {
  DailyReflectionRecord,
  FocusSessionsResponse,
  GamificationSnapshot,
  GoalRecord,
  HeatmapData,
  MorningBriefing,
  ProcrastinationInsights,
} from '../types';

export const osService = {
  async gamification(): Promise<GamificationSnapshot> {
    return apiRequest<GamificationSnapshot>('/api/os/gamification');
  },

  async heatmap(days = 182): Promise<HeatmapData> {
    return apiRequest<HeatmapData>(`/api/os/heatmap?days=${days}`);
  },

  async procrastination(): Promise<ProcrastinationInsights> {
    return apiRequest<ProcrastinationInsights>('/api/os/procrastination');
  },

  async morningBriefing(): Promise<MorningBriefing> {
    return apiRequest<MorningBriefing>('/api/os/morning-briefing');
  },

  async listFocusSessions(): Promise<FocusSessionsResponse> {
    return apiRequest<FocusSessionsResponse>('/api/os/focus/sessions');
  },

  async logFocusSession(payload: {
    task_id?: number | null;
    mode: '25' | '50' | 'custom';
    duration_minutes: number;
    completed?: boolean;
    notes?: string;
  }): Promise<{ id: number; xp_earned: number }> {
    return apiRequest('/api/os/focus/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async listReflections(): Promise<DailyReflectionRecord[]> {
    return apiRequest<DailyReflectionRecord[]>('/api/os/reflections');
  },

  async saveReflection(
    dateISO: string,
    payload: {
      mood: DailyReflectionRecord['mood'];
      wins: string;
      blockers: string;
      tomorrow_plan: string;
    }
  ): Promise<DailyReflectionRecord> {
    return apiRequest<DailyReflectionRecord>(`/api/os/reflections/${dateISO}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async listGoals(): Promise<GoalRecord[]> {
    return apiRequest<GoalRecord[]>('/api/os/goals');
  },

  async createGoal(payload: {
    title: string;
    description?: string;
    category: string;
    target_date?: string | null;
    auto_breakdown?: boolean;
  }): Promise<GoalRecord> {
    return apiRequest<GoalRecord>('/api/os/goals', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async toggleMilestone(goalId: number, milestoneId: number, is_completed: boolean): Promise<void> {
    await apiRequest(`/api/os/goals/${goalId}/milestones/${milestoneId}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_completed }),
    });
  },

  async convertMilestoneToTask(goalId: number, milestoneId: number): Promise<{ task_id: number }> {
    return apiRequest(`/api/os/goals/${goalId}/milestones/${milestoneId}/to-task`, {
      method: 'POST',
    });
  },

  async deleteGoal(goalId: number): Promise<void> {
    await apiRequest(`/api/os/goals/${goalId}`, { method: 'DELETE' });
  },
};
