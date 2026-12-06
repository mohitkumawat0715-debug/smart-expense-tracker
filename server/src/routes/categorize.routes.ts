import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { learnCategorySchema, predictCategorySchema } from '../schemas/categorize.schema';
import { postLearnCategory, postPredictCategory } from '../controllers/categorize.controller';

const router = Router();

router.use(authMiddleware);

router.post('/predict', validate(predictCategorySchema), postPredictCategory);
router.post('/learn', validate(learnCategorySchema), postLearnCategory);

export default router;
