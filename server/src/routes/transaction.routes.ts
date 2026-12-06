import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { idParamSchema } from '../schemas/common.schema';
import {
  createTransactionSchema,
  transactionQuerySchema,
  transactionSummaryQuerySchema,
  updateTransactionSchema,
} from '../schemas/transaction.schema';
import {
  getSingleTransaction,
  getSummary,
  getTransactions,
  postTransaction,
  putTransaction,
  removeTransaction,
} from '../controllers/transaction.controller';

const router = Router();

router.use(authMiddleware);

router.get('/summary', validate(transactionSummaryQuerySchema), getSummary);
router.get('/', validate(transactionQuerySchema), getTransactions);
router.post('/', validate(createTransactionSchema), postTransaction);
router.get('/:id', validate(idParamSchema), getSingleTransaction);
router.put('/:id', validate(updateTransactionSchema), putTransaction);
router.delete('/:id', validate(idParamSchema), removeTransaction);

export default router;
