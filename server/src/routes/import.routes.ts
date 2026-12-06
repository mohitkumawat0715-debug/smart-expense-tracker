import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { csvUpload, receiptUpload } from '../middleware/upload';
import { csvImportBodySchema, receiptImportBodySchema } from '../schemas/import.schema';
import {
  getImportTemplate,
  postImportCsv,
  postImportReceipt,
} from '../controllers/import.controller';

const router = Router();

router.use(authMiddleware);

router.get('/template', getImportTemplate);

router.post(
  '/csv',
  csvUpload.fields([{ name: 'file', maxCount: 1 }]),
  validate(csvImportBodySchema),
  postImportCsv
);

router.post(
  '/receipt',
  receiptUpload.fields([
    { name: 'receipt', maxCount: 1 },
    { name: 'file', maxCount: 1 },
  ]),
  validate(receiptImportBodySchema),
  postImportReceipt
);

export default router;
