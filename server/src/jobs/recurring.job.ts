import cron, { ScheduledTask } from 'node-cron';
import { processRecurringRules } from '../services/recurring.service';
import { logger } from '../utils/logger';

export { processRecurringRules };

/**
 * Starts the daily recurring transactions cron job (runs every day at 12:00 AM).
 */
export function startRecurringJob(): ScheduledTask {
  const task = cron.schedule('0 0 * * *', async () => {
    try {
      const result = await processRecurringRules();
      if (result.processedCount > 0) {
        logger.info({ processedCount: result.processedCount }, 'RecurringJob processed due rules');
      }
    } catch (error) {
      logger.error({ err: error }, 'RecurringJob failed to process recurring rules');
    }
  });

  logger.info('RecurringJob scheduled daily at 00:00 (0 0 * * *)');
  return task;
}
