import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useToastStore } from '@/store/toast.store';
import { cn } from '@/lib/utils';

export function Toaster() {
  const { toasts, removeToast } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-20 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 sm:bottom-5">
      {toasts.map((item) => {
        const Icon =
          item.variant === 'success'
            ? CheckCircle2
            : item.variant === 'error'
              ? AlertCircle
              : Info;

        return (
          <div
            key={item.id}
            className={cn(
              'flex items-start gap-3 rounded-2xl border p-4 shadow-lg backdrop-blur-sm',
              item.variant === 'success' &&
                'border-emerald-200 bg-white dark:border-emerald-900 dark:bg-slate-900',
              item.variant === 'error' &&
                'border-rose-200 bg-white dark:border-rose-900 dark:bg-slate-900',
              item.variant === 'info' &&
                'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
            )}
          >
            <Icon
              className={cn(
                'mt-0.5 h-5 w-5 shrink-0',
                item.variant === 'success' && 'text-emerald-600',
                item.variant === 'error' && 'text-rose-600',
                item.variant === 'info' && 'text-sky-600'
              )}
            />
            <div className="flex-1 text-sm">
              <p className="font-medium text-slate-900 dark:text-slate-100">{item.title}</p>
              {item.description && (
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {item.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => removeToast(item.id)}
              aria-label="Dismiss toast"
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
