import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { convertCurrencySchema } from '../schemas/currency.schema';
import { getRates, postConvert } from '../controllers/currency.controller';

const router = Router();

router.use(authMiddleware);

router.get('/rates', getRates);
router.post('/convert', validate(convertCurrencySchema), postConvert);

export default router;
