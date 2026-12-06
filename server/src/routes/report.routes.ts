import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  cashflowReportQuerySchema,
  categoryReportQuerySchema,
  exportReportQuerySchema,
  monthlyReportQuerySchema,
} from '../schemas/report.schema';
import {
  getBudgetBurn,
  getCashflow,
  getCategory,
  getExport,
  getMonthly,
} from '../controllers/report.controller';

const router = Router();

router.use(authMiddleware);

router.get('/monthly', validate(monthlyReportQuerySchema), getMonthly);
router.get('/category', validate(categoryReportQuerySchema), getCategory);
router.get('/cashflow', validate(cashflowReportQuerySchema), getCashflow);
router.get('/budget-burn', getBudgetBurn);
router.get('/export', validate(exportReportQuerySchema), getExport);

export default router;
