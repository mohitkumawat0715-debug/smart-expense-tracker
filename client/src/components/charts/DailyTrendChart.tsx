import { Link } from 'react-router-dom';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Plus } from 'lucide-react';
import { formatCurrency } from '@/lib/format';
import { Button } from '@/components/ui/button';
import type { DailyBreakdownPoint } from '@/types/api';

interface DailyTrendChartProps {
  data: DailyBreakdownPoint[];
  currency: string;
  mode?: 'EXPENSE' | 'INCOME' | 'ALL';
}

export function DailyTrendChart({ data, currency, mode = 'EXPENSE' }: DailyTrendChartProps) {
  const hasAny = data.some((d) => d.expense > 0 || d.income > 0);

  if (data.length === 0 || !hasAny) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-3 text-center">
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

  const formatted = data.map((d) => ({
    ...d,
    day: d.date.slice(-2),
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={formatted} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
          <XAxis
            dataKey="day"
            tick={{ fontSize: 11, fill: '#64748b' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#64748b' }}
            axisLine={false}
            tickLine={false}
            width={65}
          />
          <Tooltip
            labelFormatter={(label) => `Day ${label}`}
            formatter={(value) => formatCurrency(Number(value ?? 0), currency)}
            contentStyle={{
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              fontSize: '12px',
            }}
          />
          {(mode === 'EXPENSE' || mode === 'ALL') && (
            <Area
              type="monotone"
              dataKey="expense"
              name="Expense"
              stroke="#f43f5e"
              strokeWidth={2}
              fill="url(#expenseGrad)"
            />
          )}
          {(mode === 'INCOME' || mode === 'ALL') && (
            <Area
              type="monotone"
              dataKey="income"
              name="Income"
              stroke="#10b981"
              strokeWidth={2}
              fill="url(#incomeGrad)"
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
