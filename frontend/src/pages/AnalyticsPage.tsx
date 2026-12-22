import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Award, CheckCircle2, Flame, Target } from 'lucide-react';
import { useTasks } from '../context/TaskContext';
import { useTheme } from '../context/ThemeContext';
import { analyticsService } from '../services/analyticsService';
import { osService } from '../services/osService';
import { ProductivityHeatmap } from '../components/os/ProductivityHeatmap';
import { ErrorBanner, LoadingState } from '../components/common/Common';
import type { AnalyticsOverview, HeatmapData, ProcrastinationInsights } from '../types';

const STATUS_COLORS = ['#10b981', '#94a3b8', '#6366f1', '#ef4444'];
const PRIORITY_COLORS = ['#ef4444', '#f59e0b', '#10b981'];

export function AnalyticsPage() {
  const { refreshKey } = useTasks();
  const { resolvedTheme } = useTheme();
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [insights, setInsights] = useState<ProcrastinationInsights | null>(null);
  const [heatmap, setHeatmap] = useState<HeatmapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [res, proc, hm] = await Promise.all([
        analyticsService.overview(),
        osService.procrastination(),
        osService.heatmap(182),
      ]);
      setData(res);
      setInsights(proc);
      setHeatmap(hm);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  if (loading) return <LoadingState label="Calculating productivity insights..." />;
  if (error && !data) return <ErrorBanner message={error} onRetry={load} />;
  if (!data) return null;

  const axisColor = resolvedTheme === 'dark' ? '#8b96a8' : '#64748b';
  const gridColor = resolvedTheme === 'dark' ? '#232936' : '#e5e7eb';
  const tooltipStyle = {
    backgroundColor: resolvedTheme === 'dark' ? '#171b24' : '#ffffff',
    border: `1px solid ${gridColor}`,
    borderRadius: '10px',
    fontSize: '12px',
    color: resolvedTheme === 'dark' ? '#f1f5f9' : '#0f172a',
  };

  const statusData = data.status_breakdown.filter((s) => s.value > 0);
  const prioData = data.priority_breakdown.filter((p) => p.value > 0);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[var(--text)]">Analytics</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Live productivity metrics computed directly from your tasks.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="tf-card p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Completion Rate</span>
            <Target className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--text)]">{data.completion_rate.toFixed(1)}%</p>
        </div>

        <div className="tf-card p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Tasks Completed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--text)]">{data.completed_tasks}</p>
        </div>

        <div className="tf-card p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Current Streak</span>
            <Flame className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--text)]">
            {data.current_streak_days} {data.current_streak_days === 1 ? 'day' : 'days'}
          </p>
        </div>

        <div className="tf-card p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Most Productive Day</span>
            <Award className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--text)]">{data.most_productive_day}</p>
        </div>
      </div>

      {/* Heatmap */}
      {heatmap && <ProductivityHeatmap data={heatmap} />}

      {/* Procrastination Insights */}
      {insights && (
        <div className="tf-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4.5 w-4.5 text-amber-500" />
              <h3 className="font-display text-sm font-semibold text-[var(--text)]">
                Procrastination Insights
              </h3>
            </div>
            <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
              {insights.total_flagged} flagged · {insights.total_reschedules} total reschedules
            </span>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">{insights.overall_insight}</p>

          {insights.flagged_tasks.length > 0 && (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {insights.flagged_tasks.slice(0, 6).map((item) => (
                <div
                  key={item.task_id}
                  className="rounded-xl border border-amber-500/20 bg-[var(--surface-muted)] p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text)] truncate">{item.title}</span>
                    <span className="font-mono-tech text-[10px] text-amber-500 shrink-0">{item.reason}</span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)]">{item.recommendation}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Daily Completion */}
        <div className="tf-card p-5">
          <h3 className="text-sm font-semibold text-[var(--text)]">Daily Task Completion (Last 14 Days)</h3>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">Completed vs. pending tasks due each day</p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.daily_completion}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: axisColor }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="completed" name="Completed" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pending" name="Pending" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Status Distribution */}
        <div className="tf-card p-5">
          <h3 className="text-sm font-semibold text-[var(--text)]">Completed vs. Pending Breakdown</h3>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">Current status of all tasks</p>
          <div className="mt-4 h-64 w-full">
            {statusData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
                Create tasks to see status breakdown.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={86}
                    paddingAngle={3}
                  >
                    {statusData.map((_, idx) => (
                      <Cell key={idx} fill={STATUS_COLORS[idx % STATUS_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Weekly Productivity */}
        <div className="tf-card p-5">
          <h3 className="text-sm font-semibold text-[var(--text)]">Weekly Productivity</h3>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">Completion rate (%) over the last 6 weeks</p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.weekly_productivity}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: axisColor }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="completion_rate"
                  name="Completion %"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly Productivity */}
        <div className="tf-card p-5">
          <h3 className="text-sm font-semibold text-[var(--text)]">Monthly Productivity</h3>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">Completed tasks per month (last 6 months)</p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthly_productivity}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: axisColor }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="completed" name="Completed" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="total" name="Total" fill="#94a3b8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Most Productive Days */}
        <div className="tf-card p-5">
          <h3 className="text-sm font-semibold text-[var(--text)]">Most Productive Days of Week</h3>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">Total completions grouped by weekday</p>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.productive_days}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: axisColor }} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: axisColor }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="completed" name="Completed" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Priority Mix */}
        <div className="tf-card p-5">
          <h3 className="text-sm font-semibold text-[var(--text)]">Tasks by Priority</h3>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">Distribution of High, Medium, and Low priority tasks</p>
          <div className="mt-4 h-60 w-full">
            {prioData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
                No tasks yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={prioData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    paddingAngle={2}
                  >
                    {prioData.map((_, idx) => (
                      <Cell key={idx} fill={PRIORITY_COLORS[idx % PRIORITY_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
