import { BudgetPeriod, Prisma, TransactionType } from '@prisma/client';
import { Parser } from 'json2csv';
import { prisma } from '../utils/prisma';

export interface DailyBreakdownPoint {
  date: string;
  income: number;
  expense: number;
}

export interface MonthlyComparison {
  totalIncome: number;
  totalExpense: number;
  netSavings: number;
  savingsRate: number;
}

export interface MonthlyReportResult {
  year: number;
  month: number;
  totalIncome: number;
  totalExpense: number;
  netSavings: number;
  savingsRate: number;
  transactionCount: number;
  previousMonth: MonthlyComparison;
  dailyBreakdown: DailyBreakdownPoint[];
}

export interface CategoryReportItem {
  categoryId: string;
  categoryName: string;
  color: string | null;
  total: number;
  percentage: number;
  count: number;
  vsLastMonthPercent: number | null;
}

export interface CashflowReportItem {
  month: string;
  yearMonth: string;
  income: number;
  expense: number;
  savings: number;
}

export interface BudgetBurnItem {
  budgetId: string;
  categoryName: string;
  period: BudgetPeriod;
  budgetAmount: number;
  spent: number;
  remaining: number;
  percentageUsed: number;
  dailyBurnRate: number;
  remainingPerDay: number;
  projectedOverspend: boolean;
  daysLeft: number;
}

const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function getMonthBounds(year: number, month: number): { start: Date; end: Date } {
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  return { start, end };
}

function getPreviousMonth(year: number, month: number): { year: number; month: number } {
  if (month === 1) {
    return { year: year - 1, month: 12 };
  }
  return { year, month: month - 1 };
}

async function computeMonthTotals(
  userId: string,
  start: Date,
  end: Date
): Promise<{
  totalIncome: Prisma.Decimal;
  totalExpense: Prisma.Decimal;
  netSavings: Prisma.Decimal;
  savingsRate: number;
  transactionCount: number;
}> {
  const grouped = await prisma.transaction.groupBy({
    by: ['type'],
    where: {
      userId,
      date: { gte: start, lte: end },
    },
    _sum: { amountInBaseCurrency: true },
    _count: { _all: true },
  });

  let totalIncome = new Prisma.Decimal(0);
  let totalExpense = new Prisma.Decimal(0);
  let transactionCount = 0;

  for (const row of grouped) {
    transactionCount += row._count._all;
    const sum = row._sum.amountInBaseCurrency ?? new Prisma.Decimal(0);
    if (row.type === TransactionType.INCOME) {
      totalIncome = sum;
    } else {
      totalExpense = sum;
    }
  }

  const netSavings = totalIncome.sub(totalExpense).toDecimalPlaces(2);
  const savingsRate = totalIncome.gt(0)
    ? netSavings.div(totalIncome).mul(100).toDecimalPlaces(2).toNumber()
    : 0;

  return {
    totalIncome: totalIncome.toDecimalPlaces(2),
    totalExpense: totalExpense.toDecimalPlaces(2),
    netSavings,
    savingsRate,
    transactionCount,
  };
}

export async function getMonthlyReport(
  userId: string,
  year: number,
  month: number
): Promise<MonthlyReportResult> {
  const { start, end } = getMonthBounds(year, month);
  const prev = getPreviousMonth(year, month);
  const { start: prevStart, end: prevEnd } = getMonthBounds(prev.year, prev.month);

  const [currentTotals, previousTotals, dailyRows] = await Promise.all([
    computeMonthTotals(userId, start, end),
    computeMonthTotals(userId, prevStart, prevEnd),
    prisma.$queryRaw<
      Array<{ day: string; type: TransactionType; total: Prisma.Decimal | string }>
    >`
      SELECT
        TO_CHAR(DATE_TRUNC('day', "date"), 'YYYY-MM-DD') AS day,
        "type",
        COALESCE(SUM("amountInBaseCurrency"), 0) AS total
      FROM "transactions"
      WHERE "userId" = ${userId}
        AND "date" >= ${start}
        AND "date" <= ${end}
      GROUP BY 1, 2
      ORDER BY 1 ASC
    `,
  ]);

  const dailyMap = new Map<string, { income: number; expense: number }>();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  for (let d = 1; d <= daysInMonth; d += 1) {
    const key = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    dailyMap.set(key, { income: 0, expense: 0 });
  }

  for (const row of dailyRows) {
    const entry = dailyMap.get(row.day) ?? { income: 0, expense: 0 };
    const val = new Prisma.Decimal(row.total).toDecimalPlaces(2).toNumber();
    if (row.type === TransactionType.INCOME) {
      entry.income = val;
    } else {
      entry.expense = val;
    }
    dailyMap.set(row.day, entry);
  }

  const dailyBreakdown: DailyBreakdownPoint[] = Array.from(dailyMap.entries()).map(
    ([date, values]) => ({
      date,
      income: values.income,
      expense: values.expense,
    })
  );

  return {
    year,
    month,
    totalIncome: currentTotals.totalIncome.toNumber(),
    totalExpense: currentTotals.totalExpense.toNumber(),
    netSavings: currentTotals.netSavings.toNumber(),
    savingsRate: currentTotals.savingsRate,
    transactionCount: currentTotals.transactionCount,
    previousMonth: {
      totalIncome: previousTotals.totalIncome.toNumber(),
      totalExpense: previousTotals.totalExpense.toNumber(),
      netSavings: previousTotals.netSavings.toNumber(),
      savingsRate: previousTotals.savingsRate,
    },
    dailyBreakdown,
  };
}

export async function getCategoryReport(
  userId: string,
  monthStr?: string,
  type: 'INCOME' | 'EXPENSE' | 'ALL' = 'EXPENSE'
): Promise<CategoryReportItem[]> {
  const now = new Date();
  let year = now.getUTCFullYear();
  let month = now.getUTCMonth() + 1;

  if (monthStr) {
    const [y, m] = monthStr.split('-').map(Number);
    year = y;
    month = m;
  }

  const { start, end } = getMonthBounds(year, month);
  const prev = getPreviousMonth(year, month);
  const { start: prevStart, end: prevEnd } = getMonthBounds(prev.year, prev.month);

  const typeFilter = type === 'ALL' ? {} : { type: type as TransactionType };

  const [currentGroups, prevGroups] = await Promise.all([
    prisma.transaction.groupBy({
      by: ['categoryId'],
      where: {
        userId,
        ...typeFilter,
        date: { gte: start, lte: end },
      },
      _sum: { amountInBaseCurrency: true },
      _count: { _all: true },
    }),
    prisma.transaction.groupBy({
      by: ['categoryId'],
      where: {
        userId,
        ...typeFilter,
        date: { gte: prevStart, lte: prevEnd },
      },
      _sum: { amountInBaseCurrency: true },
    }),
  ]);

  if (currentGroups.length === 0) {
    return [];
  }

  const categoryIds = currentGroups.map((g) => g.categoryId);
  const categories = await prisma.category.findMany({
    where: { id: { in: categoryIds } },
    select: { id: true, name: true, color: true },
  });
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const prevMap = new Map(
    prevGroups.map((g) => [g.categoryId, g._sum.amountInBaseCurrency ?? new Prisma.Decimal(0)])
  );

  let grandTotal = new Prisma.Decimal(0);
  for (const g of currentGroups) {
    grandTotal = grandTotal.add(g._sum.amountInBaseCurrency ?? new Prisma.Decimal(0));
  }

  return currentGroups
    .map((group) => {
      const cat = catMap.get(group.categoryId);
      const totalDec = (group._sum.amountInBaseCurrency ?? new Prisma.Decimal(0)).toDecimalPlaces(
        2
      );
      const percentage = grandTotal.gt(0)
        ? totalDec.div(grandTotal).mul(100).toDecimalPlaces(2).toNumber()
        : 0;

      const prevDec = prevMap.get(group.categoryId);
      let vsLastMonthPercent: number | null = null;
      if (prevDec && prevDec.gt(0)) {
        vsLastMonthPercent = totalDec
          .sub(prevDec)
          .div(prevDec)
          .mul(100)
          .toDecimalPlaces(1)
          .toNumber();
      }

      return {
        categoryId: group.categoryId,
        categoryName: cat?.name ?? 'Other',
        color: cat?.color ?? null,
        total: totalDec.toNumber(),
        percentage,
        count: group._count._all,
        vsLastMonthPercent,
      };
    })
    .sort((a, b) => b.total - a.total);
}

export async function getCashflowReport(
  userId: string,
  months = 6
): Promise<CashflowReportItem[]> {
  const now = new Date();
  const startMonthDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1, 0, 0, 0, 0)
  );
  const endMonthDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999)
  );

  const rawRows = await prisma.$queryRaw<
    Array<{ ym: string; type: TransactionType; total: Prisma.Decimal | string }>
  >`
    SELECT
      TO_CHAR(DATE_TRUNC('month', "date"), 'YYYY-MM') AS ym,
      "type",
      COALESCE(SUM("amountInBaseCurrency"), 0) AS total
    FROM "transactions"
    WHERE "userId" = ${userId}
      AND "date" >= ${startMonthDate}
      AND "date" <= ${endMonthDate}
    GROUP BY 1, 2
    ORDER BY 1 ASC
  `;

  const rowMap = new Map<string, { income: Prisma.Decimal; expense: Prisma.Decimal }>();
  for (const row of rawRows) {
    const entry = rowMap.get(row.ym) ?? {
      income: new Prisma.Decimal(0),
      expense: new Prisma.Decimal(0),
    };
    const val = new Prisma.Decimal(row.total).toDecimalPlaces(2);
    if (row.type === TransactionType.INCOME) {
      entry.income = val;
    } else {
      entry.expense = val;
    }
    rowMap.set(row.ym, entry);
  }

  const result: CashflowReportItem[] = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = MONTH_SHORT_NAMES[d.getUTCMonth()];
    const entry = rowMap.get(ym) ?? {
      income: new Prisma.Decimal(0),
      expense: new Prisma.Decimal(0),
    };
    const savings = entry.income.sub(entry.expense).toDecimalPlaces(2);

    result.push({
      month: label,
      yearMonth: ym,
      income: entry.income.toNumber(),
      expense: entry.expense.toNumber(),
      savings: savings.toNumber(),
    });
  }

  return result;
}

function computeBudgetEndDate(
  startDate: Date,
  endDate: Date | null,
  period: BudgetPeriod
): Date {
  if (endDate) return endDate;
  const end = new Date(startDate.getTime());
  if (period === BudgetPeriod.WEEKLY) end.setDate(end.getDate() + 7);
  else if (period === BudgetPeriod.MONTHLY) end.setMonth(end.getMonth() + 1);
  else end.setFullYear(end.getFullYear() + 1);
  return end;
}

export async function getBudgetBurnReport(userId: string): Promise<BudgetBurnItem[]> {
  const now = new Date();
  const budgets = await prisma.budget.findMany({
    where: { userId },
    include: {
      category: {
        select: { name: true },
      },
    },
    orderBy: { startDate: 'desc' },
  });

  const MS_PER_DAY = 1000 * 60 * 60 * 24;

  const items = await Promise.all(
    budgets.map(async (budget) => {
      const effectiveEnd = computeBudgetEndDate(budget.startDate, budget.endDate, budget.period);

      const agg = await prisma.transaction.aggregate({
        where: {
          userId,
          categoryId: budget.categoryId,
          type: TransactionType.EXPENSE,
          date: {
            gte: budget.startDate,
            lte: effectiveEnd,
          },
        },
        _sum: { amountInBaseCurrency: true },
      });

      const budgetAmount = budget.amount.toDecimalPlaces(2);
      const spent = (agg._sum.amountInBaseCurrency ?? new Prisma.Decimal(0)).toDecimalPlaces(2);
      const remaining = budgetAmount.sub(spent).toDecimalPlaces(2);
      const percentageUsed = budgetAmount.gt(0)
        ? spent.div(budgetAmount).mul(100).toDecimalPlaces(2).toNumber()
        : 0;

      const totalDays = Math.max(
        1,
        Math.ceil((effectiveEnd.getTime() - budget.startDate.getTime()) / MS_PER_DAY)
      );
      const rawElapsed = Math.ceil((now.getTime() - budget.startDate.getTime()) / MS_PER_DAY);
      const daysElapsed = Math.min(totalDays, Math.max(1, rawElapsed));
      const daysLeft = Math.max(
        0,
        Math.ceil((effectiveEnd.getTime() - now.getTime()) / MS_PER_DAY)
      );

      const dailyBurnRate = spent.div(daysElapsed).toDecimalPlaces(2);
      const positiveRemaining = remaining.gt(0) ? remaining : new Prisma.Decimal(0);
      const remainingPerDay =
        daysLeft > 0
          ? positiveRemaining.div(daysLeft).toDecimalPlaces(2)
          : new Prisma.Decimal(0);

      const projectedTotal = dailyBurnRate.mul(totalDays);
      const projectedOverspend = projectedTotal.gt(budgetAmount) || spent.gt(budgetAmount);

      return {
        budgetId: budget.id,
        categoryName: budget.category.name,
        period: budget.period,
        budgetAmount: budgetAmount.toNumber(),
        spent: spent.toNumber(),
        remaining: remaining.toNumber(),
        percentageUsed,
        dailyBurnRate: dailyBurnRate.toNumber(),
        remainingPerDay: remainingPerDay.toNumber(),
        projectedOverspend,
        daysLeft,
      };
    })
  );

  return items;
}

export async function exportUserTransactionsCsv(userId: string): Promise<string> {
  const transactions = await prisma.transaction.findMany({
    where: { userId },
    include: {
      account: { select: { name: true } },
      category: { select: { name: true } },
    },
    orderBy: { date: 'desc' },
  });

  const rows = transactions.map((tx) => ({
    Date: tx.date.toISOString().split('T')[0],
    Description: tx.description ?? '',
    Type: tx.type,
    Category: tx.category.name,
    Account: tx.account.name,
    Amount: tx.amount.toFixed(2),
    Currency: tx.currency,
    AmountInBaseCurrency: tx.amountInBaseCurrency.toFixed(2),
    ExchangeRate: tx.exchangeRate.toFixed(6),
    Notes: tx.notes ?? '',
  }));

  const fields = [
    'Date',
    'Description',
    'Type',
    'Category',
    'Account',
    'Amount',
    'Currency',
    'AmountInBaseCurrency',
    'ExchangeRate',
    'Notes',
  ];

  const parser = new Parser({ fields });
  return parser.parse(rows);
}
