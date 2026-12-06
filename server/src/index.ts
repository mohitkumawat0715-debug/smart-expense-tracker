import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './utils/prisma';
import { logger } from './utils/logger';
import { startRecurringJob } from './jobs/recurring.job';
import { startBudgetAlertJob } from './jobs/budgetAlert.job';

const app = createApp();

const recurringTask = startRecurringJob();
const budgetAlertTask = startBudgetAlertJob();

const server = app.listen(env.PORT, () => {
  logger.info(
    { port: env.PORT, env: env.NODE_ENV, frontendUrl: env.FRONTEND_URL },
    'Smart Expense Tracker API server started'
  );
});

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'Shutdown signal received, closing server gracefully');
  recurringTask.stop();
  budgetAlertTask.stop();
  server.close(async () => {
    await prisma.$disconnect();
    logger.info('Server closed cleanly');
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
