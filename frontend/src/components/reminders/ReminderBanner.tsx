import React from 'react';
import { BellRing, Clock, X } from 'lucide-react';
import { Button } from '../ui';
import { useTasks } from '../../context/TaskContext';

export function ReminderBanner() {
  const { activeReminders, snoozeNotification, dismissNotification } = useTasks();
  if (activeReminders.length === 0) return null;

  const top = activeReminders[0];

  return (
    <div className="animate-fade-in flex flex-col gap-3 rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-white">
          <BellRing className="h-4.5 w-4.5" />
        </div>
        <div>
          <p className="text-sm font-semibold text-[var(--text)]">{top.title}</p>
          <p className="text-xs text-[var(--text-secondary)]">
            {top.body}
            {activeReminders.length > 1 && ` (+${activeReminders.length - 1} more)`}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <Button variant="secondary" size="sm" onClick={() => snoozeNotification(top.id, 10)}>
          <Clock className="h-3.5 w-3.5" />
          Snooze 10m
        </Button>
        <Button variant="outline" size="sm" onClick={() => snoozeNotification(top.id, 30)}>
          30m
        </Button>
        <Button variant="ghost" size="sm" onClick={() => dismissNotification(top.id)}>
          <X className="h-3.5 w-3.5" />
          Dismiss
        </Button>
      </div>
    </div>
  );
}
