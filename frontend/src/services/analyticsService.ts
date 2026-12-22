import { apiRequest } from './api';
import type { AnalyticsOverview, DashboardStats } from '../types';

export const analyticsService = {
  async dashboard(): Promise<DashboardStats> {
    return apiRequest<DashboardStats>('/api/analytics/dashboard');
  },

  async overview(): Promise<AnalyticsOverview> {
    return apiRequest<AnalyticsOverview>('/api/analytics/overview');
  },
};
