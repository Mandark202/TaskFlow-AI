import React, { useCallback, useEffect, useState } from 'react';
import { Award, Flame, Lock, Sparkles, Sprout, Target, Trophy, Zap } from 'lucide-react';
import { useTasks } from '../context/TaskContext';
import { osService } from '../services/osService';
import { ProgressBar } from '../components/ui';
import { ErrorBanner, LoadingState } from '../components/common/Common';
import { cn } from '../lib/utils';
import type { GamificationSnapshot } from '../types';

function VirtualGardenSVG({ trees, flowers, crystals, stage }: { trees: number; flowers: number; crystals: number; stage: number }) {
  const treePositions = [70, 150, 260, 360, 440, 520].slice(0, trees);
  const flowerPositions = [45, 95, 130, 185, 225, 290, 330, 395, 420, 470, 505, 550].slice(0, flowers);
  const crystalPositions = [110, 205, 310, 380, 460, 535, 170, 280].slice(0, crystals);

  return (
    <svg viewBox="0 0 600 220" className="w-full h-56 rounded-2xl border border-[var(--border)] bg-gradient-to-b from-indigo-950/60 via-slate-900/60 to-emerald-950/70">
      {/* Stars / Ambient Glow */}
      <circle cx="90" cy="40" r="2" fill="#e0f2fe" opacity="0.6" />
      <circle cx="220" cy="28" r="1.5" fill="#bae6fd" opacity="0.5" />
      <circle cx="480" cy="45" r="2.2" fill="#c7d2fe" opacity="0.7" />
      <circle cx="540" cy="26" r="1.5" fill="#67e8f9" opacity="0.7" />

      {/* Sun / Moon Orb */}
      <circle cx="500" cy="58" r="28" fill="url(#gardenOrb)" opacity="0.85" />
      <defs>
        <radialGradient id="gardenOrb">
          <stop offset="0%" stopColor="#67e8f9" />
          <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Rolling Hills */}
      <ellipse cx="180" cy="220" rx="280" ry="70" fill="#064e3b" opacity="0.7" />
      <ellipse cx="430" cy="225" rx="260" ry="74" fill="#065f46" opacity="0.85" />
      <rect x="0" y="182" width="600" height="45" fill="#047857" opacity="0.45" />

      {/* Bare Seed when stage === 0 */}
      {stage === 0 && (
        <g transform="translate(300, 178)">
          <ellipse cx="0" cy="0" rx="18" ry="6" fill="#1e293b" opacity="0.6" />
          <circle cx="0" cy="-4" r="5" fill="#fbbf24" />
        </g>
      )}

      {/* Stage 1+ Central Sprout */}
      {stage >= 1 && (
        <g transform="translate(300, 180)">
          <path d="M0 0 Q-2 -24 0 -36" stroke="#34d399" strokeWidth="4" fill="none" strokeLinecap="round" />
          <ellipse cx="-10" cy="-24" rx="10" ry="5" fill="#10b981" transform="rotate(-25 -10 -24)" />
          <ellipse cx="10" cy="-30" rx="10" ry="5" fill="#34d399" transform="rotate(25 10 -30)" />
        </g>
      )}

      {/* Trees earned by completed tasks */}
      {treePositions.map((x, idx) => (
        <g key={`tree-${idx}`} transform={`translate(${x}, 182)`}>
          <rect x="-4" y="-36" width="8" height="36" rx="3" fill="#78350f" />
          <circle cx="0" cy="-46" r="22" fill={idx % 2 === 0 ? '#10b981' : '#059669'} />
          <circle cx="-10" cy="-54" r="14" fill="#34d399" opacity="0.85" />
          <circle cx="10" cy="-42" r="12" fill="#047857" opacity="0.8" />
        </g>
      ))}

      {/* Focus Crystals earned by Focus Mode sessions */}
      {crystalPositions.map((x, idx) => (
        <g key={`cry-${idx}`} transform={`translate(${x}, 186)`}>
          <polygon points="0,-18 7,-4 0,4 -7,-4" fill="#22d3ee" opacity="0.88" />
          <polygon points="0,-18 4,-4 0,4" fill="#a5f3fc" opacity="0.7" />
        </g>
      ))}

      {/* Glowing Flowers */}
      {flowerPositions.map((x, idx) => (
        <g key={`fl-${idx}`} transform={`translate(${x}, 190)`}>
          <line x1="0" y1="0" x2="0" y2="-10" stroke="#34d399" strokeWidth="2" />
          <circle cx="0" cy="-12" r="4.5" fill={['#f472b6', '#818cf8', '#fbbf24', '#38bdf8'][idx % 4]} />
          <circle cx="0" cy="-12" r="1.8" fill="#ffffff" />
        </g>
      ))}
    </svg>
  );
}

export function GardenPage() {
  const { refreshKey } = useTasks();
  const [snap, setSnap] = useState<GamificationSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setSnap(await osService.gamification());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Productivity Garden.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  if (loading) return <LoadingState label="Growing your Productivity Garden..." />;
  if (error && !snap) return <ErrorBanner message={error} onRetry={load} />;
  if (!snap) return null;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--text)]">
            Productivity Garden &amp; XP
          </h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Every completed task, focus session, and evening reflection grows your living sanctuary.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--accent-soft)] px-3.5 py-1.5">
          <Sprout className="h-4 w-4 text-emerald-400" />
          <span className="font-mono-tech text-xs font-semibold text-[var(--text)]">
            Stage {snap.garden.stage}: {snap.garden.stage_label}
          </span>
        </div>
      </div>

      {/* Virtual Garden */}
      <div className="tf-card p-5 space-y-4">
        <VirtualGardenSVG
          trees={snap.garden.trees}
          flowers={snap.garden.flowers}
          crystals={snap.garden.crystals}
          stage={snap.garden.stage}
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-[var(--surface-muted)] p-3 text-center">
            <p className="font-display text-xl font-bold text-emerald-400">{snap.garden.trees}</p>
            <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Trees</p>
          </div>
          <div className="rounded-xl bg-[var(--surface-muted)] p-3 text-center">
            <p className="font-display text-xl font-bold text-pink-400">{snap.garden.flowers}</p>
            <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Flowers</p>
          </div>
          <div className="rounded-xl bg-[var(--surface-muted)] p-3 text-center">
            <p className="font-display text-xl font-bold text-cyan-400">{snap.garden.crystals}</p>
            <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Focus Crystals</p>
          </div>
          <div className="rounded-xl bg-[var(--surface-muted)] p-3 text-center">
            <p className="font-display text-xl font-bold text-[var(--text)]">
              {snap.garden.today_watered ? 'Yes' : 'Not yet'}
            </p>
            <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Watered Today</p>
          </div>
        </div>
      </div>

      {/* XP & Level + Streak */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="tf-card p-5 lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="tf-brand-orb flex h-10 w-10 items-center justify-center rounded-xl text-white">
                <Zap className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[var(--text)]">
                  Level {snap.level}
                </h3>
                <p className="font-mono-tech text-xs text-[var(--text-muted)]">
                  {snap.total_xp} total XP ({snap.xp_in_level}/{snap.xp_needed_for_next} to next level)
                </p>
              </div>
            </div>
            <span className="font-display text-2xl font-bold tf-accent-text">
              {snap.level_progress_pct.toFixed(0)}%
            </span>
          </div>
          <ProgressBar value={snap.level_progress_pct} />
          <div className="flex flex-wrap gap-4 pt-1 font-mono-tech text-[11px] text-[var(--text-muted)]">
            <span>Tasks: <strong className="text-[var(--text)]">+{snap.xp_breakdown.tasks}</strong></span>
            <span>Focus: <strong className="text-[var(--text)]">+{snap.xp_breakdown.focus}</strong></span>
            <span>Reflections: <strong className="text-[var(--text)]">+{snap.xp_breakdown.reflections}</strong></span>
          </div>
        </div>

        <div className="tf-card p-5 flex flex-col justify-center space-y-3">
          <div className="flex items-center gap-2 text-amber-500">
            <Flame className="h-5 w-5" />
            <span className="font-mono-tech text-xs font-semibold uppercase tracking-wider">Daily Streak</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-4xl font-bold text-[var(--text)]">{snap.current_streak}</span>
            <span className="text-sm text-[var(--text-muted)]">days</span>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Longest streak: <strong className="text-[var(--text)]">{snap.longest_streak} days</strong>
          </p>
        </div>
      </div>

      {/* Weekly Challenges */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-[var(--accent-2)]" />
          <h3 className="font-display text-sm font-semibold text-[var(--text)]">Weekly Challenges</h3>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {snap.weekly_challenges.map((ch) => {
            const pct = Math.min(100, Math.round((ch.current / Math.max(1, ch.target)) * 100));
            return (
              <div key={ch.id} className="tf-card p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-[var(--text)]">{ch.title}</h4>
                    <p className="text-xs text-[var(--text-muted)]">{ch.description}</p>
                  </div>
                  <span className="font-mono-tech rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-2)]">
                    +{ch.reward_xp} XP
                  </span>
                </div>
                <ProgressBar value={pct} />
                <div className="flex items-center justify-between font-mono-tech text-[10px] text-[var(--text-muted)]">
                  <span>{ch.current} / {ch.target}</span>
                  <span className={ch.completed ? 'text-emerald-400 font-semibold' : ''}>
                    {ch.completed ? 'COMPLETED' : `${pct}%`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Badges */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-[var(--accent-2)]" />
          <h3 className="font-display text-sm font-semibold text-[var(--text)]">
            Achievement Badges ({snap.badges.filter((b) => b.unlocked).length}/{snap.badges.length})
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {snap.badges.map((b) => (
            <div
              key={b.id}
              className={cn(
                'tf-card p-4 space-y-2',
                b.unlocked ? 'border-emerald-500/40' : 'opacity-65'
              )}
            >
              <div className="flex items-center justify-between">
                <div
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-xl',
                    b.unlocked ? 'bg-emerald-500/15 text-emerald-400' : 'bg-[var(--surface-muted)] text-[var(--text-muted)]'
                  )}
                >
                  {b.unlocked ? <Award className="h-4.5 w-4.5" /> : <Lock className="h-4 w-4" />}
                </div>
                <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                  {b.progress}/{b.target}
                </span>
              </div>
              <h4 className="text-sm font-semibold text-[var(--text)]">{b.title}</h4>
              <p className="text-xs text-[var(--text-muted)]">{b.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
