import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw, Timer, Trophy } from 'lucide-react';
import { useTasks } from '../context/TaskContext';
import { useToast } from '../context/ToastContext';
import { osService } from '../services/osService';
import { taskService } from '../services/taskService';
import { Button } from '../components/ui';
import { ErrorBanner, LoadingState } from '../components/common/Common';
import { cn, formatRelativeTime } from '../lib/utils';
import type { FocusSessionsResponse, Task } from '../types';

export function FocusModePage() {
  const { refreshKey, triggerRefresh } = useTasks();
  const { addToast } = useToast();

  const [mode, setMode] = useState<'25' | '50' | 'custom'>('25');
  const [customMinutes, setCustomMinutes] = useState(15);
  const [totalSeconds, setTotalSeconds] = useState(25 * 60);
  const [remainingSeconds, setRemainingSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [notes, setNotes] = useState('');

  const [tasks, setTasks] = useState<Task[]>([]);
  const [history, setHistory] = useState<FocusSessionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const intervalRef = useRef<number | null>(null);

  const loadData = useCallback(async () => {
    setError('');
    try {
      const [taskList, focusData] = await Promise.all([
        taskService.list({ view: 'pending' }),
        osService.listFocusSessions(),
      ]);
      setTasks(taskList);
      setHistory(focusData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load focus history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  const logCompleted = useCallback(
    async (minutes: number) => {
      try {
        const res = await osService.logFocusSession({
          task_id: selectedTaskId ? Number(selectedTaskId) : null,
          mode,
          duration_minutes: Math.max(1, minutes),
          completed: true,
          notes: notes.trim() || undefined,
        });
        addToast('success', `Focus session complete! +${res.xp_earned} XP`, `${minutes} min logged.`);
        setNotes('');
        triggerRefresh();
        loadData();
      } catch (err) {
        addToast('error', 'Failed to save focus session', err instanceof Error ? err.message : undefined);
      }
    },
    [selectedTaskId, mode, notes, addToast, triggerRefresh, loadData]
  );

  useEffect(() => {
    if (!running) {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setRunning(false);
          logCompleted(Math.round(totalSeconds / 60));
          return totalSeconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, [running, totalSeconds, logCompleted]);

  const applyMode = (next: '25' | '50' | 'custom', customVal = customMinutes) => {
    setRunning(false);
    setMode(next);
    const mins = next === '25' ? 25 : next === '50' ? 50 : Math.max(1, Math.min(180, customVal));
    setTotalSeconds(mins * 60);
    setRemainingSeconds(mins * 60);
  };

  const minsDisplay = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');
  const secsDisplay = String(remainingSeconds % 60).padStart(2, '0');
  const pct = totalSeconds > 0 ? ((totalSeconds - remainingSeconds) / totalSeconds) * 100 : 0;

  const size = 240;
  const stroke = 12;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;

  if (loading) return <LoadingState label="Loading Focus Mode..." />;
  if (error && !history) return <ErrorBanner message={error} onRetry={loadData} />;

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--text)]">Focus Mode</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Deep work Pomodoro sessions that earn XP and grow your Productivity Garden.
        </p>
      </div>

      {/* Stats */}
      {history && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="tf-card p-4">
            <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Today</span>
            <p className="font-display mt-2 text-2xl font-bold text-[var(--text)]">{history.stats.today_minutes}m</p>
          </div>
          <div className="tf-card p-4">
            <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)]">This Week</span>
            <p className="font-display mt-2 text-2xl font-bold text-[var(--text)]">{history.stats.week_minutes}m</p>
          </div>
          <div className="tf-card p-4">
            <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Total Focus</span>
            <p className="font-display mt-2 text-2xl font-bold text-[var(--text)]">{history.stats.total_minutes}m</p>
          </div>
          <div className="tf-card p-4">
            <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Sessions</span>
            <p className="font-display mt-2 text-2xl font-bold text-[var(--accent-2)]">{history.stats.total_sessions}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Timer Panel */}
        <div className="tf-card p-6 flex flex-col items-center space-y-5 lg:col-span-3">
          {/* Mode Switcher */}
          <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-1">
            {(['25', '50', 'custom'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => applyMode(m)}
                className={cn(
                  'rounded-lg px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                  mode === m ? 'tf-brand-orb text-white' : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                )}
              >
                {m === 'custom' ? 'Custom' : `${m} min`}
              </button>
            ))}
          </div>

          {mode === 'custom' && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[var(--text-muted)]">Minutes:</span>
              <input
                type="number"
                min={1}
                max={180}
                value={customMinutes}
                onChange={(e) => {
                  const v = Math.max(1, Math.min(180, Number(e.target.value) || 1));
                  setCustomMinutes(v);
                  applyMode('custom', v);
                }}
                className="tf-input h-8 w-20 px-2 text-center font-mono-tech text-xs"
              />
            </div>
          )}

          {/* Ring */}
          <div className="relative flex items-center justify-center">
            <svg width={size} height={size} className="-rotate-90">
              <defs>
                <linearGradient id="focusRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="var(--accent)" />
                  <stop offset="100%" stopColor="var(--accent-2)" />
                </linearGradient>
              </defs>
              <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border)" strokeWidth={stroke} />
              <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke="url(#focusRingGrad)"
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={circ}
                strokeDashoffset={offset}
                style={{ transition: 'stroke-dashoffset 0.5s linear' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono-tech text-5xl font-bold tracking-tight text-[var(--text)]">
                {minsDisplay}:{secsDisplay}
              </span>
              <span className="mt-2 font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[var(--accent-2)]">
                {running ? 'IN FLOW' : 'READY'}
              </span>
            </div>
          </div>

          {/* Task Selector */}
          <div className="w-full max-w-sm space-y-2">
            <select
              value={selectedTaskId}
              onChange={(e) => setSelectedTaskId(e.target.value)}
              className="tf-input h-9 w-full px-3 text-xs"
            >
              <option value="">Focus on: General deep work</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.estimated_minutes || 30}m)
                </option>
              ))}
            </select>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional session intention..."
              className="tf-input h-9 w-full px-3 text-xs"
            />
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="tf-brand-orb inline-flex h-11 items-center gap-2 rounded-xl px-6 text-sm font-semibold text-white cursor-pointer"
            >
              {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {running ? 'Pause' : 'Start Focus'}
            </button>
            <Button variant="outline" size="lg" onClick={() => applyMode(mode)}>
              <RotateCcw className="h-4 w-4" />
              Reset
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => logCompleted(Math.max(1, Math.round((totalSeconds - remainingSeconds) / 60) || Math.round(totalSeconds / 60)))}
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Log Done
            </Button>
          </div>
        </div>

        {/* Session History */}
        <div className="tf-card p-5 lg:col-span-2 flex flex-col">
          <div className="flex items-center gap-2 mb-4">
            <Timer className="h-4 w-4 text-[var(--accent-2)]" />
            <h3 className="font-display text-sm font-semibold text-[var(--text)]">Recent Sessions</h3>
          </div>
          {!history || history.sessions.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-10 text-center text-xs text-[var(--text-muted)]">
              <Trophy className="h-8 w-8 mb-2 opacity-40" />
              Complete your first session to earn XP and start your history.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {history.sessions.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text)] truncate">
                      {s.task_title || 'Deep Work Session'}
                    </span>
                    <span className="font-mono-tech shrink-0 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-2)]">
                      {s.duration_minutes}m
                    </span>
                  </div>
                  {s.notes && <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{s.notes}</p>}
                  {s.completed_at && (
                    <p className="mt-1 font-mono-tech text-[10px] text-[var(--text-muted)]">
                      {formatRelativeTime(s.completed_at)}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
