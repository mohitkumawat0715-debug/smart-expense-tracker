import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { idParamSchema } from '../schemas/common.schema';
import {
  createAccountSchema,
  listAccountsSchema,
  updateAccountSchema,
} from '../schemas/account.schema';
import {
  getAccounts,
  postAccount,
  putAccount,
  removeAccount,
} from '../controllers/account.controller';

const router = Router();

router.use(authMiddleware);

router.get('/', validate(listAccountsSchema), getAccounts);
router.post('/', validate(createAccountSchema), postAccount);
router.put('/:id', validate(updateAccountSchema), putAccount);
router.delete('/:id', validate(idParamSchema), removeAccount);

export default router;
