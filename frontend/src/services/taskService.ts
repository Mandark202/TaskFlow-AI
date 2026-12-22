import { apiRequest, downloadFile } from './api';
import type { ActivityLog, Subtask, Task, TaskPayload } from '../types';

export interface TaskQueryParams {
  view?: 'all' | 'today' | 'upcoming' | 'completed' | 'overdue' | 'pending';
  search?: string;
  status?: string;
  priority?: string;
  category?: string;
  due_date_from?: string;
  due_date_to?: string;
  sort_by?: 'due_date' | 'priority' | 'created_at' | 'title' | 'status';
  sort_order?: 'asc' | 'desc';
}

export const taskService = {
  async list(params: TaskQueryParams = {}): Promise<Task[]> {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'all') {
        qs.set(k, String(v));
      }
    });
    const query = qs.toString();
    return apiRequest<Task[]>(`/api/tasks${query ? `?${query}` : ''}`);
  },

  async get(id: number): Promise<Task> {
    return apiRequest<Task>(`/api/tasks/${id}`);
  },

  async create(payload: TaskPayload): Promise<Task> {
    return apiRequest<Task>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async update(id: number, payload: Partial<TaskPayload>): Promise<Task> {
    return apiRequest<Task>(`/api/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async toggleComplete(id: number): Promise<Task> {
    return apiRequest<Task>(`/api/tasks/${id}/toggle-complete`, {
      method: 'POST',
    });
  },

  async remove(id: number): Promise<void> {
    await apiRequest(`/api/tasks/${id}`, { method: 'DELETE' });
  },

  async listCategories(): Promise<string[]> {
    return apiRequest<string[]>('/api/tasks/categories');
  },

  async listActivity(limit = 15): Promise<ActivityLog[]> {
    return apiRequest<ActivityLog[]>(`/api/tasks/activity?limit=${limit}`);
  },

  async addSubtask(taskId: number, title: string): Promise<Subtask> {
    return apiRequest<Subtask>(`/api/tasks/${taskId}/subtasks`, {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
  },

  async updateSubtask(taskId: number, subtaskId: number, data: { title?: string; is_completed?: boolean }): Promise<Subtask> {
    return apiRequest<Subtask>(`/api/tasks/${taskId}/subtasks/${subtaskId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async deleteSubtask(taskId: number, subtaskId: number): Promise<void> {
    await apiRequest(`/api/tasks/${taskId}/subtasks/${subtaskId}`, { method: 'DELETE' });
  },

  async exportCsv(): Promise<void> {
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    await downloadFile('/api/tasks/export/csv', `taskflow_tasks_${stamp}.csv`);
  },
};
