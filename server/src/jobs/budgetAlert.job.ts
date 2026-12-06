import cron, { ScheduledTask } from 'node-cron';
import { BudgetPeriod, NotificationType, Prisma, TransactionType } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { logger } from '../utils/logger';
import { createNotificationIfNotDuplicate } from '../services/notification.service';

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

/**
 * Evaluates all active budgets and emits in-app BUDGET_ALERT notifications
 * for budgets >80% used or >=100% exceeded (deduplicated within 24 hours).
 *
 * TODO: Trigger Firebase Push / Email alerts alongside in-app notifications.
 */
export async function processBudgetAlerts(): Promise<{ alertsCreated: number }> {
  const now = new Date();
  const budgets = await prisma.budget.findMany({
    where: {
      startDate: { lte: now },
    },
    include: {
      category: { select: { name: true } },
    },
  });

  let alertsCreated = 0;

  for (const budget of budgets) {
    const effectiveEnd = computeBudgetEndDate(budget.startDate, budget.endDate, budget.period);
    if (effectiveEnd < now) {
      continue;
    }

    const agg = await prisma.transaction.aggregate({
      where: {
        userId: budget.userId,
        categoryId: budget.categoryId,
        type: TransactionType.EXPENSE,
        date: {
          gte: budget.startDate,
          lte: effectiveEnd,
        },
      },
      _sum: { amountInBaseCurrency: true },
    });

    const spent = agg._sum.amountInBaseCurrency ?? new Prisma.Decimal(0);
    if (budget.amount.lte(0)) continue;

    const percentageUsed = spent.div(budget.amount).mul(100).toDecimalPlaces(1).toNumber();
    const categoryName = budget.category.name;

    if (percentageUsed >= 100) {
      const created = await createNotificationIfNotDuplicate({
        userId: budget.userId,
        type: NotificationType.BUDGET_ALERT,
        title: `Alert: You exceeded your ${categoryName} budget!`,
        message: `Your ${categoryName} budget has reached ${percentageUsed.toFixed(0)}% (${spent.toFixed(2)} of ${budget.amount.toFixed(2)}).`,
      });
      if (created) alertsCreated += 1;
    } else if (percentageUsed > 80) {
      const created = await createNotificationIfNotDuplicate({
        userId: budget.userId,
        type: NotificationType.BUDGET_ALERT,
        title: `Warning: Your ${categoryName} budget is ${Math.round(percentageUsed)}% used`,
        message: `You have spent ${spent.toFixed(2)} out of ${budget.amount.toFixed(2)} in ${categoryName}.`,
      });
      if (created) alertsCreated += 1;
    }
  }

  return { alertsCreated };
}

/**
 * Starts the daily budget alerts cron job (runs every day at 9:00 AM).
 */
export function startBudgetAlertJob(): ScheduledTask {
  const task = cron.schedule('0 9 * * *', async () => {
    try {
      const result = await processBudgetAlerts();
      if (result.alertsCreated > 0) {
        logger.info({ alertsCreated: result.alertsCreated }, 'BudgetAlertJob created alerts');
      }
    } catch (error) {
      logger.error({ err: error }, 'BudgetAlertJob failed to process budget alerts');
    }
  });

  logger.info('BudgetAlertJob scheduled daily at 09:00 (0 9 * * *)');
  return task;
}
