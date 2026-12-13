import { getCategoryName, Product } from '../types';

/**
 * Normalizes Arabic and Latin text for forgiving, instant search matching:
 * - Strips Arabic diacritics (tashkeel) and tatweel
 * - Normalizes Alef variants (أ إ آ -> ا), Teh Marbuta (ة -> ه), Alef Maksura (ى -> ي)
 * - Normalizes Arabic-Indic digits (٠-٩ -> 0-9)
 * - Lowercases and collapses whitespace
 */
export function normalizeArabicText(input: string): string {
  if (!input) return '';
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  return input
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)))
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Checks whether a product matches a search query using Arabic-normalized tokens.
 */
export function matchesProductQuery(product: Product, rawQuery: string): boolean {
  const query = normalizeArabicText(rawQuery);
  if (!query) return true;

  const haystack = normalizeArabicText(
    `${product.name} ${product.description} ${getCategoryName(product.category)} ${product.merchantShopName || ''} ${product.unitLabel || ''}`
  );

  if (haystack.includes(query)) return true;

  const tokens = query.split(' ').filter((t) => t.length > 0);
  if (tokens.length <= 1) return false;
  return tokens.every((token) => haystack.includes(token));
}

/**
 * Computes a relevance score for sorting live autocomplete suggestions.
 * Returns 0 if the product does not match the query.
 */
export function scoreProductSearchMatch(product: Product, rawQuery: string): number {
  const query = normalizeArabicText(rawQuery);
  if (!query) return 0;

  const normName = normalizeArabicText(product.name);
  const normCategory = normalizeArabicText(getCategoryName(product.category));
  const normShop = normalizeArabicText(product.merchantShopName || '');
  const normDesc = normalizeArabicText(product.description || '');
  const tokens = query.split(' ').filter((t) => t.length > 0);

  let score = 0;

  if (normName === query) {
    score += 1200;
  } else if (normName.startsWith(query)) {
    score += 900;
  } else if (normName.includes(query)) {
    score += 650;
  } else if (tokens.length > 1 && tokens.every((t) => normName.includes(t))) {
    score += 540;
  } else {
    // Check word-start matches inside product name
    const nameWords = normName.split(' ');
    const matchedWords = tokens.filter((t) => nameWords.some((w) => w.startsWith(t))).length;
    if (matchedWords === tokens.length && tokens.length > 0) {
      score += 480;
    }
  }

  if (normCategory.startsWith(query)) {
    score += 240;
  } else if (normCategory.includes(query)) {
    score += 160;
  }

  if (normShop && normShop.includes(query)) {
    score += 180;
  }

  if (normDesc.includes(query)) {
    score += 110;
  }

  // Multi-token fallback across combined fields
  if (score === 0 && tokens.length > 1) {
    const combined = `${normName} ${normCategory} ${normShop} ${normDesc}`;
    if (tokens.every((t) => combined.includes(t))) {
      score += 200;
    }
  }

  if (score === 0) return 0;

  // Tie-breakers: prefer in-stock, best-sellers, and popular products
  if (product.stock > 0) score += 35;
  if (product.isBestSeller) score += 20;
  if (product.isOnOffer) score += 10;
  score += Math.min(25, Math.floor((product.soldCount || 0) / 10));

  return score;
}
