import { Link } from 'react-router-dom';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Legend,
} from 'recharts';
import { Plus } from 'lucide-react';
import { formatCurrency } from '@/lib/format';
import { Button } from '@/components/ui/button';
import type { CategoryReportItem } from '@/types/api';

const FALLBACK_COLORS = [
  '#10b981',
  '#3b82f6',
  '#f97316',
  '#8b5cf6',
  '#ec4899',
  '#ef4444',
  '#14b8a6',
  '#f59e0b',
];

interface CategoryPieChartProps {
  items: CategoryReportItem[];
  currency: string;
  centerLabel?: string;
}

export function CategoryPieChart({
  items,
  currency,
  centerLabel = 'Total Expense',
}: CategoryPieChartProps) {
  const chartItems = items
    .filter((i) => i.total > 0)
    .map((item, idx) => ({
      name: item.categoryName,
      value: item.total,
      color: item.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
    }));

  const grandTotal = chartItems.reduce((acc, item) => acc + item.value, 0);

  if (chartItems.length === 0) {
    return (
      <div className="flex h-72 flex-col items-center justify-center gap-3 text-center">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          No transactions yet - Add your first transaction
        </p>
        <Link to="/transactions">
          <Button size="sm">
            <Plus className="h-4 w-4" />
            Add Transaction
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="relative h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={chartItems}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="46%"
            innerRadius={62}
            outerRadius={92}
            paddingAngle={3}
          >
            {chartItems.map((entry, idx) => (
              <Cell key={`cell-${idx}`} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value) => formatCurrency(Number(value ?? 0), currency)}
            contentStyle={{
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
        </PieChart>
      </ResponsiveContainer>

      {/* Center Label */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-7">
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {centerLabel}
        </span>
        <span className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">
          {formatCurrency(grandTotal, currency)}
        </span>
      </div>
    </div>
  );
}
