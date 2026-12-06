import { AlertTriangle, Pencil, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { BudgetWithUsage } from '@/types/api';

interface BudgetCardProps {
  budget: BudgetWithUsage;
  currency: string;
  onEdit?: (budget: BudgetWithUsage) => void;
  onDelete?: (budget: BudgetWithUsage) => void;
}

export function BudgetCard({ budget, currency, onEdit, onDelete }: BudgetCardProps) {
  const isAlert = budget.percentageUsed > 80 || budget.isOverBudget;
  const clampedPercent = Math.min(100, Math.max(0, budget.percentageUsed));

  return (
    <Card
      className={cn(
        'p-5 transition-all',
        isAlert && 'border-rose-300 dark:border-rose-900/80 ring-1 ring-rose-200/60 dark:ring-rose-900/40'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-slate-900 dark:text-slate-100">
              {budget.category?.name ?? 'Category'}
            </h3>
            <Badge variant={isAlert ? 'danger' : 'success'}>{budget.period}</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Spent {formatCurrency(budget.spent, currency)} of {formatCurrency(budget.amount, currency)}
          </p>
        </div>

        <div className="flex items-center gap-1">
          {onEdit && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(budget)}
              aria-label="Edit budget"
            >
              <Pencil className="h-4 w-4" />
            </Button>
          )}
          {onDelete && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onDelete(budget)}
              aria-label="Delete budget"
            >
              <Trash2 className="h-4 w-4 text-rose-500" />
            </Button>
          )}
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={cn(
              'h-full rounded-full transition-all duration-300',
              budget.isOverBudget
                ? 'bg-rose-600'
                : isAlert
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
            )}
            style={{ width: `${clampedPercent}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-xs">
          <span
            className={cn(
              'font-semibold',
              isAlert ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
            )}
          >
            {budget.percentageUsed.toFixed(1)}% used
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            {budget.isOverBudget
              ? `Over by ${formatCurrency(Math.abs(parseFloat(budget.remaining)), currency)}`
              : `${formatCurrency(budget.remaining, currency)} left`}
          </span>
        </div>

        {isAlert && (
          <div className="flex items-center gap-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              {budget.isOverBudget
                ? 'Budget limit exceeded!'
                : `Alert: Exceeded ${budget.alertThreshold}% threshold`}
            </span>
          </div>
        )}
      </div>
    </Card>
  );
}
