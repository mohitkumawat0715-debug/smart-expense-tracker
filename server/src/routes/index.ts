import { Router } from 'express';
import healthRoutes from './health.routes';
import authRoutes from './auth.routes';
import accountRoutes from './account.routes';
import categoryRoutes from './category.routes';
import transactionRoutes from './transaction.routes';
import budgetRoutes from './budget.routes';
import importRoutes from './import.routes';
import currencyRoutes from './currency.routes';
import categorizeRoutes from './categorize.routes';
import reportRoutes from './report.routes';
import recurringRoutes from './recurring.routes';
import notificationRoutes from './notification.routes';
import { authRateLimiter } from '../middleware/rateLimit';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRateLimiter, authRoutes);
router.use('/accounts', accountRoutes);
router.use('/categories', categoryRoutes);
router.use('/transactions', transactionRoutes);
router.use('/budgets', budgetRoutes);
router.use('/import', importRoutes);
router.use('/currency', currencyRoutes);
router.use('/categorize', categorizeRoutes);
router.use('/reports', reportRoutes);
router.use('/recurring', recurringRoutes);
router.use('/notifications', notificationRoutes);

export default router;
