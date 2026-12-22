import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, Save } from 'lucide-react';
import { useTasks } from '../context/TaskContext';
import { useToast } from '../context/ToastContext';
import { osService } from '../services/osService';
import { taskService } from '../services/taskService';
import { Button } from '../components/ui';
import { ErrorBanner, LoadingState } from '../components/common/Common';
import { cn, getTodayISO } from '../lib/utils';
import type { DailyReflectionRecord, Task } from '../types';

const MOODS: { id: DailyReflectionRecord['mood']; label: string; emoji: string }[] = [
  { id: 'energized', label: 'Energized', emoji: '⚡' },
  { id: 'good', label: 'Good', emoji: '😊' },
  { id: 'neutral', label: 'Neutral', emoji: '😐' },
  { id: 'tired', label: 'Tired', emoji: '😴' },
  { id: 'stressed', label: 'Stressed', emoji: '😓' },
];

export function ReflectionPage() {
  const { refreshKey, triggerRefresh } = useTasks();
  const { addToast } = useToast();
  const todayISO = getTodayISO();

  const [mood, setMood] = useState<DailyReflectionRecord['mood']>('good');
  const [wins, setWins] = useState('');
  const [blockers, setBlockers] = useState('');
  const [tomorrowPlan, setTomorrowPlan] = useState('');
  const [saving, setSaving] = useState(false);

  const [todayTasks, setTodayTasks] = useState<Task[]>([]);
  const [entries, setEntries] = useState<DailyReflectionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [tasks, reflections] = await Promise.all([
        taskService.list({ view: 'today' }),
        osService.listReflections(),
      ]);
      setTodayTasks(tasks);
      setEntries(reflections);
      const existing = reflections.find((r) => r.reflection_date === todayISO);
      if (existing) {
        setMood(existing.mood);
        setWins(existing.wins);
        setBlockers(existing.blockers);
        setTomorrowPlan(existing.tomorrow_plan);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reflections.');
    } finally {
      setLoading(false);
    }
  }, [todayISO]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await osService.saveReflection(todayISO, {
        mood,
        wins: wins.trim(),
        blockers: blockers.trim(),
        tomorrow_plan: tomorrowPlan.trim(),
      });
      addToast('success', 'Evening reflection saved', '+20 XP earned!');
      triggerRefresh();
      load();
    } catch (err) {
      addToast('error', 'Failed to save reflection', err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Opening your journal..." />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  const doneToday = todayTasks.filter((t) => t.status === 'completed');
  const pendingToday = todayTasks.filter((t) => t.status !== 'completed');

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--text)]">
          Daily Reflection Journal
        </h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Close out your day with clarity: celebrate wins, notice blockers, and set tomorrow&apos;s focus.
        </p>
      </div>

      {/* Live Snapshot */}
      <div className="grid grid-cols-2 gap-3 max-w-md">
        <div className="tf-card p-4 flex items-center gap-3">
          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
          <div>
            <p className="font-display text-xl font-bold text-[var(--text)]">{doneToday.length}</p>
            <p className="text-xs text-[var(--text-muted)]">Completed Today</p>
          </div>
        </div>
        <div className="tf-card p-4 flex items-center gap-3">
          <Clock className="h-5 w-5 text-amber-500" />
          <div>
            <p className="font-display text-xl font-bold text-[var(--text)]">{pendingToday.length}</p>
            <p className="text-xs text-[var(--text-muted)]">Still Open</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form onSubmit={handleSave} className="tf-card p-5 space-y-4 lg:col-span-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[var(--accent-2)]" />
            <h3 className="font-display text-sm font-semibold text-[var(--text)]">
              Entry for {todayISO}
            </h3>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
              How did today feel?
            </label>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMood(m.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all cursor-pointer',
                    mood === m.id
                      ? 'border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--text)]'
                      : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]'
                  )}
                >
                  <span>{m.emoji}</span>
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              What went well today? (Wins)
            </label>
            <textarea
              rows={3}
              value={wins}
              onChange={(e) => setWins(e.target.value)}
              placeholder="Shipped the feature, stayed focused during morning block..."
              className="tf-input w-full px-3 py-2 text-sm resize-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              What got in the way? (Unfinished / Blockers)
            </label>
            <textarea
              rows={2}
              value={blockers}
              onChange={(e) => setBlockers(e.target.value)}
              placeholder="Context switching, unexpected meetings..."
              className="tf-input w-full px-3 py-2 text-sm resize-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Top improvement or priority for tomorrow
            </label>
            <textarea
              rows={2}
              value={tomorrowPlan}
              onChange={(e) => setTomorrowPlan(e.target.value)}
              placeholder="Start with a 50-min Focus block before checking messages..."
              className="tf-input w-full px-3 py-2 text-sm resize-none"
            />
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Reflection (+20 XP)'}
            </Button>
          </div>
        </form>

        {/* Past Entries */}
        <div className="tf-card p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-[var(--text)]">Past Reflections</h3>
          {entries.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--text-muted)]">
              Your saved reflections will appear here.
            </p>
          ) : (
            <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
              {entries.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tech text-[11px] font-semibold text-[var(--accent-2)]">
                      {entry.reflection_date}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)] capitalize">
                      {MOODS.find((m) => m.id === entry.mood)?.emoji} {entry.mood}
                    </span>
                  </div>
                  {entry.wins && (
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                      <strong>Wins:</strong> {entry.wins}
                    </p>
                  )}
                  {entry.tomorrow_plan && (
                    <p className="text-xs text-[var(--text-muted)] line-clamp-2">
                      <strong>Next:</strong> {entry.tomorrow_plan}
                    </p>
                  )}
                  <p className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                    {entry.completed_count} done · {entry.pending_count} open
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
