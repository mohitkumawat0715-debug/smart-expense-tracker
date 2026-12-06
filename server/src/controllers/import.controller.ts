import { Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import {
  getCsvTemplateContent,
  importReceiptWithOcr,
  importTransactionsFromCsv,
} from '../services/import.service';
import { CsvImportBodyInput, ReceiptImportBodyInput } from '../schemas/import.schema';

function extractUploadedFile(req: Request): Express.Multer.File | undefined {
  if (req.file) {
    return req.file;
  }

  const files = req.files as Record<string, Express.Multer.File[]> | undefined;
  if (files) {
    return files.file?.[0] ?? files.receipt?.[0];
  }

  return undefined;
}

export const postImportCsv = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);

  const file = extractUploadedFile(req);
  if (!file) {
    throw new AppError('CSV file is required (multipart form field: "file")', 400);
  }

  const options = req.body as CsvImportBodyInput;
  const result = await importTransactionsFromCsv(
    req.user.id,
    req.user.baseCurrency,
    file.path,
    options
  );

  res.status(200).json({
    success: true,
    imported: result.imported,
    skipped: result.skipped,
    errors: result.errors,
    preview: result.preview,
  });
});

export const getImportTemplate = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const csvContent = getCsvTemplateContent();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="transactions-template.csv"');
    res.status(200).send(csvContent);
  }
);

export const postImportReceipt = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw new AppError('Unauthorized', 401);

    const file = extractUploadedFile(req);
    if (!file) {
      throw new AppError(
        'Receipt image is required (multipart form field: "receipt" or "file")',
        400
      );
    }

    const options = req.body as ReceiptImportBodyInput;
    const publicReceiptUrl = `/uploads/${file.filename}`;

    const result = await importReceiptWithOcr(
      req.user.id,
      req.user.baseCurrency,
      file.path,
      publicReceiptUrl,
      options
    );

    res.status(201).json({
      success: true,
      ocrResult: result.ocrResult,
      transactionCreated: result.transactionCreated,
    });
  }
);
