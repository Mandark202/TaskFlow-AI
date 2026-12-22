import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { taskService } from '../services/taskService';
import { reminderService } from '../services/reminderService';
import { notificationService } from '../services/notificationService';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import type { NotificationLog, Task } from '../types';

interface TaskContextValue {
  refreshKey: number;
  triggerRefresh: () => void;
  categories: string[];
  isCreateOpen: boolean;
  editingTask: Task | null;
  defaultDueDate: string | null;
  openCreateModal: (defaultDate?: string | null) => void;
  openEditModal: (task: Task) => void;
  closeModal: () => void;
  deletingTask: Task | null;
  requestDeleteTask: (task: Task) => void;
  cancelDeleteTask: () => void;
  confirmDeleteTask: () => Promise<void>;
  activeReminders: NotificationLog[];
  unreadCount: number;
  refreshNotifications: () => Promise<void>;
  snoozeNotification: (id: number, minutes?: number) => Promise<void>;
  dismissNotification: (id: number) => Promise<void>;
  isSearchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
}

const TaskContext = createContext<TaskContextValue | null>(null);

export function TaskProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [refreshKey, setRefreshKey] = useState(0);
  const [categories, setCategories] = useState<string[]>([
    'Work',
    'Personal',
    'Health',
    'Finance',
    'Learning',
    'Errands',
  ]);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [defaultDueDate, setDefaultDueDate] = useState<string | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [activeReminders, setActiveReminders] = useState<NotificationLog[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isSearchOpen, setSearchOpen] = useState(false);

  const shownIdsRef = useRef<Set<number>>(new Set());

  const triggerRefresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  const loadCategories = useCallback(async () => {
    if (!user) return;
    try {
      const list = await taskService.listCategories();
      setCategories(list);
    } catch {
      // keep defaults
    }
  }, [user]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories, refreshKey]);

  const pollNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const pending = await reminderService.getPendingNotifications();
      setActiveReminders(pending);
      setUnreadCount(pending.length);

      for (const notif of pending) {
        if (!shownIdsRef.current.has(notif.id)) {
          shownIdsRef.current.add(notif.id);
          await notificationService.showBrowserNotification(notif.title, notif.body, {
            notificationId: notif.id,
            taskId: notif.task_id,
            url: notif.type === 'overdue' ? '/overdue' : '/today',
          });
          notificationService.playChime();
        }
      }
    } catch {
      // silently ignore background polling errors
    }
  }, [user]);

  // Register Service Worker & poll due reminders every 30s
  useEffect(() => {
    if (!user) {
      setActiveReminders([]);
      setUnreadCount(0);
      shownIdsRef.current.clear();
      return;
    }

    notificationService.registerServiceWorker();
    pollNotifications();
    const interval = window.setInterval(pollNotifications, 30000);

    const onSwMessage = (event: MessageEvent) => {
      const data = event.data;
      if (data?.type === 'TASKFLOW_NOTIFICATION_ACTION') {
        if (data.action === 'snooze' && data.notificationId) {
          reminderService.snoozeNotification(data.notificationId, 15).then(() => {
            shownIdsRef.current.delete(data.notificationId);
            pollNotifications();
            addToast('info', 'Reminder snoozed', 'We will remind you again in 15 minutes.');
          }).catch(() => {});
        }
      }
    };
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }

    return () => {
      window.clearInterval(interval);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
    };
  }, [user, pollNotifications, addToast]);

  const snoozeNotification = useCallback(
    async (id: number, minutes = 15) => {
      try {
        await reminderService.snoozeNotification(id, minutes);
        shownIdsRef.current.delete(id);
        setActiveReminders((prev) => prev.filter((n) => n.id !== id));
        setUnreadCount((c) => Math.max(0, c - 1));
        addToast('info', 'Reminder snoozed', `We'll remind you again in ${minutes} minutes.`);
      } catch (err) {
        addToast('error', 'Failed to snooze', err instanceof Error ? err.message : undefined);
      }
    },
    [addToast]
  );

  const dismissNotification = useCallback(
    async (id: number) => {
      try {
        await reminderService.ackNotification(id);
        setActiveReminders((prev) => prev.filter((n) => n.id !== id));
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // ignore
      }
    },
    []
  );

  const openCreateModal = useCallback((defaultDate?: string | null) => {
    setEditingTask(null);
    setDefaultDueDate(defaultDate ?? null);
    setIsCreateOpen(true);
  }, []);

  const openEditModal = useCallback((task: Task) => {
    setEditingTask(task);
    setDefaultDueDate(null);
    setIsCreateOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setIsCreateOpen(false);
    setEditingTask(null);
    setDefaultDueDate(null);
  }, []);

  const requestDeleteTask = useCallback((task: Task) => {
    setDeletingTask(task);
  }, []);

  const cancelDeleteTask = useCallback(() => {
    setDeletingTask(null);
  }, []);

  const confirmDeleteTask = useCallback(async () => {
    if (!deletingTask) return;
    const target = deletingTask;
    setDeletingTask(null);
    try {
      await taskService.remove(target.id);
      addToast('success', 'Task deleted', `"${target.title}" was removed.`);
      triggerRefresh();
    } catch (err) {
      addToast('error', 'Delete failed', err instanceof Error ? err.message : undefined);
    }
  }, [deletingTask, addToast, triggerRefresh]);

  return (
    <TaskContext.Provider
      value={{
        refreshKey,
        triggerRefresh,
        categories,
        isCreateOpen,
        editingTask,
        defaultDueDate,
        openCreateModal,
        openEditModal,
        closeModal,
        deletingTask,
        requestDeleteTask,
        cancelDeleteTask,
        confirmDeleteTask,
        activeReminders,
        unreadCount,
        refreshNotifications: pollNotifications,
        snoozeNotification,
        dismissNotification,
        isSearchOpen,
        setSearchOpen,
      }}
    >
      {children}
    </TaskContext.Provider>
  );
}

export function useTasks() {
  const ctx = useContext(TaskContext);
  if (!ctx) throw new Error('useTasks must be used inside TaskProvider');
  return ctx;
}
