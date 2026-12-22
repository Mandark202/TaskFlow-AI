import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Inbox,
  Info,
  Loader2,
  Plus,
  X,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '../ui';
import { useToast } from '../../context/ToastContext';
import { cn } from '../../lib/utils';

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-[var(--text-muted)]">
      <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
      <p className="mt-3 text-sm">{label}</p>
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
      <div className="flex items-center gap-2.5">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="tf-card flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface-muted)] text-[var(--text-muted)]">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-[var(--text)]">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-[var(--text-muted)]">{description}</p>
      {actionLabel && onAction && (
        <Button onClick={onAction} className="mt-5">
          <Plus className="h-4 w-4" />
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[70] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
      {toasts.map((t) => {
        const iconMap = {
          success: <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />,
          error: <AlertCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />,
          warning: <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />,
          info: <Info className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />,
        };
        return (
          <div
            key={t.id}
            className={cn(
              'animate-fade-in flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 shadow-xl'
            )}
          >
            {iconMap[t.type]}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[var(--text)]">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">{t.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
