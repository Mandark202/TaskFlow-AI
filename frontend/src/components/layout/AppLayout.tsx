import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  Command,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  Mic,
  Moon,
  Plus,
  Settings,
  Sparkles,
  Sprout,
  Sun,
  Timer,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useTasks } from '../../context/TaskContext';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { Button } from '../ui';
import { TaskModal } from '../tasks/TaskModal';
import { ConfirmDeleteDialog } from '../tasks/ConfirmDeleteDialog';
import { ReminderBanner } from '../reminders/ReminderBanner';
import { ToastContainer } from '../common/Common';
import { CommandPalette } from '../common/CommandPalette';
import { VoiceTaskModal } from '../os/VoiceTaskModal';
import { MobileBottomNav } from './MobileBottomNav';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { Download } from 'lucide-react';
import { cn } from '../../lib/utils';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/planner', label: 'AI Planner', icon: Sparkles },
  { to: '/coach', label: 'AI Coach', icon: Bot },
  { to: '/focus', label: 'Focus Mode', icon: Timer },
  { to: '/tasks', label: 'My Tasks', icon: ListTodo },
  { to: '/today', label: 'Today', icon: CheckSquare },
  { to: '/upcoming', label: 'Upcoming', icon: CalendarClock },
  { to: '/completed', label: 'Completed', icon: CheckCircle2 },
  { to: '/overdue', label: 'Overdue', icon: AlertCircle },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/garden', label: 'Garden & XP', icon: Sprout },
  { to: '/reflection', label: 'Reflection', icon: BookOpen },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function LiveClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const timeStr = now.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  return (
    <div className="hidden items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1.5 md:flex">
      <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse-soft" />
      <span className="font-mono-tech text-[11px] font-medium text-[var(--text-secondary)] tracking-wider">
        {timeStr}
      </span>
    </div>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const {
    openCreateModal,
    unreadCount,
    activeReminders,
    snoozeNotification,
    dismissNotification,
    setSearchOpen,
  } = useTasks();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const { canInstall, install } = usePWAInstall();
  const navigate = useNavigate();
  const location = useLocation();

  useKeyboardShortcuts({
    onNewTask: () => openCreateModal(),
    onSearch: () => setSearchOpen(true),
    onEscape: () => {
      setMobileOpen(false);
      setBellOpen(false);
      setSearchOpen(false);
    },
  });

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-[var(--border)]">
        <div className="flex items-center gap-3">
          <div className="tf-brand-orb flex h-9 w-9 items-center justify-center rounded-xl text-white">
            <Zap className="h-4.5 w-4.5" />
          </div>
          <div className="leading-none">
            <span className="font-display text-base font-bold tracking-tight text-[var(--text)]">
              TaskFlow
            </span>
            <span className="mt-1 block font-mono-tech text-[9px] uppercase tracking-[0.2em] text-[var(--accent-2)]">
              Focus OS
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] lg:hidden cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Quick Add */}
      <div className="p-3">
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            openCreateModal();
          }}
          className="tf-brand-orb flex h-10 w-full items-center justify-between rounded-xl px-3.5 text-sm font-semibold text-white transition-transform duration-150 hover:brightness-110 active:scale-[0.98] cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Plus className="h-4 w-4" />
            New Task
          </span>
          <kbd className="font-mono-tech rounded-md bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold">
            N
          </kbd>
        </button>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150',
                isActive
                  ? 'bg-[var(--accent-soft)] text-[var(--text)] border border-[var(--border-strong)]'
                  : 'border border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]'
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-[var(--accent)] to-[var(--accent-2)]" />
                )}
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0 transition-colors',
                    isActive ? 'text-[var(--accent-2)]' : 'text-[var(--text-muted)] group-hover:text-[var(--text)]'
                  )}
                />
                <span className="flex-1">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* User footer */}
      <div className="border-t border-[var(--border)] p-3">
        <div className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2">
          <div className="tf-brand-orb flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white">
            {(user?.name || 'U').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[var(--text)]">{user?.name}</p>
            <p className="truncate font-mono-tech text-[10px] text-[var(--text-muted)]">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--border)] hover:text-[var(--text)] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  const pageTitle =
    NAV_ITEMS.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    )?.label || 'TaskFlow';

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Desktop Glass Sidebar */}
      <aside className="tf-glass-panel hidden w-64 shrink-0 border-r lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="tf-glass-panel fixed inset-y-0 left-0 w-64 border-r shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top HUD Bar */}
        <header className="tf-glass-panel flex h-16 shrink-0 items-center justify-between border-b px-4 sm:px-6 z-20">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] lg:hidden cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2.5">
              <h1 className="font-display text-base font-semibold tracking-tight text-[var(--text)] sm:text-lg">
                {pageTitle}
              </h1>
              <span className="hidden rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono-tech text-[9px] font-semibold uppercase tracking-wider text-emerald-500 sm:inline">
                SYNC LIVE
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <LiveClock />

            {canInstall && (
              <button
                type="button"
                onClick={install}
                title="Install TaskFlow AI App"
                className="tf-brand-orb inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-white cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Install App</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setVoiceOpen(true)}
              title="Voice-to-Task"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--accent-2)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] cursor-pointer"
            >
              <Mic className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] sm:flex cursor-pointer"
            >
              <Command className="h-3.5 w-3.5 text-[var(--accent-2)]" />
              <span>Command...</span>
              <kbd className="font-mono-tech rounded border border-[var(--border)] bg-[var(--surface-solid)] px-1.5 py-0.5 text-[10px]">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] cursor-pointer"
            >
              {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((o) => !o)}
                title="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="font-mono-tech absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] backdrop-blur-2xl p-3 shadow-2xl z-40 animate-fade-in">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <span className="text-xs font-semibold text-[var(--text)]">
                      Active Reminders ({activeReminders.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setBellOpen(false);
                        navigate('/settings');
                      }}
                      className="text-[11px] font-medium text-[var(--accent-2)] hover:underline cursor-pointer"
                    >
                      Settings
                    </button>
                  </div>
                  {activeReminders.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                      All clear. No pending reminders.
                    </p>
                  ) : (
                    <div className="max-h-72 space-y-2 overflow-y-auto">
                      {activeReminders.map((rem) => (
                        <div
                          key={rem.id}
                          className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-2.5"
                        >
                          <p className="text-xs font-semibold text-[var(--text)]">{rem.title}</p>
                          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{rem.body}</p>
                          <div className="mt-2 flex items-center gap-1.5">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => snoozeNotification(rem.id, 15)}
                              className="h-6 px-2 text-[10px]"
                            >
                              Snooze 15m
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => dismissNotification(rem.id)}
                              className="h-6 px-2 text-[10px]"
                            >
                              Dismiss
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 overflow-y-auto px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-6">
          <div className="mx-auto max-w-6xl space-y-5">
            <ReminderBanner />
            {children}
          </div>
        </main>
      </div>

      <MobileBottomNav
        onQuickAdd={() => openCreateModal()}
        onOpenMenu={() => setMobileOpen(true)}
      />

      <CommandPalette />
      <VoiceTaskModal open={voiceOpen} onClose={() => setVoiceOpen(false)} />
      <TaskModal />
      <ConfirmDeleteDialog />
      <ToastContainer />
    </div>
  );
}
