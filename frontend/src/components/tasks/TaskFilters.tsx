import React from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '../ui';

interface TaskFiltersProps {
  search: string;
  onSearchChange: (val: string) => void;
  priority: string;
  onPriorityChange: (val: string) => void;
  status?: string;
  onStatusChange?: (val: string) => void;
  category: string;
  onCategoryChange: (val: string) => void;
  categories: string[];
  dueDateFrom?: string;
  onDueDateFromChange?: (val: string) => void;
  onClear: () => void;
  showStatus?: boolean;
}

export function TaskFilters({
  search,
  onSearchChange,
  priority,
  onPriorityChange,
  status = 'all',
  onStatusChange,
  category,
  onCategoryChange,
  categories,
  dueDateFrom = '',
  onDueDateFromChange,
  onClear,
  showStatus = true,
}: TaskFiltersProps) {
  const hasFilters =
    search !== '' ||
    priority !== 'all' ||
    (showStatus && status !== 'all') ||
    category !== 'all' ||
    dueDateFrom !== '';

  return (
    <div className="tf-card p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search tasks..."
            className="tf-input h-9 w-full pl-9 pr-3 text-sm"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <SlidersHorizontal className="hidden h-4 w-4 text-[var(--text-muted)] sm:block" />

          <select
            value={priority}
            onChange={(e) => onPriorityChange(e.target.value)}
            aria-label="Filter by priority"
            className="tf-input h-9 px-2.5 text-xs font-medium"
          >
            <option value="all">All Priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          {showStatus && onStatusChange && (
            <select
              value={status}
              onChange={(e) => onStatusChange(e.target.value)}
              aria-label="Filter by status"
              className="tf-input h-9 px-2.5 text-xs font-medium"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="overdue">Overdue</option>
            </select>
          )}

          <select
            value={category}
            onChange={(e) => onCategoryChange(e.target.value)}
            aria-label="Filter by category"
            className="tf-input h-9 px-2.5 text-xs font-medium"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {onDueDateFromChange && (
            <input
              type="date"
              value={dueDateFrom}
              onChange={(e) => onDueDateFromChange(e.target.value)}
              aria-label="Filter from date"
              className="tf-input h-9 px-2.5 text-xs"
            />
          )}

          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={onClear}>
              <X className="h-3.5 w-3.5" />
              Clear
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
