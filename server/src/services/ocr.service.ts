export interface OcrLineItem {
  name: string;
  amount: number;
}

export interface OcrReceiptResult {
  merchant: string;
  date: string;
  total: number;
  items: OcrLineItem[];
  suggestedCategory: string;
  sourceFile: string;
}

/**
 * Receipt OCR Stub Service.
 *
 * TODO: Replace this mock stub with a real OCR provider such as Tesseract.js,
 * Google Cloud Vision API, or AWS Textract in a future milestone.
 */
export async function parseReceipt(imagePath: string): Promise<OcrReceiptResult> {
  const today = new Date().toISOString().split('T')[0];

  // TODO: Send imagePath buffer to Tesseract / Google Vision API and parse structured line items
  return {
    merchant: 'DMart / Swiggy',
    date: today,
    total: 1250.5,
    items: [
      { name: 'Groceries', amount: 800 },
      { name: 'Snacks', amount: 450.5 },
    ],
    suggestedCategory: 'Food',
    sourceFile: imagePath,
  };
}
