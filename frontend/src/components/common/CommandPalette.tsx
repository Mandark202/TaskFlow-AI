import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  BellRing,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  Download,
  LayoutDashboard,
  ListTodo,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import { useTasks } from '../../context/TaskContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { taskService } from '../../services/taskService';
import { reminderService } from '../../services/reminderService';
import { cn } from '../../lib/utils';

interface CommandItem {
  id: string;
  label: string;
  section: string;
  shortcut?: string;
  icon: React.ComponentType<{ className?: string }>;
  action: () => void | Promise<void>;
}

export function CommandPalette() {
  const { isSearchOpen, setSearchOpen, openCreateModal, refreshNotifications } = useTasks();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const commands: CommandItem[] = useMemo(
    () => [
      {
        id: 'new-task',
        label: 'Create new task',
        section: 'Quick Actions',
        shortcut: 'N',
        icon: Plus,
        action: () => openCreateModal(),
      },
      {
        id: 'toggle-theme',
        label: `Switch to ${resolvedTheme === 'dark' ? 'Light' : 'Dark'} Mode`,
        section: 'Quick Actions',
        icon: resolvedTheme === 'dark' ? Sun : Moon,
        action: () => toggleTheme(),
      },
      {
        id: 'test-notif',
        label: 'Send test browser notification',
        section: 'Quick Actions',
        icon: BellRing,
        action: async () => {
          await reminderService.sendTest();
          await refreshNotifications();
          addToast('success', 'Test notification triggered');
        },
      },
      {
        id: 'export-csv',
        label: 'Export all tasks as CSV',
        section: 'Quick Actions',
        icon: Download,
        action: async () => {
          await taskService.exportCsv();
          addToast('success', 'CSV exported');
        },
      },
      { id: 'nav-dash', label: 'Go to Dashboard', section: 'Navigation', icon: LayoutDashboard, action: () => navigate('/') },
      { id: 'nav-tasks', label: 'Go to My Tasks', section: 'Navigation', icon: ListTodo, action: () => navigate('/tasks') },
      { id: 'nav-today', label: 'Go to Today', section: 'Navigation', icon: CheckSquare, action: () => navigate('/today') },
      { id: 'nav-upcoming', label: 'Go to Upcoming', section: 'Navigation', icon: CalendarClock, action: () => navigate('/upcoming') },
      { id: 'nav-completed', label: 'Go to Completed', section: 'Navigation', icon: CheckCircle2, action: () => navigate('/completed') },
      { id: 'nav-overdue', label: 'Go to Overdue', section: 'Navigation', icon: AlertCircle, action: () => navigate('/overdue') },
      { id: 'nav-calendar', label: 'Go to Calendar', section: 'Navigation', icon: CalendarDays, action: () => navigate('/calendar') },
      { id: 'nav-analytics', label: 'Go to Analytics', section: 'Navigation', icon: BarChart3, action: () => navigate('/analytics') },
      { id: 'nav-settings', label: 'Go to Settings', section: 'Navigation', icon: Settings, action: () => navigate('/settings') },
    ],
    [resolvedTheme, toggleTheme, openCreateModal, navigate, refreshNotifications, addToast]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) => c.label.toLowerCase().includes(q) || c.section.toLowerCase().includes(q)
    );
  }, [commands, query]);

  useEffect(() => {
    if (isSearchOpen) {
      setQuery('');
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isSearchOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!isSearchOpen) return null;

  const runItem = async (item: CommandItem) => {
    setSearchOpen(false);
    try {
      await item.action();
    } catch (err) {
      addToast('error', 'Command failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => (filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0));
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault();
      runItem(filtered[selectedIndex]);
    } else if (e.key === 'Escape') {
      setSearchOpen(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center pt-[12vh] px-4">
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-sm"
        onClick={() => setSearchOpen(false)}
      />
      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] backdrop-blur-2xl shadow-2xl animate-fade-in">
        <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3.5">
          <Search className="h-4 w-4 text-[var(--accent-2)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a command or jump anywhere..."
            className="flex-1 bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <kbd className="font-mono-tech rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--text-muted)]">
              No matching commands for &ldquo;{query}&rdquo;
            </p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => runItem(item)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors cursor-pointer',
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--text)] border border-[var(--border-strong)]'
                      : 'text-[var(--text-secondary)] border border-transparent'
                  )}
                >
                  <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-[var(--accent-2)]' : 'text-[var(--text-muted)]')} />
                  <span className="flex-1 font-medium">{item.label}</span>
                  <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                    {item.shortcut || item.section}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
