import { Product } from '../types';

/**
 * Fast, deterministic PRNG (Mulberry32) so randomized mixes stay stable during
 * UI interactions (like switching payment methods or adding to cart) while
 * refreshing cleanly on each visit or manual reshuffle.
 */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStringToSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Interleaves products across categories in a randomized round-robin order so
 * adjacent cards on the homepage come from different departments (e.g., market,
 * cosmetics, meat, spices, baby care, fruits/veg) instead of clumping by category.
 */
export function interleaveProductsRandomly(
  list: Product[],
  seed: number,
  options?: { prioritizeBestSellers?: boolean }
): Product[] {
  if (list.length <= 1) return [...list];

  const rng = mulberry32(seed);
  const buckets = new Map<string, Product[]>();

  for (const product of list) {
    const key = product.category || 'other';
    const existing = buckets.get(key);
    if (existing) {
      existing.push(product);
    } else {
      buckets.set(key, [product]);
    }
  }

  // Shuffle items inside each category bucket. When prioritizeBestSellers is set,
  // shuffle best-sellers & featured items into the earlier slots of each category
  // while keeping genuine randomness on every visit.
  for (const [cat, items] of buckets.entries()) {
    if (options?.prioritizeBestSellers) {
      const best = shuffleWithRng(
        items.filter((p) => p.isBestSeller || p.isOnOffer),
        rng
      );
      const rest = shuffleWithRng(
        items.filter((p) => !p.isBestSeller && !p.isOnOffer),
        rng
      );
      buckets.set(cat, [...best, ...rest]);
    } else {
      buckets.set(cat, shuffleWithRng(items, rng));
    }
  }

  const result: Product[] = [];
  let lastCategory = '';

  while (buckets.size > 0) {
    let activeCategories = shuffleWithRng(Array.from(buckets.keys()), rng);

    // Avoid repeating the same category across a round boundary when > 1 category exists
    if (activeCategories.length > 1 && activeCategories[0] === lastCategory) {
      const swapIdx = 1 + Math.floor(rng() * (activeCategories.length - 1));
      const tmp = activeCategories[0];
      activeCategories[0] = activeCategories[swapIdx];
      activeCategories[swapIdx] = tmp;
    }

    for (const cat of activeCategories) {
      const bucket = buckets.get(cat);
      if (!bucket || bucket.length === 0) {
        buckets.delete(cat);
        continue;
      }
      const nextItem = bucket.shift();
      if (nextItem) {
        result.push(nextItem);
        lastCategory = cat;
      }
      if (bucket.length === 0) {
        buckets.delete(cat);
      }
    }
  }

  return result;
}

/**
 * Generates a balanced "منتجات قد تعجبك" recommendation set for a product page:
 * combines relevant items from the same category with diverse cross-category
 * discoveries from other departments across the store.
 */
export function getRecommendedProducts(
  currentProduct: Product,
  allProducts: Product[],
  options?: { limit?: number; seed?: number }
): Product[] {
  const limit = options?.limit ?? 6;
  const seed =
    (options?.seed ?? 0) ^ hashStringToSeed(currentProduct.id + ':' + currentProduct.category);
  const rng = mulberry32(seed || 1337);

  const available = allProducts.filter(
    (p) => p.id !== currentProduct.id && p.active !== false && p.stock > 0
  );
  if (available.length === 0) return [];

  const sameCategoryPool = shuffleWithRng(
    available.filter((p) => p.category === currentProduct.category),
    rng
  );

  // Interleave products from OTHER departments so the shopper discovers varied items across the site
  const otherCategoryPool = interleaveProductsRandomly(
    available.filter((p) => p.category !== currentProduct.category),
    seed + 991,
    { prioritizeBestSellers: true }
  );

  // Aim for up to 2–3 relevant same-category products + remaining slots from other departments
  const targetSameCount = Math.min(sameCategoryPool.length, Math.max(2, Math.floor(limit / 2)));
  const pickedSame = sameCategoryPool.slice(0, targetSameCount);
  const pickedOther = otherCategoryPool.slice(0, Math.max(0, limit - pickedSame.length));

  const combined: Product[] = [];
  const usedIds = new Set<string>();

  // Interleave same-category & other-category picks so the recommendation grid feels dynamic
  const maxLen = Math.max(pickedSame.length, pickedOther.length);
  for (let i = 0; i < maxLen && combined.length < limit; i += 1) {
    if (i < pickedSame.length && !usedIds.has(pickedSame[i].id)) {
      combined.push(pickedSame[i]);
      usedIds.add(pickedSame[i].id);
    }
    if (i < pickedOther.length && combined.length < limit && !usedIds.has(pickedOther[i].id)) {
      combined.push(pickedOther[i]);
      usedIds.add(pickedOther[i].id);
    }
  }

  // Top up if one pool was small
  if (combined.length < limit) {
    for (const candidate of [...sameCategoryPool, ...otherCategoryPool]) {
      if (combined.length >= limit) break;
      if (!usedIds.has(candidate.id)) {
        combined.push(candidate);
        usedIds.add(candidate.id);
      }
    }
  }

  return combined;
}
