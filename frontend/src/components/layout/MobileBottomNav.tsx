import React from 'react';
import { NavLink } from 'react-router-dom';
import { CheckSquare, LayoutDashboard, Menu, Plus, Timer } from 'lucide-react';
import { cn } from '../../lib/utils';

export function MobileBottomNav({
  onQuickAdd,
  onOpenMenu,
}: {
  onQuickAdd: () => void;
  onOpenMenu: () => void;
}) {
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-medium transition-colors',
      isActive ? 'text-[var(--accent-2)]' : 'text-[var(--text-muted)]'
    );

  return (
    <nav className="tf-glass-panel safe-pb fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t px-2 pt-1.5 lg:hidden">
      <NavLink to="/" end className={linkClass}>
        <LayoutDashboard className="h-5 w-5" />
        <span>Home</span>
      </NavLink>

      <NavLink to="/today" className={linkClass}>
        <CheckSquare className="h-5 w-5" />
        <span>Today</span>
      </NavLink>

      <div className="flex flex-1 items-center justify-center">
        <button
          type="button"
          onClick={onQuickAdd}
          aria-label="Quick add task"
          className="tf-brand-orb -mt-6 flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg transition-transform active:scale-95 cursor-pointer"
        >
          <Plus className="h-6 w-6" />
        </button>
      </div>

      <NavLink to="/focus" className={linkClass}>
        <Timer className="h-5 w-5" />
        <span>Focus</span>
      </NavLink>

      <button
        type="button"
        onClick={onOpenMenu}
        className="flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-medium text-[var(--text-muted)] cursor-pointer"
      >
        <Menu className="h-5 w-5" />
        <span>More</span>
      </button>
    </nav>
  );
}
