import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { idParamSchema } from '../schemas/common.schema';
import {
  budgetQuerySchema,
  createBudgetSchema,
  updateBudgetSchema,
} from '../schemas/budget.schema';
import {
  getAlerts,
  getBudgets,
  postBudget,
  putBudget,
  removeBudget,
} from '../controllers/budget.controller';

const router = Router();

router.use(authMiddleware);

router.get('/alerts', getAlerts);
router.get('/', validate(budgetQuerySchema), getBudgets);
router.post('/', validate(createBudgetSchema), postBudget);
router.put('/:id', validate(updateBudgetSchema), putBudget);
router.delete('/:id', validate(idParamSchema), removeBudget);

export default router;
