import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { idParamSchema } from '../schemas/common.schema';
import {
  createCategorySchema,
  listCategoriesSchema,
  updateCategorySchema,
} from '../schemas/category.schema';
import {
  getCategories,
  postCategory,
  putCategory,
  removeCategory,
} from '../controllers/category.controller';

const router = Router();

router.use(authMiddleware);

router.get('/', validate(listCategoriesSchema), getCategories);
router.post('/', validate(createCategorySchema), postCategory);
router.put('/:id', validate(updateCategorySchema), putCategory);
router.delete('/:id', validate(idParamSchema), removeCategory);

export default router;
