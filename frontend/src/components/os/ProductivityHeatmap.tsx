import React from 'react';
import { cn } from '../../lib/utils';
import type { HeatmapData } from '../../types';

const LEVEL_CLASSES = [
  'bg-[var(--surface-muted)] border-[var(--border)]',
  'bg-indigo-500/25 border-indigo-500/30',
  'bg-indigo-500/50 border-indigo-400/50',
  'bg-cyan-500/65 border-cyan-400/60',
  'bg-emerald-400 border-emerald-300 shadow-[0_0_8px_rgba(52,211,153,0.45)]',
];

export function ProductivityHeatmap({ data }: { data: HeatmapData }) {
  // Organize days into columns of 7 (weeks)
  const weeks: typeof data.days[] = [];
  for (let i = 0; i < data.days.length; i += 7) {
    weeks.push(data.days.slice(i, i + 7));
  }

  return (
    <div className="tf-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-[var(--text)]">
            Productivity Heatmap
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            {data.total_completed} tasks completed · {data.total_focus_minutes} focus mins · {data.active_days} active days
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-[10px] font-mono-tech text-[var(--text-muted)]">
          <span>Less</span>
          {LEVEL_CLASSES.map((cls, i) => (
            <span key={i} className={cn('h-3 w-3 rounded-[3px] border', cls)} />
          ))}
          <span>More</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-1">
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-1">
              {week.map((day) => (
                <div
                  key={day.date}
                  title={`${day.date}: ${day.completed} task(s), ${day.focus_minutes} focus min`}
                  className={cn(
                    'h-3.5 w-3.5 rounded-[3px] border transition-transform hover:scale-125',
                    LEVEL_CLASSES[day.level] || LEVEL_CLASSES[0]
                  )}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
