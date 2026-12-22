import React, { useCallback, useEffect, useState } from 'react';
import { Download, Plus } from 'lucide-react';
import { useTasks } from '../context/TaskContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { taskService } from '../services/taskService';
import { Button } from '../components/ui';
import { TaskCard } from '../components/tasks/TaskCard';
import { TaskFilters } from '../components/tasks/TaskFilters';
import { EmptyState, ErrorBanner, LoadingState } from '../components/common/Common';
import { getTodayISO } from '../lib/utils';
import type { Task } from '../types';

interface TaskListPageProps {
  view: 'all' | 'today' | 'upcoming' | 'completed' | 'overdue';
  title: string;
  subtitle: string;
  emptyTitle: string;
  emptyDescription: string;
  defaultDateOnCreate?: string | null;
}

export function TaskListPage({
  view,
  title,
  subtitle,
  emptyTitle,
  emptyDescription,
  defaultDateOnCreate = null,
}: TaskListPageProps) {
  const { refreshKey, triggerRefresh, categories, openCreateModal, openEditModal, requestDeleteTask } = useTasks();
  const { addToast } = useToast();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('all');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [dueDateFrom, setDueDateFrom] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  const loadTasks = useCallback(async () => {
    setError('');
    try {
      const data = await taskService.list({
        view: view === 'all' ? undefined : view,
        search: debouncedSearch,
        priority,
        status: view === 'all' ? status : undefined,
        category,
        due_date_from: dueDateFrom || undefined,
      });
      setTasks(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tasks.');
    } finally {
      setLoading(false);
    }
  }, [view, debouncedSearch, priority, status, category, dueDateFrom]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks, refreshKey]);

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
      addToast('error', 'Update failed', err instanceof Error ? err.message : undefined);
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

  const handleExport = async () => {
    try {
      await taskService.exportCsv();
      addToast('success', 'Export complete', 'Downloaded your tasks as CSV.');
    } catch (err) {
      addToast('error', 'Export failed', err instanceof Error ? err.message : undefined);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setPriority('all');
    setStatus('all');
    setCategory('all');
    setDueDateFrom('');
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[var(--text)]">{title}</h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          {view === 'all' && (
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          )}
          <Button
            size="sm"
            onClick={() => openCreateModal(defaultDateOnCreate === 'today' ? getTodayISO() : defaultDateOnCreate)}
          >
            <Plus className="h-4 w-4" />
            Add Task
          </Button>
        </div>
      </div>

      <TaskFilters
        search={search}
        onSearchChange={setSearch}
        priority={priority}
        onPriorityChange={setPriority}
        status={status}
        onStatusChange={setStatus}
        category={category}
        onCategoryChange={setCategory}
        categories={categories}
        dueDateFrom={dueDateFrom}
        onDueDateFromChange={view === 'all' || view === 'upcoming' ? setDueDateFrom : undefined}
        onClear={clearFilters}
        showStatus={view === 'all'}
      />

      {loading ? (
        <LoadingState label="Loading tasks..." />
      ) : error ? (
        <ErrorBanner message={error} onRetry={loadTasks} />
      ) : tasks.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          actionLabel="Create Task"
          onAction={() => openCreateModal(defaultDateOnCreate === 'today' ? getTodayISO() : defaultDateOnCreate)}
        />
      ) : (
        <div className="space-y-2.5">
          <p className="px-1 text-xs font-medium text-[var(--text-muted)]">
            Showing {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
          </p>
          {tasks.map((task) => (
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
  );
}
