import React, { useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Edit3,
  ListChecks,
  Repeat,
  Trash2,
} from 'lucide-react';
import { Badge } from '../ui';
import { cn, formatShortDate, formatTime12h, getPriorityMeta, getStatusMeta } from '../../lib/utils';
import type { Task } from '../../types';

interface TaskCardProps {
  task: Task;
  onToggleComplete: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onToggleSubtask?: (task: Task, subtaskId: number, completed: boolean) => void;
  compact?: boolean;
}

export function TaskCard({
  task,
  onToggleComplete,
  onEdit,
  onDelete,
  onToggleSubtask,
  compact = false,
}: TaskCardProps) {
  const [expanded, setExpanded] = useState(false);
  const isCompleted = task.status === 'completed';
  const isOverdue = task.status === 'overdue';
  const prio = getPriorityMeta(task.priority);
  const statusMeta = getStatusMeta(task.status);
  const doneSubtasks = task.subtasks.filter((s) => s.is_completed).length;
  const activeReminder = task.reminders.find((r) => !r.is_sent && r.notification_enabled);

  const railColor = isCompleted
    ? 'bg-emerald-500'
    : isOverdue
    ? 'bg-rose-500'
    : task.priority === 'high'
    ? 'bg-rose-500'
    : task.priority === 'medium'
    ? 'bg-amber-400'
    : 'bg-cyan-400';

  return (
    <div
      className={cn(
        'tf-card tf-card-interactive group relative overflow-hidden',
        compact ? 'p-3 pl-4' : 'p-4 pl-5',
        isCompleted && 'opacity-70',
        isOverdue && 'border-rose-500/35'
      )}
    >
      {/* Left Luminous Status Rail */}
      <span className={cn('absolute inset-y-2.5 left-1.5 w-0.5 rounded-full opacity-80', railColor)} />

      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => onToggleComplete(task)}
          aria-label={isCompleted ? `Undo complete ${task.title}` : `Complete ${task.title}`}
          className={cn(
            'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-lg border-2 transition-all cursor-pointer',
            isCompleted
              ? 'border-emerald-500 bg-emerald-500 text-white shadow-[0_0_12px_rgba(16,185,129,0.45)]'
              : task.priority === 'high'
              ? 'border-rose-500/70 hover:bg-rose-500/15'
              : task.priority === 'medium'
              ? 'border-amber-400/70 hover:bg-amber-400/15'
              : 'border-[var(--border-strong)] hover:border-[var(--accent-2)]'
          )}
        >
          {isCompleted && <Check className="h-3 w-3 stroke-[3]" />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => onEdit(task)}
              className="min-w-0 text-left cursor-pointer"
            >
              <h4
                className={cn(
                  'text-sm font-medium text-[var(--text)] leading-snug break-words',
                  isCompleted && 'line-through text-[var(--text-muted)]'
                )}
              >
                {task.title}
              </h4>
            </button>

            <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0">
              <button
                type="button"
                onClick={() => onEdit(task)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)] cursor-pointer"
                title="Edit task"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(task)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer"
                title="Delete task"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {!compact && task.description && (
            <p className="mt-1 line-clamp-2 text-xs text-[var(--text-muted)]">
              {task.description}
            </p>
          )}

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <Badge className={prio.className}>
              <span className={cn('h-1.5 w-1.5 rounded-full', prio.dot)} />
              {prio.label}
            </Badge>

            {task.status !== 'pending' && (
              <Badge className={statusMeta.className}>{statusMeta.label}</Badge>
            )}

            <Badge className="border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-secondary)]">
              {task.category}
            </Badge>

            {task.due_date && (
              <span
                className={cn(
                  'font-mono-tech inline-flex items-center gap-1 text-[10px] font-medium px-1',
                  isOverdue ? 'text-rose-500' : 'text-[var(--text-muted)]'
                )}
              >
                <Calendar className="h-3 w-3" />
                {formatShortDate(task.due_date)}
              </span>
            )}

            {task.due_time && (
              <span className="font-mono-tech inline-flex items-center gap-1 text-[10px] text-[var(--text-muted)] px-1">
                <Clock className="h-3 w-3" />
                {formatTime12h(task.due_time)}
              </span>
            )}

            {task.is_recurring && task.recurrence_type && (
              <span className="font-mono-tech inline-flex items-center gap-1 text-[10px] text-[var(--accent-2)] px-1">
                <Repeat className="h-3 w-3" />
                {task.recurrence_type}
              </span>
            )}

            {activeReminder && (
              <span className="inline-flex items-center gap-1 text-[11px] px-1" title="Reminder scheduled">
                <Bell className="h-3 w-3 text-[var(--accent-2)]" />
              </span>
            )}

            {task.subtasks.length > 0 && (
              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                className="font-mono-tech inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                <ListChecks className="h-3 w-3" />
                {doneSubtasks}/{task.subtasks.length}
                {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
              </button>
            )}
          </div>

          {expanded && task.subtasks.length > 0 && (
            <div className="mt-3 space-y-1.5 border-t border-[var(--border)] pt-2.5">
              {task.subtasks.map((sub) => (
                <label
                  key={sub.id}
                  className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer hover:text-[var(--text)]"
                >
                  <input
                    type="checkbox"
                    checked={sub.is_completed}
                    onChange={(e) => onToggleSubtask?.(task, sub.id, e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-[var(--accent)] cursor-pointer"
                  />
                  <span className={cn(sub.is_completed && 'line-through text-[var(--text-muted)]')}>
                    {sub.title}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
