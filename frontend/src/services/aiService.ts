import { apiRequest } from './api';
import type {
  CoachMessage,
  DailyPlanResponse,
  RescheduleSuggestion,
  VoiceParsedTask,
} from '../types';

export const aiService = {
  async status(): Promise<{ configured: boolean; provider: string; model?: string | null }> {
    return apiRequest('/api/ai/status');
  },

  async planDay(work_start_hour = 9, work_end_hour = 18): Promise<DailyPlanResponse> {
    return apiRequest<DailyPlanResponse>('/api/ai/plan-day', {
      method: 'POST',
      body: JSON.stringify({ work_start_hour, work_end_hour }),
    });
  },

  async suggestReschedule(): Promise<{ count: number; suggestions: RescheduleSuggestion[] }> {
    return apiRequest('/api/ai/reschedule/suggest', { method: 'POST' });
  },

  async applyReschedule(
    items: { task_id: number; new_due_date: string; new_due_time?: string | null }[]
  ): Promise<{ updated: number }> {
    return apiRequest('/api/ai/reschedule/apply', {
      method: 'POST',
      body: JSON.stringify({ items }),
    });
  },

  async coachHistory(): Promise<{ ai_configured: boolean; provider: string; messages: CoachMessage[] }> {
    return apiRequest('/api/ai/coach/history');
  },

  async coachChat(message: string): Promise<{ user_message: CoachMessage; assistant_message: CoachMessage }> {
    return apiRequest('/api/ai/coach/chat', {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  },

  async clearCoachHistory(): Promise<void> {
    await apiRequest('/api/ai/coach/history', { method: 'DELETE' });
  },

  async parseVoice(transcript: string): Promise<VoiceParsedTask> {
    return apiRequest<VoiceParsedTask>('/api/ai/voice-parse', {
      method: 'POST',
      body: JSON.stringify({ transcript }),
    });
  },
};
