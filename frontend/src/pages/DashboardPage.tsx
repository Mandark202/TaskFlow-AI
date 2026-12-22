import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Command,
  ListTodo,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTasks } from '../context/TaskContext';
import { useToast } from '../context/ToastContext';
import { analyticsService } from '../services/analyticsService';
import { osService } from '../services/osService';
import { taskService } from '../services/taskService';
import { Button } from '../components/ui';
import { TaskCard } from '../components/tasks/TaskCard';
import { ProductivityHeatmap } from '../components/os/ProductivityHeatmap';
import { EmptyState, ErrorBanner, LoadingState } from '../components/common/Common';
import {
  formatLongDate,
  formatRelativeTime,
  formatShortDate,
  formatTime12h,
  getGreeting,
  getTodayISO,
} from '../lib/utils';
import type { DashboardStats, HeatmapData, MorningBriefing, Task } from '../types';

function ProductivityRing({ percentage }: { percentage: number }) {
  const clamped = Math.max(0, Math.min(100, percentage));
  const size = 128;
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="tfRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--accent)" />
            <stop offset="100%" stopColor="var(--accent-2)" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#tfRingGrad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-2xl font-bold text-[var(--text)]">
          {clamped.toFixed(0)}%
        </span>
        <span className="font-mono-tech text-[9px] uppercase tracking-[0.18em] text-[var(--text-muted)]">
          Done
        </span>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const { refreshKey, triggerRefresh, openCreateModal, openEditModal, requestDeleteTask, setSearchOpen } = useTasks();
  const { addToast } = useToast();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [briefing, setBriefing] = useState<MorningBriefing | null>(null);
  const [heatmap, setHeatmap] = useState<HeatmapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [data, br, hm] = await Promise.all([
        analyticsService.dashboard(),
        osService.morningBriefing(),
        osService.heatmap(182),
      ]);
      setStats(data);
      setBriefing(br);
      setHeatmap(hm);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handleToggleComplete = async (task: Task) => {
    try {
      await taskService.toggleComplete(task.id);
      addToast(
        'success',
        task.status === 'completed' ? 'Task reopened' : 'Task completed',
        `"${task.title}"`
      );
      triggerRefresh();
    } catch (err) {
      addToast('error', 'Action failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleToggleSubtask = async (task: Task, subtaskId: number, completed: boolean) => {
    try {
      await taskService.updateSubtask(task.id, subtaskId, { is_completed: completed });
      triggerRefresh();
    } catch {
      addToast('error', 'Failed to update subtask');
    }
  };

  if (loading) return <LoadingState label="Initializing command center..." />;
  if (error && !stats) return <ErrorBanner message={error} onRetry={load} />;
  if (!stats) return null;

  const firstName = user?.name?.split(' ')[0] || 'there';

  const statCards = [
    {
      label: 'Total Tasks',
      code: 'TOTAL',
      value: stats.total_tasks,
      icon: ListTodo,
      color: 'text-[var(--accent-2)] bg-[var(--accent-soft)]',
      to: '/tasks',
    },
    {
      label: 'Completed',
      code: 'DONE',
      value: stats.completed_tasks,
      icon: CheckCircle2,
      color: 'text-emerald-500 bg-emerald-500/10',
      to: '/completed',
    },
    {
      label: 'Pending',
      code: 'ACTIVE',
      value: stats.pending_tasks + stats.in_progress_tasks,
      icon: Clock,
      color: 'text-amber-500 bg-amber-500/10',
      to: '/tasks',
    },
    {
      label: 'Overdue',
      code: 'ALERT',
      value: stats.overdue_tasks,
      icon: AlertCircle,
      color: 'text-rose-500 bg-rose-500/10',
      to: '/overdue',
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Futuristic Command Hero */}
      <div className="tf-card relative overflow-hidden p-6">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[var(--accent-soft)] blur-3xl" />
        <div className="pointer-events-none absolute -left-16 -bottom-16 h-48 w-48 rounded-full bg-cyan-500/10 blur-3xl" />

        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-1">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-2)]" />
              <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-2)]">
                {formatLongDate()}
              </span>
            </div>

            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl">
                {getGreeting()}, <span className="tf-accent-text">{firstName}</span>
              </h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                {stats.today_total > 0
                  ? `${stats.today_completed} of ${stats.today_total} tasks scheduled for today completed.`
                  : `${stats.completed_tasks} of ${stats.total_tasks} overall tasks completed.`}
                {stats.overdue_tasks > 0 && (
                  <span className="ml-1 font-medium text-rose-500">
                    {stats.overdue_tasks} overdue need attention.
                  </span>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => openCreateModal(getTodayISO())}
                className="tf-brand-orb inline-flex h-9 items-center gap-2 rounded-xl px-4 text-xs font-semibold text-white transition-transform hover:brightness-110 active:scale-[0.98] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Add Today&apos;s Task
              </button>
              <Button variant="outline" size="sm" onClick={() => setSearchOpen(true)}>
                <Command className="h-3.5 w-3.5 text-[var(--accent-2)]" />
                Quick Command
              </Button>
              {briefing && (
                <Link
                  to="/garden"
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-muted)] px-3 py-1.5 font-mono-tech text-[11px] font-semibold text-[var(--text)] hover:bg-[var(--accent-soft)] transition-colors"
                >
                  LVL {briefing.level} · {briefing.total_xp} XP · 🔥 {briefing.current_streak}d
                </Link>
              )}
            </div>
          </div>

          <ProductivityRing percentage={stats.productivity_percentage} />
        </div>
      </div>

      {/* Telemetry KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="tf-card tf-card-interactive p-4"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  {card.code}
                </span>
                <div className={`flex h-8 w-8 items-center justify-center rounded-xl ${card.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="font-display mt-3 text-3xl font-bold tracking-tight text-[var(--text)]">
                {card.value}
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">{card.label}</p>
            </Link>
          );
        })}
      </div>

      {/* Productivity Heatmap */}
      {heatmap && <ProductivityHeatmap data={heatmap} />}

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Today's Tasks */}
        <div className="space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold tracking-tight text-[var(--text)]">
              Today&apos;s Queue{' '}
              <span className="font-mono-tech ml-1 text-xs font-medium text-[var(--accent-2)]">
                [{stats.today_tasks.length}]
              </span>
            </h3>
            <Link
              to="/today"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-2)] hover:underline"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {stats.today_tasks.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="Today's queue is clear"
              description="Add a task for today to keep track of your priorities and receive timely reminders."
              actionLabel="Add today's task"
              onAction={() => openCreateModal(getTodayISO())}
            />
          ) : (
            <div className="space-y-2.5">
              {stats.today_tasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onToggleComplete={handleToggleComplete}
                  onEdit={openEditModal}
                  onDelete={requestDeleteTask}
                  onToggleSubtask={handleToggleSubtask}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Column */}
        <div className="space-y-5">
          {/* Upcoming Deadlines */}
          <div className="tf-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-[var(--accent-2)]" />
                <h3 className="font-display text-sm font-semibold text-[var(--text)]">Upcoming</h3>
              </div>
              <Link to="/upcoming" className="text-xs font-medium text-[var(--accent-2)] hover:underline">
                All
              </Link>
            </div>
            {stats.upcoming_tasks.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--text-muted)]">
                No upcoming deadlines.
              </p>
            ) : (
              <ul className="space-y-2">
                {stats.upcoming_tasks.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => openEditModal(t)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-transparent p-2 text-left transition-all hover:border-[var(--border)] hover:bg-[var(--surface-muted)] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-[var(--text)]">{t.title}</p>
                        <p className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                          {formatShortDate(t.due_date)}
                          {t.due_time ? ` · ${formatTime12h(t.due_time)}` : ''}
                        </p>
                      </div>
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          t.priority === 'high'
                            ? 'bg-rose-500'
                            : t.priority === 'medium'
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                      />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Activity Stream */}
          <div className="tf-card p-4">
            <div className="mb-3 flex items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--accent-2)]" />
              <h3 className="font-display text-sm font-semibold text-[var(--text)]">Activity Stream</h3>
            </div>
            {stats.recent_activity.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--text-muted)]">
                Activity will stream here as you manage tasks.
              </p>
            ) : (
              <ul className="space-y-3">
                {stats.recent_activity.map((item) => (
                  <li key={item.id} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-2)]" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-[var(--text-secondary)] leading-snug">
                        {item.message}
                      </p>
                      <p className="font-mono-tech mt-0.5 text-[10px] text-[var(--text-muted)]">
                        {formatRelativeTime(item.created_at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
