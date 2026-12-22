export type Priority = 'low' | 'medium' | 'high';
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'overdue';
export type RecurrenceType = 'daily' | 'weekly' | 'monthly';
export type ThemeMode = 'light' | 'dark' | 'system';

export interface User {
  id: number;
  name: string;
  email: string;
  theme: ThemeMode;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Subtask {
  id: number;
  task_id: number;
  title: string;
  is_completed: boolean;
  position: number;
  created_at: string;
}

export interface Reminder {
  id: number;
  task_id: number;
  task_title?: string | null;
  reminder_time: string;
  notification_enabled: boolean;
  is_sent: boolean;
  note?: string | null;
  created_at: string;
}

export interface Task {
  id: number;
  user_id: number;
  title: string;
  description?: string | null;
  category: string;
  priority: Priority;
  status: TaskStatus;
  due_date?: string | null;
  due_time?: string | null;
  is_recurring: boolean;
  recurrence_type?: RecurrenceType | null;
  estimated_minutes?: number;
  reschedule_count?: number;
  goal_id?: number | null;
  created_at: string;
  updated_at: string;
  completed_at?: string | null;
  subtasks: Subtask[];
  reminders: Reminder[];
}

export interface TaskPayload {
  title: string;
  description?: string | null;
  category: string;
  priority: Priority;
  status?: TaskStatus;
  due_date?: string | null;
  due_time?: string | null;
  is_recurring?: boolean;
  recurrence_type?: RecurrenceType | null;
  subtasks?: string[];
  reminder_time?: string | null;
}

export interface ActivityLog {
  id: number;
  task_id?: number | null;
  action: string;
  message: string;
  created_at: string;
}

export interface DashboardStats {
  total_tasks: number;
  completed_tasks: number;
  pending_tasks: number;
  in_progress_tasks: number;
  overdue_tasks: number;
  today_total: number;
  today_completed: number;
  productivity_percentage: number;
  today_tasks: Task[];
  upcoming_tasks: Task[];
  recent_activity: ActivityLog[];
}

export interface DailyPoint {
  date: string;
  label: string;
  completed: number;
  pending: number;
  created: number;
}

export interface PeriodPoint {
  label: string;
  completed: number;
  total: number;
  completion_rate: number;
}

export interface BreakdownPoint {
  name: string;
  value: number;
}

export interface DayOfWeekPoint {
  day: string;
  completed: number;
}

export interface AnalyticsOverview {
  total_tasks: number;
  completed_tasks: number;
  pending_tasks: number;
  in_progress_tasks: number;
  overdue_tasks: number;
  completion_rate: number;
  current_streak_days: number;
  most_productive_day: string;
  daily_completion: DailyPoint[];
  weekly_productivity: PeriodPoint[];
  monthly_productivity: PeriodPoint[];
  status_breakdown: BreakdownPoint[];
  priority_breakdown: BreakdownPoint[];
  category_breakdown: BreakdownPoint[];
  productive_days: DayOfWeekPoint[];
}

export interface NotificationSettings {
  id: number;
  user_id: number;
  browser_notifications_enabled: boolean;
  daily_reminder_enabled: boolean;
  daily_reminder_time: string;
  morning_summary_enabled: boolean;
  morning_summary_time: string;
  evening_summary_enabled: boolean;
  evening_summary_time: string;
  overdue_alerts_enabled: boolean;
  default_snooze_minutes: number;
  default_lead_minutes: number;
  sound_enabled: boolean;
}

export interface NotificationLog {
  id: number;
  task_id?: number | null;
  reminder_id?: number | null;
  type: string;
  title: string;
  body: string;
  is_delivered: boolean;
  is_read: boolean;
  snoozed_until?: string | null;
  created_at: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}

/* ===== TaskFlow AI Productivity OS Types ===== */

export interface BadgeItem {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlocked: boolean;
  progress: number;
  target: number;
}

export interface WeeklyChallenge {
  id: string;
  title: string;
  description: string;
  current: number;
  target: number;
  reward_xp: number;
  completed: boolean;
}

export interface GardenState {
  score: number;
  stage: number;
  stage_label: string;
  trees: number;
  flowers: number;
  crystals: number;
  today_watered: boolean;
  next_stage_at: number;
}

export interface GamificationSnapshot {
  total_xp: number;
  xp_breakdown: { tasks: number; focus: number; reflections: number };
  level: number;
  xp_in_level: number;
  xp_needed_for_next: number;
  level_progress_pct: number;
  current_streak: number;
  longest_streak: number;
  total_completed_tasks: number;
  today_completed_tasks: number;
  total_focus_minutes: number;
  total_reflections: number;
  badges: BadgeItem[];
  weekly_challenges: WeeklyChallenge[];
  garden: GardenState;
}

export interface HeatmapDay {
  date: string;
  completed: number;
  focus_minutes: number;
  level: number;
}

export interface HeatmapData {
  start_date: string;
  end_date: string;
  total_completed: number;
  total_focus_minutes: number;
  active_days: number;
  best_day_count: number;
  days: HeatmapDay[];
}

export interface FocusSessionRecord {
  id: number;
  task_id?: number | null;
  task_title?: string | null;
  mode: string;
  duration_minutes: number;
  completed: boolean;
  notes?: string | null;
  completed_at?: string | null;
}

export interface FocusSessionsResponse {
  stats: {
    total_sessions: number;
    today_minutes: number;
    week_minutes: number;
    total_minutes: number;
  };
  sessions: FocusSessionRecord[];
}

export interface DailyReflectionRecord {
  id: number;
  reflection_date: string;
  mood: 'energized' | 'good' | 'neutral' | 'tired' | 'stressed';
  wins: string;
  blockers: string;
  tomorrow_plan: string;
  completed_count: number;
  pending_count: number;
  updated_at?: string | null;
}

export interface GoalMilestone {
  id: number;
  title: string;
  horizon: 'monthly' | 'weekly' | 'daily';
  due_date?: string | null;
  is_completed: boolean;
  task_id?: number | null;
}

export interface GoalRecord {
  id: number;
  title: string;
  description?: string | null;
  category: string;
  target_date?: string | null;
  status: string;
  milestones: GoalMilestone[];
}

export interface MorningBriefing {
  date: string;
  greeting_name: string;
  pending_today: number;
  completed_today: number;
  overdue_count: number;
  estimated_focus_minutes: number;
  current_streak: number;
  level: number;
  total_xp: number;
  top_priorities: {
    id: number;
    title: string;
    priority: Priority;
    status: TaskStatus;
    due_time?: string | null;
    estimated_minutes: number;
  }[];
  ai_provider: string;
}

export interface PlanBlock {
  task_id: number;
  title: string;
  category: string;
  priority: Priority;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  reason: string;
}

export interface DailyPlanResponse {
  date: string;
  total_planned_minutes: number;
  blocks: PlanBlock[];
  deferred: {
    task_id: number;
    title: string;
    priority: Priority;
    estimated_minutes: number;
    reason: string;
  }[];
  mode: string;
  ai_summary?: string | null;
}

export interface RescheduleSuggestion {
  task_id: number;
  title: string;
  priority: Priority;
  category: string;
  current_due_date?: string | null;
  current_due_time?: string | null;
  suggested_due_date: string;
  suggested_due_time: string;
  reason: string;
}

export interface ProcrastinationInsights {
  flagged_tasks: {
    task_id: number;
    title: string;
    category: string;
    priority: Priority;
    due_date?: string | null;
    estimated_minutes: number;
    reschedule_count: number;
    days_overdue: number;
    risk_score: number;
    reason: string;
    recommendation: string;
  }[];
  total_flagged: number;
  total_reschedules: number;
  top_delayed_category?: string | null;
  overall_insight: string;
}

export interface CoachMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  provider: string;
  created_at: string;
}

export interface VoiceParsedTask {
  title: string;
  description?: string;
  category: string;
  priority: Priority;
  due_date?: string | null;
  due_time?: string | null;
  estimated_minutes?: number;
  reminder_time?: string | null;
  mode: string;
}
