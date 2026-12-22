import React, { useEffect, useState } from 'react';
import { Bell, Plus, Trash2 } from 'lucide-react';
import { Button, Modal } from '../ui';
import { useTasks } from '../../context/TaskContext';
import { useToast } from '../../context/ToastContext';
import { taskService } from '../../services/taskService';
import { getTodayISO } from '../../lib/utils';
import type { Priority, RecurrenceType, TaskStatus } from '../../types';

export function TaskModal() {
  const {
    isCreateOpen,
    editingTask,
    defaultDueDate,
    closeModal,
    categories,
    triggerRefresh,
  } = useTasks();
  const { addToast } = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Work');
  const [priority, setPriority] = useState<Priority>('medium');
  const [status, setStatus] = useState<TaskStatus>('pending');
  const [dueDate, setDueDate] = useState(getTodayISO());
  const [dueTime, setDueTime] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceType, setRecurrenceType] = useState<RecurrenceType>('daily');
  const [reminderTime, setReminderTime] = useState('');
  const [subtaskInput, setSubtaskInput] = useState('');
  const [subtasks, setSubtasks] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isCreateOpen) return;
    setError('');
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description || '');
      setCategory(editingTask.category);
      setPriority(editingTask.priority);
      setStatus(editingTask.status);
      setDueDate(editingTask.due_date || '');
      setDueTime(editingTask.due_time || '');
      setIsRecurring(editingTask.is_recurring);
      setRecurrenceType(editingTask.recurrence_type || 'daily');
      const activeRem = editingTask.reminders.find((r) => !r.is_sent);
      setReminderTime(activeRem ? activeRem.reminder_time.slice(0, 16) : '');
      setSubtasks([]);
      setSubtaskInput('');
    } else {
      setTitle('');
      setDescription('');
      setCategory(categories[0] || 'Work');
      setPriority('medium');
      setStatus('pending');
      setDueDate(defaultDueDate ?? getTodayISO());
      setDueTime('');
      setIsRecurring(false);
      setRecurrenceType('daily');
      setReminderTime('');
      setSubtasks([]);
      setSubtaskInput('');
    }
  }, [isCreateOpen, editingTask, defaultDueDate, categories]);

  const handleAddSubtask = async () => {
    const trimmed = subtaskInput.trim();
    if (!trimmed) return;
    if (editingTask) {
      try {
        await taskService.addSubtask(editingTask.id, trimmed);
        editingTask.subtasks.push({
          id: Date.now(),
          task_id: editingTask.id,
          title: trimmed,
          is_completed: false,
          position: editingTask.subtasks.length,
          created_at: new Date().toISOString(),
        });
        setSubtaskInput('');
        triggerRefresh();
      } catch (err) {
        addToast('error', 'Failed to add subtask', err instanceof Error ? err.message : undefined);
      }
    } else {
      setSubtasks((prev) => [...prev, trimmed]);
      setSubtaskInput('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Task title is required.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        category: category.trim() || 'Personal',
        priority,
        status,
        due_date: dueDate || null,
        due_time: dueTime || null,
        is_recurring: isRecurring,
        recurrence_type: isRecurring ? recurrenceType : null,
        reminder_time: reminderTime ? `${reminderTime}:00` : null,
      };

      if (editingTask) {
        await taskService.update(editingTask.id, payload);
        addToast('success', 'Task updated', `"${payload.title}" saved.`);
      } else {
        await taskService.create({ ...payload, subtasks });
        addToast('success', 'Task created', `"${payload.title}" added to your list.`);
      }
      triggerRefresh();
      closeModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={isCreateOpen}
      onClose={closeModal}
      title={editingTask ? 'Edit Task' : 'Create New Task'}
      description={editingTask ? 'Update task details, schedule, and reminders.' : 'Add a task with due date, priority, subtasks, and reminders.'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
            Title <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Prepare Q4 product roadmap review"
            className="tf-input h-10 w-full px-3 text-sm"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
            Description
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add context, links, or notes..."
            className="tf-input w-full px-3 py-2 text-sm resize-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Priority
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
              className="tf-input h-9 w-full px-2.5 text-sm"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="tf-input h-9 w-full px-2.5 text-sm"
            >
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Category
            </label>
            <input
              list="taskflow-categories"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="tf-input h-9 w-full px-2.5 text-sm"
              placeholder="Work"
            />
            <datalist id="taskflow-categories">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Due Date
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="tf-input h-9 w-full px-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Due Time
            </label>
            <input
              type="time"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              className="tf-input h-9 w-full px-2.5 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
              <Bell className="h-3.5 w-3.5 text-[var(--accent)]" />
              Custom Reminder
            </label>
            <input
              type="datetime-local"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              className="tf-input h-9 w-full px-2.5 text-sm"
            />
          </div>

          <div className="flex flex-col justify-end">
            <label className="mb-2 flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-[var(--accent)]"
              />
              Recurring task
            </label>
            {isRecurring && (
              <select
                value={recurrenceType}
                onChange={(e) => setRecurrenceType(e.target.value as RecurrenceType)}
                className="tf-input h-9 w-full px-2.5 text-sm"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
            Subtasks
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={subtaskInput}
              onChange={(e) => setSubtaskInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSubtask();
                }
              }}
              placeholder="Add a subtask and press Enter..."
              className="tf-input h-9 flex-1 px-3 text-sm"
            />
            <Button variant="secondary" size="sm" onClick={handleAddSubtask} className="h-9 px-3">
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          {!editingTask && subtasks.length > 0 && (
            <ul className="mt-2 space-y-1.5">
              {subtasks.map((s, idx) => (
                <li
                  key={idx}
                  className="flex items-center justify-between rounded-lg bg-[var(--surface-muted)] px-3 py-1.5 text-xs text-[var(--text)]"
                >
                  <span>{s}</span>
                  <button
                    type="button"
                    onClick={() => setSubtasks((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-[var(--text-muted)] hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {editingTask && editingTask.subtasks.length > 0 && (
            <ul className="mt-2 space-y-1.5">
              {editingTask.subtasks.map((s) => (
                <li
                  key={s.id}
                  className="flex items-center justify-between rounded-lg bg-[var(--surface-muted)] px-3 py-1.5 text-xs text-[var(--text)]"
                >
                  <span className={s.is_completed ? 'line-through text-[var(--text-muted)]' : ''}>
                    {s.title}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--border)] pt-4">
          <Button variant="ghost" onClick={closeModal}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
