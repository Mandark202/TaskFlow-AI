import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useTasks } from '../context/TaskContext';
import { useToast } from '../context/ToastContext';
import { taskService } from '../services/taskService';
import { Button } from '../components/ui';
import { TaskCard } from '../components/tasks/TaskCard';
import { ErrorBanner, LoadingState } from '../components/common/Common';
import { cn, getTodayISO } from '../lib/utils';
import type { Task } from '../types';

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function CalendarPage() {
  const { refreshKey, triggerRefresh, openCreateModal, openEditModal, requestDeleteTask } = useTasks();
  const { addToast } = useToast();

  const [mode, setMode] = useState<'month' | 'week'>('month');
  const [cursor, setCursor] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTasks = useCallback(async () => {
    setError('');
    try {
      const data = await taskService.list();
      setTasks(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load calendar tasks.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks, refreshKey]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    tasks.forEach((t) => {
      if (!t.due_date) return;
      const list = map.get(t.due_date) || [];
      list.push(t);
      map.set(t.due_date, list);
    });
    return map;
  }, [tasks]);

  const cells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    if (mode === 'week') {
      const start = new Date(cursor);
      const day = start.getDay();
      start.setDate(start.getDate() - day);
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return { date: d, iso: toISODate(d), inMonth: true };
      });
    }
    const first = new Date(year, month, 1);
    const startOffset = first.getDay();
    const gridStart = new Date(year, month, 1 - startOffset);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      return { date: d, iso: toISODate(d), inMonth: d.getMonth() === month };
    });
  }, [cursor, mode]);

  const shift = (dir: -1 | 1) => {
    const next = new Date(cursor);
    if (mode === 'month') {
      next.setMonth(next.getMonth() + dir);
    } else {
      next.setDate(next.getDate() + dir * 7);
    }
    setCursor(next);
  };

  const todayISO = getTodayISO();
  const selectedTasks = tasksByDate.get(selectedDate) || [];

  const handleToggleComplete = async (task: Task) => {
    try {
      await taskService.toggleComplete(task.id);
      triggerRefresh();
    } catch {
      addToast('error', 'Failed to update task');
    }
  };

  if (loading) return <LoadingState label="Loading calendar..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadTasks} />;

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[var(--text)]">
            {cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          </h2>
          <p className="text-sm text-[var(--text-muted)]">
            Visualize and schedule your tasks across {mode === 'month' ? 'the month' : 'the week'}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface)] p-0.5">
            <button
              type="button"
              onClick={() => setMode('month')}
              className={cn(
                'rounded-lg px-3 py-1 text-xs font-medium cursor-pointer transition-colors',
                mode === 'month' ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)]'
              )}
            >
              Month
            </button>
            <button
              type="button"
              onClick={() => setMode('week')}
              className={cn(
                'rounded-lg px-3 py-1 text-xs font-medium cursor-pointer transition-colors',
                mode === 'week' ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)]'
              )}
            >
              Week
            </button>
          </div>

          <Button variant="outline" size="sm" onClick={() => { setCursor(new Date()); setSelectedDate(todayISO); }}>
            Today
          </Button>
          <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => shift(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => shift(1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Calendar Grid */}
        <div className="tf-card overflow-hidden lg:col-span-2">
          <div className="grid grid-cols-7 border-b border-[var(--border)] bg-[var(--surface-muted)]">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-2 text-center text-[11px] font-semibold text-[var(--text-muted)]">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {cells.map((cell) => {
              const dayTasks = tasksByDate.get(cell.iso) || [];
              const isToday = cell.iso === todayISO;
              const isSelected = cell.iso === selectedDate;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.iso)}
                  className={cn(
                    'flex flex-col items-start border-b border-r border-[var(--border)] p-2 text-left transition-colors hover:bg-[var(--surface-muted)] cursor-pointer',
                    mode === 'week' ? 'min-h-[180px]' : 'min-h-[82px]',
                    !cell.inMonth && 'opacity-40',
                    isSelected && 'bg-[var(--accent-soft)]'
                  )}
                >
                  <span
                    className={cn(
                      'flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium',
                      isToday ? 'bg-[var(--accent)] text-white' : 'text-[var(--text)]'
                    )}
                  >
                    {cell.date.getDate()}
                  </span>

                  <div className="mt-1.5 w-full space-y-1">
                    {dayTasks.slice(0, mode === 'week' ? 6 : 2).map((t) => (
                      <div
                        key={t.id}
                        className={cn(
                          'truncate rounded px-1.5 py-0.5 text-[10px] font-medium',
                          t.status === 'completed'
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 line-through'
                            : t.status === 'overdue'
                            ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                            : 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        )}
                      >
                        {t.title}
                      </div>
                    ))}
                    {dayTasks.length > (mode === 'week' ? 6 : 2) && (
                      <span className="block px-1 text-[10px] text-[var(--text-muted)]">
                        +{dayTasks.length - (mode === 'week' ? 6 : 2)} more
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Agenda */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text)]">
                {new Date(`${selectedDate}T00:00:00`).toLocaleDateString(undefined, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                })}
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {selectedTasks.length} scheduled {selectedTasks.length === 1 ? 'task' : 'tasks'}
              </p>
            </div>
            <Button size="sm" onClick={() => openCreateModal(selectedDate)}>
              <Plus className="h-3.5 w-3.5" />
              Add
            </Button>
          </div>

          {selectedTasks.length === 0 ? (
            <div className="tf-card p-6 text-center">
              <p className="text-xs text-[var(--text-muted)]">No tasks scheduled for this date.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {selectedTasks.map((t) => (
                <TaskCard
                  key={t.id}
                  task={t}
                  compact
                  onToggleComplete={handleToggleComplete}
                  onEdit={openEditModal}
                  onDelete={requestDeleteTask}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
