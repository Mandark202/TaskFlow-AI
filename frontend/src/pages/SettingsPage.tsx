import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Download,
  Monitor,
  Moon,
  Save,
  Send,
  ShieldAlert,
  Smartphone,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useTasks } from '../context/TaskContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { reminderService } from '../services/reminderService';
import { notificationService, type PermissionState } from '../services/notificationService';
import { Button, Switch } from '../components/ui';
import { cn, formatRelativeTime } from '../lib/utils';
import type { NotificationLog, NotificationSettings, ThemeMode } from '../types';

export function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const { theme, setTheme } = useTheme();
  const { addToast } = useToast();
  const { refreshNotifications } = useTasks();
  const { canInstall, isInstalled, install } = usePWAInstall();

  const [name, setName] = useState(user?.name || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [notifSettings, setNotifSettings] = useState<NotificationSettings | null>(null);
  const [savingNotif, setSavingNotif] = useState(false);
  const [permission, setPermission] = useState<PermissionState>(() => notificationService.getPermission());
  const [logs, setLogs] = useState<NotificationLog[]>([]);
  const [sendingTest, setSendingTest] = useState(false);

  useEffect(() => {
    setName(user?.name || '');
  }, [user]);

  useEffect(() => {
    const load = async () => {
      try {
        const [s, history] = await Promise.all([
          reminderService.getSettings(),
          reminderService.listNotifications(),
        ]);
        setNotifSettings(s);
        setLogs(history);
      } catch {
        // ignore
      }
    };
    load();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      addToast('error', 'Name must be at least 2 characters.');
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile({ name: name.trim(), theme });
      addToast('success', 'Profile saved');
    } catch (err) {
      addToast('error', 'Failed to update profile', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleThemeChange = async (next: ThemeMode) => {
    setTheme(next);
    try {
      await updateProfile({ theme: next });
    } catch {
      // local preference still saved
    }
  };

  const handleRequestPermission = async () => {
    await notificationService.registerServiceWorker();
    const res = await notificationService.requestPermission();
    setPermission(res);
    if (res === 'granted') {
      addToast('success', 'Browser notifications enabled!');
    } else if (res === 'denied') {
      addToast(
        'warning',
        'Notifications blocked',
        'Please allow notifications for this site in your browser settings.'
      );
    }
  };

  const handleSaveNotifSettings = async () => {
    if (!notifSettings) return;
    setSavingNotif(true);
    try {
      const updated = await reminderService.updateSettings({
        browser_notifications_enabled: notifSettings.browser_notifications_enabled,
        daily_reminder_enabled: notifSettings.daily_reminder_enabled,
        daily_reminder_time: notifSettings.daily_reminder_time,
        morning_summary_enabled: notifSettings.morning_summary_enabled,
        morning_summary_time: notifSettings.morning_summary_time,
        evening_summary_enabled: notifSettings.evening_summary_enabled,
        evening_summary_time: notifSettings.evening_summary_time,
        overdue_alerts_enabled: notifSettings.overdue_alerts_enabled,
        default_snooze_minutes: notifSettings.default_snooze_minutes,
        sound_enabled: notifSettings.sound_enabled,
      });
      setNotifSettings(updated);
      addToast('success', 'Reminder preferences saved');
    } catch (err) {
      addToast('error', 'Failed to save preferences', err instanceof Error ? err.message : undefined);
    } finally {
      setSavingNotif(false);
    }
  };

  const handleSendTest = async () => {
    setSendingTest(true);
    try {
      await reminderService.sendTest();
      await refreshNotifications();
      const history = await reminderService.listNotifications();
      setLogs(history);
      addToast('success', 'Test notification sent', 'Check your browser notifications or banner above.');
    } catch (err) {
      addToast('error', 'Test failed', err instanceof Error ? err.message : undefined);
    } finally {
      setSendingTest(false);
    }
  };

  const secure = notificationService.isSecureContext();

  return (
    <div className="space-y-6 max-w-4xl animate-fade-in">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-[var(--text)]">Settings</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Manage your profile, appearance, and reminder notifications.
        </p>
      </div>

      {/* Profile */}
      <form onSubmit={handleSaveProfile} className="tf-card p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <UserIcon className="h-4.5 w-4.5 text-[var(--accent)]" />
          <h3 className="text-sm font-semibold text-[var(--text)]">Profile</h3>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="tf-input h-10 w-full px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Email
            </label>
            <input
              type="email"
              value={user?.email || ''}
              disabled
              className="tf-input h-10 w-full px-3 text-sm opacity-60"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={savingProfile}>
            <Save className="h-4 w-4" />
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </Button>
        </div>
      </form>

      {/* Mobile App (PWA) Install */}
      <div className="tf-card p-5 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-4.5 w-4.5 text-[var(--accent-2)]" />
            <div>
              <h3 className="text-sm font-semibold text-[var(--text)]">Mobile App (Install PWA)</h3>
              <p className="text-xs text-[var(--text-muted)]">
                Install TaskFlow AI on your phone home screen for fullscreen app experience &amp; offline support.
              </p>
            </div>
          </div>
          {isInstalled ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-500">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Installed
            </span>
          ) : canInstall ? (
            <Button size="sm" onClick={install}>
              <Download className="h-4 w-4" />
              Install App
            </Button>
          ) : (
            <span className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
              Use browser menu
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-[11px] text-[var(--text-muted)]">
          <div className="rounded-xl bg-[var(--surface-muted)] p-3">
            <strong className="text-[var(--text)]">Android (Chrome):</strong> Tap menu (⋮) → <em>Install app</em> or <em>Add to Home screen</em>.
          </div>
          <div className="rounded-xl bg-[var(--surface-muted)] p-3">
            <strong className="text-[var(--text)]">iPhone (Safari):</strong> Tap Share → <em>Add to Home Screen</em>.
          </div>
        </div>
      </div>

      {/* Theme */}
      <div className="tf-card p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[var(--text)]">Appearance</h3>
        <div className="grid grid-cols-3 gap-3">
          {(
            [
              { id: 'light', label: 'Light', icon: Sun },
              { id: 'dark', label: 'Dark', icon: Moon },
              { id: 'system', label: 'System', icon: Monitor },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => handleThemeChange(id)}
              className={cn(
                'flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-medium transition-colors cursor-pointer',
                theme === id
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]'
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Browser Permission & Reminders */}
      <div className="tf-card p-5 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Bell className="h-4.5 w-4.5 text-[var(--accent)]" />
            <div>
              <h3 className="text-sm font-semibold text-[var(--text)]">
                Browser Notifications & Daily Reminders
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Powered by Service Worker + Browser Notifications API + FastAPI scheduler.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {permission === 'granted' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Permission Granted
              </span>
            ) : permission === 'denied' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/10 px-3 py-1 text-xs font-medium text-red-600 dark:text-red-400">
                <BellOff className="h-3.5 w-3.5" />
                Blocked in Browser
              </span>
            ) : (
              <Button size="sm" onClick={handleRequestPermission}>
                Enable Notifications
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={handleSendTest} disabled={sendingTest}>
              <Send className="h-3.5 w-3.5" />
              Test
            </Button>
          </div>
        </div>

        {!secure && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <p>
              Browser notifications and Service Workers require HTTPS or <code>localhost</code>. While offline, queued reminders are delivered automatically when you reconnect.
            </p>
          </div>
        )}

        {notifSettings && (
          <div className="space-y-4 divide-y divide-[var(--border)]">
            <div className="flex items-center justify-between pt-2">
              <div>
                <p className="text-sm font-medium text-[var(--text)]">Enable Task Reminders</p>
                <p className="text-xs text-[var(--text-muted)]">Master switch for all scheduled alerts and reminders</p>
              </div>
              <Switch
                checked={notifSettings.browser_notifications_enabled}
                onChange={(v) => setNotifSettings({ ...notifSettings, browser_notifications_enabled: v })}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
              <div>
                <p className="text-sm font-medium text-[var(--text)]">Morning Pending-Task Summary</p>
                <p className="text-xs text-[var(--text-muted)]">Daily overview of today&apos;s and overdue tasks</p>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="time"
                  value={notifSettings.morning_summary_time}
                  onChange={(e) => setNotifSettings({ ...notifSettings, morning_summary_time: e.target.value })}
                  className="tf-input h-8 px-2 text-xs"
                />
                <Switch
                  checked={notifSettings.morning_summary_enabled}
                  onChange={(v) => setNotifSettings({ ...notifSettings, morning_summary_enabled: v })}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
              <div>
                <p className="text-sm font-medium text-[var(--text)]">Daily Unfinished Check-in</p>
                <p className="text-xs text-[var(--text-muted)]">Reminder if you still have unfinished tasks</p>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="time"
                  value={notifSettings.daily_reminder_time}
                  onChange={(e) => setNotifSettings({ ...notifSettings, daily_reminder_time: e.target.value })}
                  className="tf-input h-8 px-2 text-xs"
                />
                <Switch
                  checked={notifSettings.daily_reminder_enabled}
                  onChange={(v) => setNotifSettings({ ...notifSettings, daily_reminder_enabled: v })}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
              <div>
                <p className="text-sm font-medium text-[var(--text)]">Evening Completion Summary</p>
                <p className="text-xs text-[var(--text-muted)]">Wrap-up showing how many tasks you completed today</p>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="time"
                  value={notifSettings.evening_summary_time}
                  onChange={(e) => setNotifSettings({ ...notifSettings, evening_summary_time: e.target.value })}
                  className="tf-input h-8 px-2 text-xs"
                />
                <Switch
                  checked={notifSettings.evening_summary_enabled}
                  onChange={(v) => setNotifSettings({ ...notifSettings, evening_summary_enabled: v })}
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-4">
              <div>
                <p className="text-sm font-medium text-[var(--text)]">Overdue Task Alerts</p>
                <p className="text-xs text-[var(--text-muted)]">Notify once per day for each overdue task</p>
              </div>
              <Switch
                checked={notifSettings.overdue_alerts_enabled}
                onChange={(v) => setNotifSettings({ ...notifSettings, overdue_alerts_enabled: v })}
              />
            </div>

            <div className="flex items-center justify-between pt-4">
              <div>
                <p className="text-sm font-medium text-[var(--text)]">Default Snooze Duration</p>
                <p className="text-xs text-[var(--text-muted)]">Minutes to postpone when snoozing reminders</p>
              </div>
              <select
                value={notifSettings.default_snooze_minutes}
                onChange={(e) =>
                  setNotifSettings({ ...notifSettings, default_snooze_minutes: Number(e.target.value) })
                }
                className="tf-input h-8 px-2.5 text-xs"
              >
                <option value={5}>5 minutes</option>
                <option value={10}>10 minutes</option>
                <option value={15}>15 minutes</option>
                <option value={30}>30 minutes</option>
                <option value={60}>1 hour</option>
              </select>
            </div>

            <div className="flex justify-end pt-4">
              <Button size="sm" onClick={handleSaveNotifSettings} disabled={savingNotif}>
                <Save className="h-4 w-4" />
                {savingNotif ? 'Saving...' : 'Save Reminder Settings'}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Recent Notifications Log */}
      <div className="tf-card p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[var(--text)]">Recent Notifications</h3>
        {logs.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)] py-4 text-center">
            No notifications triggered yet. Click &ldquo;Test&rdquo; above to verify delivery.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {logs.slice(0, 10).map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-3 py-2.5">
                <div>
                  <p className="text-xs font-medium text-[var(--text)]">{item.title}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">{item.body}</p>
                </div>
                <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                  {formatRelativeTime(item.created_at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
