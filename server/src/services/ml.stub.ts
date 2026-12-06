export interface MlPredictionResult {
  category: string;
  confidence: number;
  model: string;
}

interface TokenWeight {
  token: string;
  weight: number;
}

const MODEL_NAME = 'naive-bayes-stub-v1';

/**
 * Lightweight in-memory vocabulary weights simulating a trained
 * TF-IDF + Multinomial Naive Bayes classifier (< 1ms latency, zero external calls).
 *
 * TODO: Replace with real Python ML model / TensorFlow.js later
 */
const CATEGORY_VOCABULARY: Record<string, TokenWeight[]> = {
  Food: [
    { token: 'pizza', weight: 0.92 },
    { token: 'burger', weight: 0.9 },
    { token: 'biryani', weight: 0.91 },
    { token: 'coffee', weight: 0.86 },
    { token: 'bakery', weight: 0.85 },
    { token: 'grocery', weight: 0.84 },
    { token: 'groceries', weight: 0.85 },
    { token: 'dmart', weight: 0.83 },
    { token: 'dinner', weight: 0.82 },
    { token: 'lunch', weight: 0.82 },
    { token: 'breakfast', weight: 0.82 },
    { token: 'snacks', weight: 0.8 },
    { token: 'kitchen', weight: 0.72 },
  ],
  Transport: [
    { token: 'flight', weight: 0.88 },
    { token: 'indigo', weight: 0.86 },
    { token: 'cab', weight: 0.87 },
    { token: 'taxi', weight: 0.87 },
    { token: 'auto', weight: 0.78 },
    { token: 'parking', weight: 0.83 },
    { token: 'toll', weight: 0.84 },
    { token: 'fastag', weight: 0.88 },
    { token: 'commute', weight: 0.8 },
    { token: 'ticket', weight: 0.72 },
  ],
  Shopping: [
    { token: 'shoes', weight: 0.84 },
    { token: 'clothes', weight: 0.85 },
    { token: 'apparel', weight: 0.84 },
    { token: 'electronics', weight: 0.83 },
    { token: 'nykaa', weight: 0.88 },
    { token: 'zara', weight: 0.87 },
    { token: 'hm', weight: 0.82 },
    { token: 'store', weight: 0.7 },
    { token: 'mart', weight: 0.74 },
  ],
  Entertainment: [
    { token: 'cinema', weight: 0.89 },
    { token: 'inox', weight: 0.9 },
    { token: 'bookmyshow', weight: 0.91 },
    { token: 'concert', weight: 0.86 },
    { token: 'gaming', weight: 0.85 },
    { token: 'steam', weight: 0.86 },
    { token: 'playstation', weight: 0.88 },
    { token: 'subscription', weight: 0.74 },
  ],
  Health: [
    { token: 'medicine', weight: 0.9 },
    { token: 'dental', weight: 0.89 },
    { token: 'lab', weight: 0.78 },
    { token: 'pathology', weight: 0.88 },
    { token: 'diagnostic', weight: 0.87 },
    { token: 'gym', weight: 0.82 },
    { token: 'fitness', weight: 0.81 },
    { token: 'pharmeasy', weight: 0.91 },
  ],
  'Rent & Bills': [
    { token: 'broadband', weight: 0.89 },
    { token: 'water', weight: 0.76 },
    { token: 'gas', weight: 0.8 },
    { token: 'cylinder', weight: 0.85 },
    { token: 'maintenance', weight: 0.82 },
    { token: 'society', weight: 0.79 },
    { token: 'postpaid', weight: 0.88 },
    { token: 'prepaid', weight: 0.84 },
    { token: 'utility', weight: 0.85 },
  ],
  'Salary / Income': [
    { token: 'bonus', weight: 0.88 },
    { token: 'dividend', weight: 0.89 },
    { token: 'interest', weight: 0.82 },
    { token: 'refund', weight: 0.78 },
    { token: 'cashback', weight: 0.8 },
    { token: 'stipend', weight: 0.89 },
    { token: 'payout', weight: 0.85 },
  ],
  Education: [
    { token: 'tuition', weight: 0.9 },
    { token: 'exam', weight: 0.85 },
    { token: 'course', weight: 0.86 },
    { token: 'workshop', weight: 0.83 },
    { token: 'bootcamp', weight: 0.88 },
    { token: 'library', weight: 0.84 },
    { token: 'stationery', weight: 0.82 },
  ],
};

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2);
}

/**
 * Predicts a transaction category using a lightweight Naive Bayes / TF-IDF stub.
 *
 * TODO: Replace with real Python ML model / TensorFlow.js later
 */
export function mlPredictCategory(description: string): MlPredictionResult {
  const tokens = tokenize(description);
  if (tokens.length === 0) {
    return {
      category: 'Other',
      confidence: 0.35,
      model: MODEL_NAME,
    };
  }

  const tokenSet = new Set(tokens);
  let bestCategory = 'Other';
  let bestScore = 0;

  for (const [category, entries] of Object.entries(CATEGORY_VOCABULARY)) {
    let matchedMax = 0;
    let matchCount = 0;

    for (const entry of entries) {
      if (tokenSet.has(entry.token)) {
        matchCount += 1;
        if (entry.weight > matchedMax) {
          matchedMax = entry.weight;
        }
      }
    }

    if (matchCount > 0) {
      // Slight boost when multiple tokens reinforce the same category, capped at 0.98
      const boosted = Math.min(0.98, matchedMax + (matchCount - 1) * 0.03);
      if (boosted > bestScore) {
        bestScore = boosted;
        bestCategory = category;
      }
    }
  }

  if (bestScore === 0) {
    return {
      category: 'Other',
      confidence: 0.35,
      model: MODEL_NAME,
    };
  }

  return {
    category: bestCategory,
    confidence: Number(bestScore.toFixed(2)),
    model: MODEL_NAME,
  };
}
