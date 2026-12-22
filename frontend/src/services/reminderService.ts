import { apiRequest } from './api';
import type { NotificationLog, NotificationSettings, Reminder } from '../types';

export const reminderService = {
  async listReminders(): Promise<Reminder[]> {
    return apiRequest<Reminder[]>('/api/reminders');
  },

  async createReminder(task_id: number, reminder_time: string, note?: string): Promise<Reminder> {
    return apiRequest<Reminder>('/api/reminders', {
      method: 'POST',
      body: JSON.stringify({ task_id, reminder_time, notification_enabled: true, note }),
    });
  },

  async snoozeReminder(id: number, minutes = 15): Promise<Reminder> {
    return apiRequest<Reminder>(`/api/reminders/${id}/snooze`, {
      method: 'POST',
      body: JSON.stringify({ minutes }),
    });
  },

  async deleteReminder(id: number): Promise<void> {
    await apiRequest(`/api/reminders/${id}`, { method: 'DELETE' });
  },

  async getSettings(): Promise<NotificationSettings> {
    return apiRequest<NotificationSettings>('/api/reminders/settings');
  },

  async updateSettings(data: Partial<NotificationSettings>): Promise<NotificationSettings> {
    return apiRequest<NotificationSettings>('/api/reminders/settings', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async getPendingNotifications(): Promise<NotificationLog[]> {
    return apiRequest<NotificationLog[]>('/api/reminders/notifications/pending');
  },

  async listNotifications(): Promise<NotificationLog[]> {
    return apiRequest<NotificationLog[]>('/api/reminders/notifications');
  },

  async ackNotification(id: number): Promise<void> {
    await apiRequest(`/api/reminders/notifications/${id}/ack`, { method: 'POST' });
  },

  async snoozeNotification(id: number, minutes = 15): Promise<NotificationLog> {
    return apiRequest<NotificationLog>(`/api/reminders/notifications/${id}/snooze`, {
      method: 'POST',
      body: JSON.stringify({ minutes }),
    });
  },

  async markAllRead(): Promise<void> {
    await apiRequest('/api/reminders/notifications/read-all', { method: 'POST' });
  },

  async sendTest(): Promise<NotificationLog> {
    return apiRequest<NotificationLog>('/api/reminders/notifications/test', { method: 'POST' });
  },
};
