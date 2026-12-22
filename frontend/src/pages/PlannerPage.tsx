import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarCheck2,
  Check,
  Compass,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useTasks } from '../context/TaskContext';
import { useToast } from '../context/ToastContext';
import { aiService } from '../services/aiService';
import { osService } from '../services/osService';
import { Button, Badge } from '../components/ui';
import { cn, formatTime12h, getPriorityMeta } from '../lib/utils';
import type { DailyPlanResponse, GoalRecord, RescheduleSuggestion } from '../types';

export function PlannerPage() {
  const { refreshKey, triggerRefresh } = useTasks();
  const { addToast } = useToast();

  const [tab, setTab] = useState<'planner' | 'reschedule' | 'goals'>('planner');

  // Daily Planner state
  const [startHour, setStartHour] = useState(9);
  const [endHour, setEndHour] = useState(18);
  const [plan, setPlan] = useState<DailyPlanResponse | null>(null);
  const [planning, setPlanning] = useState(false);

  // Smart Rescheduler state
  const [suggestions, setSuggestions] = useState<RescheduleSuggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  // Goals state
  const [goals, setGoals] = useState<GoalRecord[]>([]);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalCategory, setGoalCategory] = useState('Personal');
  const [goalTarget, setGoalTarget] = useState('');
  const [creatingGoal, setCreatingGoal] = useState(false);

  const loadPlan = useCallback(async () => {
    setPlanning(true);
    try {
      setPlan(await aiService.planDay(startHour, endHour));
    } catch (err) {
      addToast('error', 'Planner failed', err instanceof Error ? err.message : undefined);
    } finally {
      setPlanning(false);
    }
  }, [startHour, endHour, addToast]);

  const loadReschedule = useCallback(async () => {
    setLoadingSuggestions(true);
    try {
      const res = await aiService.suggestReschedule();
      setSuggestions(res.suggestions);
    } catch (err) {
      addToast('error', 'Failed to load suggestions', err instanceof Error ? err.message : undefined);
    } finally {
      setLoadingSuggestions(false);
    }
  }, [addToast]);

  const loadGoals = useCallback(async () => {
    try {
      setGoals(await osService.listGoals());
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadPlan();
    loadReschedule();
    loadGoals();
  }, [refreshKey, loadPlan, loadReschedule, loadGoals]);

  const handleApplyOne = async (s: RescheduleSuggestion) => {
    try {
      await aiService.applyReschedule([
        { task_id: s.task_id, new_due_date: s.suggested_due_date, new_due_time: s.suggested_due_time },
      ]);
      addToast('success', 'Task rescheduled', `"${s.title}" moved to ${s.suggested_due_date}.`);
      setSuggestions((prev) => prev.filter((x) => x.task_id !== s.task_id));
      triggerRefresh();
    } catch (err) {
      addToast('error', 'Failed to reschedule', err instanceof Error ? err.message : undefined);
    }
  };

  const handleApplyAll = async () => {
    if (suggestions.length === 0) return;
    try {
      const res = await aiService.applyReschedule(
        suggestions.map((s) => ({
          task_id: s.task_id,
          new_due_date: s.suggested_due_date,
          new_due_time: s.suggested_due_time,
        }))
      );
      addToast('success', `Rescheduled ${res.updated} task(s)`);
      setSuggestions([]);
      triggerRefresh();
    } catch (err) {
      addToast('error', 'Reschedule failed', err instanceof Error ? err.message : undefined);
    }
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (goalTitle.trim().length < 2) return;
    setCreatingGoal(true);
    try {
      await osService.createGoal({
        title: goalTitle.trim(),
        category: goalCategory,
        target_date: goalTarget || null,
        auto_breakdown: true,
      });
      setGoalTitle('');
      setGoalTarget('');
      addToast('success', 'Goal created & broken down!', 'Milestones and a daily task were generated.');
      triggerRefresh();
      loadGoals();
    } catch (err) {
      addToast('error', 'Failed to create goal', err instanceof Error ? err.message : undefined);
    } finally {
      setCreatingGoal(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--text)]">
            AI Planner &amp; Goals
          </h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Optimize your day, smartly reschedule overdue tasks, and break big goals into daily steps.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
          {(
            [
              { id: 'planner', label: 'Daily Plan', icon: Sparkles },
              { id: 'reschedule', label: `Reschedule (${suggestions.length})`, icon: RefreshCw },
              { id: 'goals', label: 'Goals', icon: Compass },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                tab === id ? 'tf-brand-orb text-white' : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* DAILY PLANNER */}
      {tab === 'planner' && (
        <div className="space-y-4">
          <div className="tf-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-2 text-[var(--text-secondary)]">
                Start
                <input
                  type="number"
                  min={5}
                  max={14}
                  value={startHour}
                  onChange={(e) => setStartHour(Number(e.target.value))}
                  className="tf-input h-8 w-16 px-2 text-center font-mono-tech"
                />
                :00
              </label>
              <label className="flex items-center gap-2 text-[var(--text-secondary)]">
                End
                <input
                  type="number"
                  min={12}
                  max={23}
                  value={endHour}
                  onChange={(e) => setEndHour(Number(e.target.value))}
                  className="tf-input h-8 w-16 px-2 text-center font-mono-tech"
                />
                :00
              </label>
            </div>
            <Button size="sm" onClick={loadPlan} disabled={planning}>
              {planning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Regenerate Plan
            </Button>
          </div>

          {plan?.ai_summary && (
            <div className="tf-card border-[var(--border-strong)] bg-[var(--accent-soft)] p-4 flex items-start gap-3">
              <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent-2)] mt-0.5" />
              <div>
                <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--accent-2)]">
                  AI Strategy ({plan.mode})
                </p>
                <p className="mt-1 text-sm text-[var(--text)]">{plan.ai_summary}</p>
              </div>
            </div>
          )}

          {plan && plan.blocks.length === 0 ? (
            <div className="tf-card p-10 text-center text-sm text-[var(--text-muted)]">
              No pending tasks to schedule right now. Create tasks to build your optimized timeline!
            </div>
          ) : (
            <div className="space-y-2.5">
              {plan?.blocks.map((block) => {
                const prio = getPriorityMeta(block.priority);
                return (
                  <div key={block.task_id} className="tf-card p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-4">
                      <div className="font-mono-tech shrink-0 rounded-xl border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3 py-1.5 text-center">
                        <p className="text-xs font-semibold text-[var(--accent-2)]">
                          {formatTime12h(block.start_time)}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)]">
                          {block.duration_minutes}m
                        </p>
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-[var(--text)]">{block.title}</h4>
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">{block.reason}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={prio.className}>{prio.label}</Badge>
                      <Badge className="border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-secondary)]">
                        {block.category}
                      </Badge>
                    </div>
                  </div>
                );
              })}

              {plan && plan.deferred.length > 0 && (
                <div className="tf-card p-4 border-amber-500/25 space-y-2">
                  <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-amber-500">
                    Deferred Beyond Work Window ({plan.deferred.length})
                  </p>
                  <ul className="space-y-1 text-xs text-[var(--text-secondary)]">
                    {plan.deferred.map((d) => (
                      <li key={d.task_id}>
                        • <strong>{d.title}</strong> ({d.estimated_minutes}m) — {d.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SMART RESCHEDULER */}
      {tab === 'reschedule' && (
        <div className="space-y-4">
          <div className="tf-card p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[var(--text-secondary)]">
              Tasks are <strong>never</strong> auto-deleted or marked complete. Review and approve any suggested schedule below.
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={loadReschedule} disabled={loadingSuggestions}>
                <RefreshCw className={cn('h-3.5 w-3.5', loadingSuggestions && 'animate-spin')} />
                Refresh
              </Button>
              {suggestions.length > 0 && (
                <Button size="sm" onClick={handleApplyAll}>
                  <CalendarCheck2 className="h-4 w-4" />
                  Apply All ({suggestions.length})
                </Button>
              )}
            </div>
          </div>

          {suggestions.length === 0 ? (
            <div className="tf-card p-10 text-center text-sm text-[var(--text-muted)]">
              🎉 Zero overdue tasks need rescheduling!
            </div>
          ) : (
            <div className="space-y-2.5">
              {suggestions.map((s) => (
                <div key={s.task_id} className="tf-card p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h4 className="text-sm font-semibold text-[var(--text)]">{s.title}</h4>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">{s.reason}</p>
                    <p className="mt-1 font-mono-tech text-[11px] text-[var(--text-secondary)]">
                      Current: {s.current_due_date || 'None'} → Suggested:{' '}
                      <span className="text-[var(--accent-2)] font-semibold">
                        {s.suggested_due_date} at {formatTime12h(s.suggested_due_time)}
                      </span>
                    </p>
                  </div>
                  <Button size="sm" onClick={() => handleApplyOne(s)}>
                    <Check className="h-4 w-4" />
                    Accept
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* GOALS & BREAKDOWN */}
      {tab === 'goals' && (
        <div className="space-y-5">
          <form onSubmit={handleCreateGoal} className="tf-card p-5 space-y-3">
            <h3 className="font-display text-sm font-semibold text-[var(--text)]">
              Create Goal &amp; Auto-Breakdown
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <input
                type="text"
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="e.g., Launch my personal portfolio site"
                className="tf-input h-10 px-3 text-sm sm:col-span-2"
              />
              <input
                type="text"
                value={goalCategory}
                onChange={(e) => setGoalCategory(e.target.value)}
                placeholder="Category"
                className="tf-input h-10 px-3 text-sm"
              />
              <input
                type="date"
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
                className="tf-input h-10 px-3 text-sm"
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={creatingGoal}>
                <Plus className="h-4 w-4" />
                {creatingGoal ? 'Breaking down...' : 'Create & Break Down'}
              </Button>
            </div>
          </form>

          {goals.length === 0 ? (
            <div className="tf-card p-10 text-center text-sm text-[var(--text-muted)]">
              No goals yet. Add a large goal above to automatically split it into monthly, weekly, and daily milestones.
            </div>
          ) : (
            <div className="space-y-4">
              {goals.map((g) => (
                <div key={g.id} className="tf-card p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-display text-base font-bold text-[var(--text)]">{g.title}</h4>
                      <p className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                        {g.category} {g.target_date ? `· Target ${g.target_date}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await osService.deleteGoal(g.id);
                        loadGoals();
                      }}
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-2">
                    {g.milestones.map((ms) => (
                      <div
                        key={ms.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2"
                      >
                        <label className="flex items-center gap-2.5 text-xs text-[var(--text)] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={ms.is_completed}
                            onChange={async (e) => {
                              await osService.toggleMilestone(g.id, ms.id, e.target.checked);
                              loadGoals();
                              triggerRefresh();
                            }}
                            className="h-3.5 w-3.5 rounded accent-[var(--accent)]"
                          />
                          <span className={cn(ms.is_completed && 'line-through text-[var(--text-muted)]')}>
                            {ms.title}
                          </span>
                        </label>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tech rounded bg-[var(--surface-solid)] px-2 py-0.5 text-[10px] uppercase border border-[var(--border)] text-[var(--accent-2)]">
                            {ms.horizon}
                          </span>
                          {!ms.task_id && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 px-2 text-[10px]"
                              onClick={async () => {
                                await osService.convertMilestoneToTask(g.id, ms.id);
                                addToast('success', 'Added to My Tasks');
                                loadGoals();
                                triggerRefresh();
                              }}
                            >
                              + Task
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
