import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Download,
  FileText,
  TrendingUp,
  TrendingDown,
  Wallet,
  PiggyBank,
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
  Sparkles,
  Plus,
} from 'lucide-react';
import { api, getApiErrorMessage } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import { useAuthStore } from '@/store/auth.store';
import { toast } from '@/store/toast.store';
import { CashflowChart } from '@/components/charts/CashflowChart';
import { CategoryPieChart } from '@/components/charts/CategoryPieChart';
import { DailyTrendChart } from '@/components/charts/DailyTrendChart';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton, StatCardSkeleton } from '@/components/ui/loader';
import { cn } from '@/lib/utils';
import type {
  ApiSuccessResponse,
  BudgetBurnItem,
  CashflowReportItem,
  CategoryReportItem,
  MonthlyReport,
} from '@/types/api';

const MONTHS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

type ReportTypeFilter = 'EXPENSE' | 'INCOME' | 'ALL';

function computeDeltaPercent(current: number, previous: number): number | null {
  if (previous === 0) return current > 0 ? 100 : null;
  return Number((((current - previous) / Math.abs(previous)) * 100).toFixed(1));
}

interface KpiCardProps {
  title: string;
  value: string;
  deltaPercent: number | null;
  positiveIsGood?: boolean;
  icon: typeof Wallet;
}

function ReportKpiCard({
  title,
  value,
  deltaPercent,
  positiveIsGood = true,
  icon: Icon,
}: KpiCardProps) {
  const isUp = deltaPercent !== null && deltaPercent >= 0;
  const isGood = deltaPercent === null ? true : positiveIsGood ? isUp : !isUp;

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{title}</p>
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
        {value}
      </p>
      <div className="mt-1.5 flex items-center gap-1 text-xs">
        {deltaPercent !== null ? (
          <>
            {isUp ? (
              <ArrowUpRight
                className={cn('h-3.5 w-3.5', isGood ? 'text-emerald-600' : 'text-rose-600')}
              />
            ) : (
              <ArrowDownRight
                className={cn('h-3.5 w-3.5', isGood ? 'text-emerald-600' : 'text-rose-600')}
              />
            )}
            <span className={cn('font-semibold', isGood ? 'text-emerald-600' : 'text-rose-600')}>
              {Math.abs(deltaPercent)}%
            </span>
            <span className="text-slate-400">vs last month</span>
          </>
        ) : (
          <span className="text-slate-400">No prior month baseline</span>
        )}
      </div>
    </Card>
  );
}

export function ReportsPage() {
  const now = new Date();
  const { user, displayCurrency } = useAuthStore();
  const currency = user?.baseCurrency || displayCurrency;

  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [typeFilter, setTypeFilter] = useState<ReportTypeFilter>('EXPENSE');
  const [exportingCsv, setExportingCsv] = useState(false);

  const monthParam = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
  const years = [now.getFullYear() - 2, now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];

  const monthlyQuery = useQuery({
    queryKey: ['report-monthly', selectedYear, selectedMonth],
    queryFn: async () => {
      const { data } = await api.get<ApiSuccessResponse<MonthlyReport>>(
        `/reports/monthly?year=${selectedYear}&month=${selectedMonth}`
      );
      return data.data;
    },
  });

  const categoryQuery = useQuery({
    queryKey: ['report-category', monthParam, typeFilter],
    queryFn: async () => {
      const { data } = await api.get<ApiSuccessResponse<CategoryReportItem[]>>(
        `/reports/category?month=${monthParam}&type=${typeFilter}`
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

  const budgetBurnQuery = useQuery({
    queryKey: ['report-budget-burn'],
    queryFn: async () => {
      const { data } = await api.get<ApiSuccessResponse<BudgetBurnItem[]>>(
        '/reports/budget-burn'
      );
      return data.data;
    },
  });

  const insights = useMemo<string[]>(() => {
    const list: string[] = [];
    const monthly = monthlyQuery.data;
    const categories = categoryQuery.data ?? [];
    const burns = budgetBurnQuery.data ?? [];

    if (categories.length > 0 && typeFilter !== 'INCOME') {
      const top = categories[0];
      if (top.vsLastMonthPercent !== null) {
        const direction = top.vsLastMonthPercent >= 0 ? 'more' : 'less';
        list.push(
          `Your top spend is ${top.categoryName} (${top.percentage.toFixed(0)}%) - ${Math.abs(top.vsLastMonthPercent)}% ${direction} than last month.`
        );
      } else {
        list.push(
          `Your top spend is ${top.categoryName} (${top.percentage.toFixed(0)}% of monthly spending).`
        );
      }
    }

    if (monthly && monthly.transactionCount > 0) {
      if (monthly.netSavings >= 0) {
        list.push(
          `You are on track to save ${formatCurrency(monthly.netSavings, currency)} this month (${monthly.savingsRate.toFixed(1)}% savings rate).`
        );
      } else {
        list.push(
          `Expenses exceed income by ${formatCurrency(Math.abs(monthly.netSavings), currency)} this month.`
        );
      }
    }

    const overspending = burns.filter((b) => b.projectedOverspend);
    if (overspending.length > 0) {
      list.push(
        `${overspending.length} budget${overspending.length > 1 ? 's' : ''} (${overspending
          .map((b) => b.categoryName)
          .join(', ')}) ${overspending.length > 1 ? 'are' : 'is'} projected to overspend at your current burn rate.`
      );
    }

    return list;
  }, [monthlyQuery.data, categoryQuery.data, budgetBurnQuery.data, typeFilter, currency]);

  async function handleExportCsv() {
    setExportingCsv(true);
    try {
      const response = await api.get<Blob>('/reports/export?format=csv', {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `expense-report-${monthParam}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('CSV Exported', 'Your transactions CSV download has started.');
    } catch (err) {
      toast.error('Export Failed', getApiErrorMessage(err));
    } finally {
      setExportingCsv(false);
    }
  }

  function handleExportPdfStub() {
    console.log('[Reports] Export PDF requested for', {
      year: selectedYear,
      month: selectedMonth,
      typeFilter,
      summary: monthlyQuery.data,
    });
    toast.info('PDF Export (Stub)', 'PDF generation logged to console — coming soon!');
  }

  const monthly = monthlyQuery.data;
  const incomeDelta = monthly
    ? computeDeltaPercent(monthly.totalIncome, monthly.previousMonth.totalIncome)
    : null;
  const expenseDelta = monthly
    ? computeDeltaPercent(monthly.totalExpense, monthly.previousMonth.totalExpense)
    : null;
  const savingsDelta = monthly
    ? computeDeltaPercent(monthly.netSavings, monthly.previousMonth.netSavings)
    : null;
  const rateDelta = monthly
    ? Number((monthly.savingsRate - monthly.previousMonth.savingsRate).toFixed(1))
    : null;

  const burns = budgetBurnQuery.data ?? [];

  return (
    <div className="space-y-6">
      {/* Header & Top Filters */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Reports &amp; Analytics
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Cashflow trends, category distribution, daily burn rate, and smart insights
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="w-36"
          >
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="w-24"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>

          {/* Type Toggle */}
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
            {(['ALL', 'EXPENSE', 'INCOME'] as ReportTypeFilter[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                  typeFilter === t
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                )}
              >
                {t === 'ALL' ? 'All' : t === 'EXPENSE' ? 'Expense' : 'Income'}
              </button>
            ))}
          </div>

          <Button size="sm" onClick={handleExportCsv} isLoading={exportingCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button size="sm" variant="outline" onClick={handleExportPdfStub}>
            <FileText className="h-4 w-4" />
            Export PDF
          </Button>
        </div>
      </div>

      {/* Auto-generated Insights */}
      {insights.length > 0 && (
        <Card className="border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/20">
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                  Smart Financial Insights
                </p>
                <ul className="space-y-1 text-sm text-emerald-800 dark:text-emerald-300">
                  {insights.map((text, idx) => (
                    <li key={idx}>• {text}</li>
                  ))}
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {monthlyQuery.isLoading ? (
          <>
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </>
        ) : (
          <>
            <ReportKpiCard
              title="Total Income"
              value={formatCurrency(monthly?.totalIncome ?? 0, currency)}
              deltaPercent={incomeDelta}
              positiveIsGood={true}
              icon={TrendingUp}
            />
            <ReportKpiCard
              title="Total Expense"
              value={formatCurrency(monthly?.totalExpense ?? 0, currency)}
              deltaPercent={expenseDelta}
              positiveIsGood={false}
              icon={TrendingDown}
            />
            <ReportKpiCard
              title="Net Savings"
              value={formatCurrency(monthly?.netSavings ?? 0, currency)}
              deltaPercent={savingsDelta}
              positiveIsGood={true}
              icon={Wallet}
            />
            <ReportKpiCard
              title="Savings Rate"
              value={`${(monthly?.savingsRate ?? 0).toFixed(1)}%`}
              deltaPercent={rateDelta}
              positiveIsGood={true}
              icon={PiggyBank}
            />
          </>
        )}
      </div>

      {/* Cashflow Bar + Category Pie */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>6-Month Cashflow</CardTitle>
            <CardDescription>Monthly Income (green) vs. Expense (red)</CardDescription>
          </CardHeader>
          <CardContent>
            {cashflowQuery.isLoading ? (
              <Skeleton className="h-72 w-full" />
            ) : (
              <CashflowChart data={cashflowQuery.data ?? []} currency={currency} />
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Category Breakdown</CardTitle>
            <CardDescription>
              {typeFilter === 'INCOME' ? 'Income' : 'Expense'} share for {monthParam}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {categoryQuery.isLoading ? (
              <Skeleton className="h-72 w-full" />
            ) : (
              <CategoryPieChart
                items={categoryQuery.data ?? []}
                currency={currency}
                centerLabel={typeFilter === 'INCOME' ? 'Total Income' : 'Total Expense'}
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Daily Trend AreaChart */}
      <Card>
        <CardHeader>
          <CardTitle>Daily Trend ({monthParam})</CardTitle>
          <CardDescription>Day-by-day spending velocity across the selected month</CardDescription>
        </CardHeader>
        <CardContent>
          {monthlyQuery.isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <DailyTrendChart
              data={monthly?.dailyBreakdown ?? []}
              currency={currency}
              mode={typeFilter}
            />
          )}
        </CardContent>
      </Card>

      {/* Budget Burn Section */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Budget Burn Rate</CardTitle>
            <CardDescription>
              Daily allowance remaining and projected overspend alerts
            </CardDescription>
          </div>
          <Link to="/budgets" className="text-xs font-medium text-emerald-600 hover:underline">
            Manage budgets
          </Link>
        </CardHeader>
        <CardContent>
          {budgetBurnQuery.isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : burns.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No transactions yet - Add your first transaction or create a budget
              </p>
              <Link to="/budgets">
                <Button size="sm">
                  <Plus className="h-4 w-4" />
                  Create Budget
                </Button>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {burns.map((item) => (
                <div
                  key={item.budgetId}
                  className={cn(
                    'rounded-2xl border p-4 space-y-3',
                    item.projectedOverspend
                      ? 'border-rose-300 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20'
                      : 'border-slate-200 dark:border-slate-800'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {item.categoryName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatCurrency(item.spent, currency)} /{' '}
                        {formatCurrency(item.budgetAmount, currency)} ({item.daysLeft} days left)
                      </p>
                    </div>
                    <Badge variant={item.projectedOverspend ? 'danger' : 'success'}>
                      {item.percentageUsed.toFixed(0)}%
                    </Badge>
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all',
                        item.projectedOverspend ? 'bg-rose-600' : 'bg-emerald-500'
                      )}
                      style={{ width: `${Math.min(100, item.percentageUsed)}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {formatCurrency(item.remainingPerDay, currency)} / day bacha hai
                    </span>
                    <span className="text-slate-500">
                      Burn: {formatCurrency(item.dailyBurnRate, currency)}/day
                    </span>
                  </div>

                  {item.projectedOverspend && (
                    <div className="flex items-center gap-1.5 rounded-xl bg-rose-100/80 dark:bg-rose-950/60 px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      Projected overspend at current daily burn rate!
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
