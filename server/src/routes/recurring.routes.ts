import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { idParamSchema } from '../schemas/common.schema';
import { createRecurringSchema, updateRecurringSchema } from '../schemas/recurring.schema';
import {
  getRecurringRules,
  postRecurringRule,
  postRunRecurringNow,
  putRecurringRule,
  removeRecurringRule,
} from '../controllers/recurring.controller';

const router = Router();

router.use(authMiddleware);

router.post('/run-now', postRunRecurringNow);
router.get('/', getRecurringRules);
router.post('/', validate(createRecurringSchema), postRecurringRule);
router.put('/:id', validate(updateRecurringSchema), putRecurringRule);
router.delete('/:id', validate(idParamSchema), removeRecurringRule);

export default router;
