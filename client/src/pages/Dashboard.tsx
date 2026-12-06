import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  ArrowRight,
  AlertTriangle,
  Plus,
} from 'lucide-react';
import { api } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/format';
import { useAuthStore } from '@/store/auth.store';
import { StatCard } from '@/components/StatCard';
import { CashflowChart } from '@/components/charts/CashflowChart';
import { CategoryPieChart } from '@/components/charts/CategoryPieChart';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton, StatCardSkeleton, TableSkeleton } from '@/components/ui/loader';
import { cn } from '@/lib/utils';
import type {
  ApiSuccessResponse,
  BudgetWithUsage,
  CashflowReportItem,
  CategoryReportItem,
  PaginatedResponse,
  Transaction,
  TransactionSummary,
} from '@/types/api';

export function DashboardPage() {
  const { displayCurrency, user } = useAuthStore();
  const baseCurrency = user?.baseCurrency || displayCurrency;

  const now = new Date();
  const currentMonthParam = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const summaryQuery = useQuery({
    queryKey: ['transactions-summary'],
    queryFn: async () => {
      const { data } = await api.get<ApiSuccessResponse<TransactionSummary>>(
        '/transactions/summary'
      );
      return data.data;
    },
  });

  const cashflowQuery = useQuery({
    queryKey: ['report-cashflow', 6],
    queryFn: async () => {
      const { data } = await api.get<ApiSuccessResponse<CashflowReportItem[]>>(
        '/reports/cashflow?months=6'
      );
      return data.data;
    },
  });

  const categoryReportQuery = useQuery({
    queryKey: ['report-category', currentMonthParam, 'EXPENSE'],
    queryFn: async () => {
      const { data } = await api.get<ApiSuccessResponse<CategoryReportItem[]>>(
        `/reports/category?month=${currentMonthParam}&type=EXPENSE`
      );
      return data.data;
    },
  });

  const recentTxQuery = useQuery({
    queryKey: ['transactions-recent'],
    queryFn: async () => {
      const { data } = await api.get<PaginatedResponse<Transaction>>(
        '/transactions?page=1&limit=10&sortBy=date&sortOrder=desc'
      );
      return data.data;
    },
  });

  const budgetsQuery = useQuery({
    queryKey: ['budgets'],
    queryFn: async () => {
      const { data } = await api.get<ApiSuccessResponse<BudgetWithUsage[]>>('/budgets');
      return data.data;
    },
  });

  const summary = summaryQuery.data;
  const totalIncome = parseFloat(summary?.totalIncome ?? '0') || 0;
  const totalExpense = parseFloat(summary?.totalExpense ?? '0') || 0;
  const balance = parseFloat(summary?.balance ?? '0') || 0;
  const savingsRate =
    totalIncome > 0 ? Math.max(0, ((totalIncome - totalExpense) / totalIncome) * 100) : 0;

  const recentTen = recentTxQuery.data ?? [];
  const budgets = budgetsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Dashboard
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Overview of your income, expenses, budgets, and cashflow
          </p>
        </div>
        <Link
          to="/reports"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 hover:text-emerald-700"
        >
          Open full reports <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Top 4 Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryQuery.isLoading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <StatCard
              title="Total Balance"
              value={formatCurrency(balance, baseCurrency)}
              subtitle="Net income minus expenses"
              icon={Wallet}
              tone="slate"
            />
            <StatCard
              title="Total Income"
              value={formatCurrency(totalIncome, baseCurrency)}
              subtitle="All recorded inflows"
              icon={TrendingUp}
              tone="emerald"
            />
            <StatCard
              title="Total Expense"
              value={formatCurrency(totalExpense, baseCurrency)}
              subtitle="All recorded outflows"
              icon={TrendingDown}
              tone="rose"
            />
            <StatCard
              title="Savings Rate"
              value={`${savingsRate.toFixed(1)}%`}
              subtitle={totalIncome > 0 ? 'Of total income saved' : 'Add income to calculate'}
              icon={PiggyBank}
              tone="sky"
            />
          </>
        )}
      </div>

      {/* Charts Row (Connected to /api/reports/cashflow & /api/reports/category) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Monthly Cashflow</CardTitle>
            <CardDescription>Last 6 months Income vs. Expense</CardDescription>
          </CardHeader>
          <CardContent>
            {cashflowQuery.isLoading ? (
              <Skeleton className="h-72 w-full" />
            ) : (
              <CashflowChart data={cashflowQuery.data ?? []} currency={baseCurrency} />
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Expense by Category</CardTitle>
            <CardDescription>Current month spending distribution</CardDescription>
          </CardHeader>
          <CardContent>
            {categoryReportQuery.isLoading ? (
              <Skeleton className="h-72 w-full" />
            ) : (
              <CategoryPieChart
                items={categoryReportQuery.data ?? []}
                currency={baseCurrency}
                centerLabel="Total Expense"
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Budget Progress Bars & Recent Transactions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Budget Progress</CardTitle>
              <CardDescription>Red alert when spending exceeds 80%</CardDescription>
            </div>
            <Link to="/budgets" className="text-xs font-medium text-emerald-600 hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            {budgetsQuery.isLoading ? (
              <TableSkeleton rows={4} />
            ) : budgets.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                No budgets configured yet.
              </p>
            ) : (
              budgets.slice(0, 5).map((b) => {
                const isAlert = b.percentageUsed > 80 || b.isOverBudget;
                return (
                  <div key={b.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                        {isAlert && <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />}
                        {b.category?.name}
                      </span>
                      <span
                        className={cn(
                          'text-xs font-semibold',
                          isAlert ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500'
                        )}
                      >
                        {formatCurrency(b.spent, baseCurrency)} /{' '}
                        {formatCurrency(b.amount, baseCurrency)} ({b.percentageUsed.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all',
                          isAlert ? 'bg-rose-500' : 'bg-emerald-500'
                        )}
                        style={{ width: `${Math.min(100, b.percentageUsed)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent Transactions</CardTitle>
              <CardDescription>Last 10 recorded transactions</CardDescription>
            </div>
            <Link
              to="/transactions"
              className="text-xs font-medium text-emerald-600 hover:underline"
            >
              See all
            </Link>
          </CardHeader>
          <CardContent>
            {recentTxQuery.isLoading ? (
              <TableSkeleton rows={5} />
            ) : recentTen.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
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
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                      <th className="pb-2.5 font-medium">Date</th>
                      <th className="pb-2.5 font-medium">Description</th>
                      <th className="pb-2.5 font-medium">Category</th>
                      <th className="pb-2.5 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {recentTen.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="whitespace-nowrap py-3 text-xs text-slate-500">
                          {formatDate(tx.date)}
                        </td>
                        <td className="max-w-[200px] truncate py-3 font-medium text-slate-900 dark:text-slate-100">
                          {tx.description || '-'}
                        </td>
                        <td className="py-3">
                          <Badge variant="default">{tx.category?.name ?? 'Other'}</Badge>
                        </td>
                        <td
                          className={cn(
                            'whitespace-nowrap py-3 text-right font-semibold',
                            tx.type === 'INCOME'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          )}
                        >
                          {tx.type === 'INCOME' ? '+' : '-'}
                          {formatCurrency(tx.amount, tx.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
